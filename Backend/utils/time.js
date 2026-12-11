const moment = require("moment-timezone");

// All booking logic runs in Nepal time, no matter where the server runs.
const TZ = process.env.APP_TIMEZONE || "Asia/Kathmandu";

const pad = (n) => String(n).padStart(2, "0");

// "9:00" | "09:00" -> "09:00". Returns null if invalid.
const normalizeTime = (value) => {
  if (typeof value !== "string") return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 24 || min < 0 || min > 59 || (h === 24 && min !== 0)) return null;
  return `${pad(h)}:${pad(min)}`;
};

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// "YYYY-MM-DD" -> Date at UTC midnight (the same value for everybody).
const parseDateOnly = (value) => {
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const str = value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const d = new Date(`${str}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};

const dateOnlyString = (date) => new Date(date).toISOString().slice(0, 10);

// Moment (in Nepal time) for the given booking date + "HH:mm".
const slotMoment = (bookingDate, hhmm) =>
  moment.tz(`${dateOnlyString(bookingDate)} ${hhmm}`, "YYYY-MM-DD HH:mm", TZ);

const nowInTz = () => moment.tz(TZ);
const todayString = () => nowInTz().format("YYYY-MM-DD");

module.exports = {
  TZ,
  normalizeTime,
  toMinutes,
  parseDateOnly,
  dateOnlyString,
  slotMoment,
  nowInTz,
  todayString,
};
