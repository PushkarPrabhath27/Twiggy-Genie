/**
 * Pure time-aware meal window helper using Asia/Kolkata (no invented weather).
 * Actual dish eligibility always comes from authoritative is_open and policy checks.
 */
export function mealTimeContext(now = new Date()) {
  const hourText = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hour12: false,
  }).format(now);
  const hour = Number(hourText) % 24;
  if (hour >= 5 && hour < 11) {
    return { timezone: "Asia/Kolkata", hour, window: "breakfast", suggestion_hint: "quick breakfast", reason: `It is ${hour}:00 in Asia/Kolkata (breakfast window). Only currently open restaurants are shown.` };
  }
  if (hour >= 11 && hour < 16) {
    return { timezone: "Asia/Kolkata", hour, window: "lunch", suggestion_hint: "light lunch", reason: `It is ${hour}:00 in Asia/Kolkata (lunch window). Only currently open restaurants are shown.` };
  }
  if (hour >= 16 && hour < 19) {
    return { timezone: "Asia/Kolkata", hour, window: "snack", suggestion_hint: "tea-time snack", reason: `It is ${hour}:00 in Asia/Kolkata (evening snack window). Only currently open restaurants are shown.` };
  }
  if (hour >= 19 && hour < 23) {
    return { timezone: "Asia/Kolkata", hour, window: "dinner", suggestion_hint: "dinner", reason: `It is ${hour}:00 in Asia/Kolkata (dinner window). Only currently open restaurants are shown.` };
  }
  return { timezone: "Asia/Kolkata", hour, window: "late_night", suggestion_hint: "late-night meal", reason: `It is ${hour}:00 in Asia/Kolkata (late-night window). Simulator open status (is_open) governs availability.` };
}
