import { spawnSync } from "node:child_process";
import pg from "pg";

const data = spawnSync("python", ["scripts/seed-data.py"], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
if (data.status !== 0) throw new Error(data.stderr || "Dataset extraction failed");
const { restaurants, dishes, sha256 } = JSON.parse(data.stdout);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? "postgres://twiggy:twiggy_local_only@localhost:5432/twiggy_genie" });
const client = await pool.connect();
try {
  await client.query("BEGIN");
  for (const r of restaurants) await client.query(`INSERT INTO restaurants(id,name,city,cuisine,description,lat,lng,rating,open_hours,is_open,price_band) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,city=EXCLUDED.city,cuisine=EXCLUDED.cuisine,description=EXCLUDED.description,lat=EXCLUDED.lat,lng=EXCLUDED.lng,rating=EXCLUDED.rating,open_hours=EXCLUDED.open_hours,is_open=EXCLUDED.is_open,price_band=EXCLUDED.price_band`, [r.id,r.name,r.city,r.cuisine,r.description,r.lat,r.lng,r.rating,r.open_hours,r.is_open,r.price_band]);
  for (const d of dishes) await client.query(`INSERT INTO dishes(id,restaurant_id,name,veg_type,jain_friendly,spice_level,allergens,price_inr,prep_minutes,rating) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(id) DO UPDATE SET restaurant_id=EXCLUDED.restaurant_id,name=EXCLUDED.name,veg_type=EXCLUDED.veg_type,jain_friendly=EXCLUDED.jain_friendly,spice_level=EXCLUDED.spice_level,allergens=EXCLUDED.allergens,price_inr=EXCLUDED.price_inr,prep_minutes=EXCLUDED.prep_minutes,rating=EXCLUDED.rating`, [d.id,d.restaurant_id,d.name,d.veg_type,d.jain_friendly,d.spice_level,d.allergens,d.price,d.prep_minutes,d.rating]);
  await client.query("COMMIT");
  const counts = await client.query("SELECT (SELECT count(*) FROM restaurants) restaurants,(SELECT count(*) FROM dishes) dishes");
  process.stdout.write(JSON.stringify({ seed_sha256: sha256, ...counts.rows[0] }) + "\n");
} catch (error) { await client.query("ROLLBACK"); throw error; }
finally { client.release(); await pool.end(); }
