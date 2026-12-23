import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import argon2 from "argon2";

const locations = Object.freeze({
  Bengaluru: [12.9716, 77.5946], Mumbai: [19.076, 72.8777], Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867], Chennai: [13.0827, 80.2707], Pune: [18.5204, 73.8567],
});
const diets = new Set(["veg", "jain", "eggetarian", "nonveg"]);
const hash = (value) => createHash("sha256").update(value).digest();
const randomToken = () => randomBytes(32).toString("base64url");
const fail = (code, message) => Object.assign(new Error(message), { code });

function validEmail(input) {
  if (typeof input !== "string") return null;
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

function validateSignup(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw fail("INVALID_ACCOUNT", "Account details are required.");
  const email = validEmail(input?.email);
  if (!email) throw fail("INVALID_ACCOUNT", "Enter a valid email address.");
  if (typeof input.password !== "string" || input.password.length < 12 || input.password.length > 256) throw fail("INVALID_ACCOUNT", "Password must be 12 to 256 characters.");
  if (!locations[input.city] || !diets.has(input.diet)) throw fail("INVALID_ACCOUNT", "Choose a supported city and diet.");
  if (input.allergens !== undefined && (!Array.isArray(input.allergens) || input.allergens.some((item) => typeof item !== "string"))) throw fail("INVALID_ACCOUNT", "Allergens must be a list of text values.");
  if (input.budget !== undefined && (!Number.isSafeInteger(input.budget) || input.budget < 0 || input.budget > 2147483647)) throw fail("INVALID_ACCOUNT", "Budget must be a whole number between 0 and 2147483647.");
  return email;
}

export async function signup(pool, input) {
  const email = validateSignup(input);
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const sessionToken = randomToken();
  const csrfToken = randomToken();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const user = (await client.query("INSERT INTO users DEFAULT VALUES RETURNING id")).rows[0];
    const [lat, lng] = locations[input.city];
    await client.query("INSERT INTO profiles(user_id,city,lat,lng,diet,allergens,budget_inr) VALUES($1,$2,$3,$4,$5,$6,$7)", [user.id, input.city, lat, lng, input.diet, input.allergens ?? [], input.budget ?? null]);
    await client.query("INSERT INTO account_credentials(user_id,email,password_hash) VALUES($1,$2,$3)", [user.id, email, passwordHash]);
    await client.query("INSERT INTO web_sessions(token_hash,user_id,csrf_hash,expires_at) VALUES($1,$2,$3,now()+interval '7 days')", [hash(sessionToken), user.id, hash(csrfToken)]);
    await client.query("COMMIT");
    return { user_id: user.id, session_token: sessionToken, csrf_token: csrfToken, expires_in_seconds: 604800 };
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505" && error.constraint === "account_credentials_email_key") throw fail("ACCOUNT_EXISTS", "An account already exists for this email.");
    throw error;
  }
  finally { client.release(); }
}

export async function login(pool, input) {
  const email = validEmail(input?.email);
  if (!email || typeof input?.password !== "string") throw fail("INVALID_CREDENTIALS", "Email or password is incorrect.");
  const found = await pool.query("SELECT user_id,password_hash FROM account_credentials WHERE email=$1", [email]);
  const row = found.rows[0];
  const matches = row ? await argon2.verify(row.password_hash, input.password).catch(() => false) : false;
  if (!matches) throw fail("INVALID_CREDENTIALS", "Email or password is incorrect.");
  const sessionToken = randomToken();
  const csrfToken = randomToken();
  await pool.query("INSERT INTO web_sessions(token_hash,user_id,csrf_hash,expires_at) VALUES($1,$2,$3,now()+interval '7 days')", [hash(sessionToken), row.user_id, hash(csrfToken)]);
  return { user_id: row.user_id, session_token: sessionToken, csrf_token: csrfToken, expires_in_seconds: 604800 };
}

export async function logout(pool, sessionToken) {
  if (typeof sessionToken !== "string") return false;
  const result = await pool.query("UPDATE web_sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL", [hash(sessionToken)]);
  return result.rowCount === 1;
}

export async function authenticateSession(pool, sessionToken) {
  if (typeof sessionToken !== "string" || sessionToken.length < 40 || sessionToken.length > 128) return null;
  const result = await pool.query("SELECT user_id FROM web_sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now()", [hash(sessionToken)]);
  return result.rows[0]?.user_id ?? null;
}

export function sessionCookie(token, { secure = process.env.NODE_ENV === "production", maxAge = 604800 } = {}) {
  const name = secure ? "__Host-twiggy_session" : "twiggy_session";
  return `${name}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

export function clearSessionCookie({ secure = process.env.NODE_ENV === "production" } = {}) {
  const name = secure ? "__Host-twiggy_session" : "twiggy_session";
  return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}

export async function validateCookieMutation(pool, { sessionToken, csrfToken, origin, expectedOrigin }) {
  if (!origin || origin !== expectedOrigin || typeof csrfToken !== "string") return false;
  if (await authenticateSession(pool, sessionToken) === null) return false;
  const result = await pool.query("SELECT csrf_hash FROM web_sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now()", [hash(sessionToken)]);
  const expected = result.rows[0]?.csrf_hash;
  if (!expected) return false;
  const actual = hash(csrfToken);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
