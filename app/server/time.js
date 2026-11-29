// "Today" and "what hour" in the canteen's own time zone. Online servers run
// on UTC, so the zone is set with TZ_OFFSET_MIN (minutes ahead of UTC, 330 for
// India). Without it, this computer's own time zone is used.
const DAY = 24 * 60 * 60 * 1000;

export function offsetMinutes(now = Date.now()) {
  const set = Number(process.env.TZ_OFFSET_MIN);
  return Number.isFinite(set) && process.env.TZ_OFFSET_MIN !== '' && process.env.TZ_OFFSET_MIN !== undefined
    ? set
    : -new Date(now).getTimezoneOffset();
}

// Midnight at the start of the canteen's day, as a timestamp.
export function startOfDay(now = Date.now()) {
  const shift = offsetMinutes(now) * 60 * 1000;
  return Math.floor((now + shift) / DAY) * DAY - shift;
}
