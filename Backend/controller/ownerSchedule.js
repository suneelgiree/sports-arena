const crypto = require("crypto");
const mongoose = require("mongoose");
const Arena = require("../model/Arena");
const Booking = require("../model/booking");
const { closePostForBooking } = require("../services/matchService");
const { normalizeTime, toMinutes, parseDateOnly, slotMoment, nowInTz, dateOnlyString } = require("../utils/time");

const pad = (n) => String(n).padStart(2, "0");
const bad = (res, message, status = 400, extra = {}) => res.status(status).json({ message, msg: message, ...extra });
const HOLD_TYPES = ["phone", "own", "block"];
const MAX_REPEAT_WEEKS = 12;
const MAX_DAYS_AHEAD = 180;

const ownedArena = async (ownerId, arenaId) => {
  if (!mongoose.isValidObjectId(arenaId)) return null;
  return Arena.findOne({ _id: arenaId, createdBy: ownerId });
};

const overlaps = (aS, aE, bS, bE) => toMinutes(aS) < toMinutes(bE) && toMinutes(aE) > toMinutes(bS);
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const ended = (b) => slotMoment(b.bookingDate, normalizeTime(b.endTime) || "23:59").isSameOrBefore(nowInTz());
const started = (b) => slotMoment(b.bookingDate, normalizeTime(b.startTime) || "00:00").isSameOrBefore(nowInTz());

const brief = (b) => ({
  _id: b._id,
  source: b.source || "app",
  startTime: b.startTime,
  endTime: b.endTime,
  amount: b.totalAmount,
  customerName: b.customerName || undefined,
  customerPhone: b.customerPhone || undefined,
  note: b.note || undefined,
  holdGroup: b.holdGroup || undefined,
  status: b.status,
  // for ordinary app bookings the owner needs to know who to call
  playerName: b.user?.FirstName ? `${b.user.FirstName} ${b.user.LastName}` : undefined,
  playerPhone: b.user?.phoneNumber || undefined,
});

// GET /api/owner/schedule?arena=<id>&date=YYYY-MM-DD  – one day, hour by hour
const getSchedule = async (req, res, next) => {
  try {
    const arena = await ownedArena(req.user._id, req.query.arena);
    if (!arena) return bad(res, "Arena not found", 404);
    const date = parseDateOnly(req.query.date);
    if (!date) return bad(res, "date must be YYYY-MM-DD");

    const active = await Booking.find({ arena: arena._id, bookingDate: date, status: { $ne: "cancelled" } })
      .populate("user", "FirstName LastName phoneNumber")
      .lean();

    const now = nowInTz();
    const slots = [];
    for (let h = arena.openingHour; h < arena.closingHour; h++) {
      const startTime = `${pad(h)}:00`;
      const endTime = `${pad(h + 1)}:00`;
      const b = active.find((x) => {
        const s = normalizeTime(x.startTime), e = normalizeTime(x.endTime);
        return s && e && overlaps(startTime, endTime, s, e);
      });
      slots.push({
        startTime,
        endTime,
        state: b ? b.source || "app" : slotMoment(date, startTime).isSameOrBefore(now) ? "past" : "free",
        booking: b ? brief(b) : null,
      });
    }
    res.json({
      arena: { _id: arena._id, name: arena.name, sport: arena.sport, openingHour: arena.openingHour, closingHour: arena.closingHour, pricePerHour: arena.pricePerHour },
      date: dateOnlyString(date),
      slots,
    });
  } catch (err) {
    next(err);
  }
};

// Cancels a booking on behalf of the arena (reason is shown to the player)
const cancelByOwner = async (booking, reason) => {
  booking.status = "cancelled";
  booking.cancelledBy = "owner";
  booking.cancelReason = reason;
  booking.updatedAt = new Date();
  await booking.save();
  await closePostForBooking(booking._id);
};

// POST /api/owner/holds
// { arenaId, date, startTime, endTime, type: phone|own|block, customerName?, customerPhone?, note?, amount?,
//   repeatWeeks?, cancelConflicts? }
// Creates one hourly booking per hour (and per week), so the slot is blocked for players immediately.
const createHold = async (req, res, next) => {
  try {
    const b = req.body || {};
    const arena = await ownedArena(req.user._id, b.arenaId);
    if (!arena) return bad(res, "Arena not found", 404);
    if (!HOLD_TYPES.includes(b.type)) return bad(res, "type must be phone, own or block");

    const date = parseDateOnly(b.date);
    const start = normalizeTime(b.startTime);
    const end = normalizeTime(b.endTime);
    if (!date || !start || !end) return bad(res, "Valid date, startTime and endTime are required");
    const sMin = toMinutes(start), eMin = toMinutes(end);
    if (eMin <= sMin || sMin % 60 || eMin % 60) return bad(res, "Choose whole hours, e.g. 18:00 to 20:00.");
    if (sMin < arena.openingHour * 60 || eMin > arena.closingHour * 60) {
      return bad(res, `This arena is open ${pad(arena.openingHour)}:00 – ${pad(arena.closingHour)}:00.`);
    }

    const weeks = Math.min(Math.max(parseInt(b.repeatWeeks, 10) || 1, 1), MAX_REPEAT_WEEKS);
    if (addDays(date, 7 * (weeks - 1)) > addDays(new Date(), MAX_DAYS_AHEAD)) {
      return bad(res, `You can plan up to ${MAX_DAYS_AHEAD} days ahead.`);
    }

    const customerName = String(b.customerName || "").trim().slice(0, 60);
    if (b.type === "phone" && !customerName) return bad(res, "Please enter the customer's name.");
    const note = String(b.note || "").trim().slice(0, 200);
    const customerPhone = String(b.customerPhone || "").trim().slice(0, 20);

    const hours = (eMin - sMin) / 60;
    let perHour = 0;
    if (b.type === "phone") {
      const asked = b.amount === undefined || b.amount === "" ? NaN : Number(b.amount);
      perHour = Number.isFinite(asked) && asked >= 0 ? asked / hours : arena.pricePerHour;
    }

    const holdGroup = crypto.randomBytes(8).toString("hex");
    const created = [];
    const skipped = [];
    const cancelled = [];

    for (let w = 0; w < weeks; w++) {
      const day = addDays(date, 7 * w);
      const dayBookings = await Booking.find({ arena: arena._id, bookingDate: day, status: { $ne: "cancelled" } }).populate("user", "FirstName LastName phoneNumber");

      for (let h = sMin / 60; h < eMin / 60; h++) {
        const startTime = `${pad(h)}:00`;
        const endTime = `${pad(h + 1)}:00`;
        const where = { date: dateOnlyString(day), startTime };

        if (slotMoment(day, startTime).isSameOrBefore(nowInTz())) {
          skipped.push({ ...where, reason: "past" });
          continue;
        }

        const clash = dayBookings.find((x) => {
          const s = normalizeTime(x.startTime), e = normalizeTime(x.endTime);
          return s && e && x.status !== "cancelled" && overlaps(startTime, endTime, s, e);
        });
        if (clash) {
          const isPlayer = (clash.source || "app") === "app";
          if (isPlayer && b.type === "block" && b.cancelConflicts === true) {
            await cancelByOwner(clash, note || "The arena is closed at this time.");
            cancelled.push({ bookingId: clash._id, date: where.date, startTime: clash.startTime, ...brief(clash) });
          } else {
            skipped.push({ ...where, reason: isPlayer ? "player_booking" : "already_held", booking: brief(clash) });
            continue;
          }
        }

        try {
          const doc = await Booking.create({
            user: req.user._id,
            arena: arena._id,
            bookingDate: day,
            startTime,
            endTime,
            totalAmount: Math.round(perHour),
            status: "upcoming",
            source: b.type,
            customerName: b.type === "own" ? customerName || "Owner (own use)" : customerName || undefined,
            customerPhone: customerPhone || undefined,
            note: note || undefined,
            holdGroup,
          });
          created.push({ _id: doc._id, ...where });
          dayBookings.push(doc);
        } catch (err) {
          if (err.code === 11000) skipped.push({ ...where, reason: "just_taken" });
          else throw err;
        }
      }
    }

    const payload = { created: created.length, skipped, cancelled, holdGroup: created.length ? holdGroup : null };
    if (!created.length) {
      return bad(res, skipped.some((s) => s.reason === "player_booking") ? "Some hours already have player bookings." : "Nothing could be added.", 409, payload);
    }
    res.status(201).json(payload);
  } catch (err) {
    next(err);
  }
};

// DELETE /api/owner/holds/:id?scope=one|series  – free a held hour again
const releaseHold = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return bad(res, "Not found", 404);
    const hold = await Booking.findById(req.params.id);
    if (!hold || !["phone", "own", "block"].includes(hold.source)) return bad(res, "Not found", 404);
    if (!(await ownedArena(req.user._id, hold.arena))) return bad(res, "Not found", 404);
    if (hold.status !== "upcoming" || started(hold)) return bad(res, "Only upcoming hours can be released.");

    const targets =
      req.query.scope === "series" && hold.holdGroup
        ? await Booking.find({ holdGroup: hold.holdGroup, arena: hold.arena, status: "upcoming" })
        : [hold];
    let n = 0;
    for (const t of targets) {
      if (started(t)) continue;
      t.status = "cancelled";
      t.cancelledBy = "owner";
      t.updatedAt = new Date();
      await t.save();
      n++;
    }
    res.json({ released: n });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/owner/bookings/:id/cancel  { reason } – the arena cancels a PLAYER's booking
const cancelPlayerBooking = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return bad(res, "Not found", 404);
    const booking = await Booking.findById(req.params.id).populate("user", "FirstName LastName phoneNumber");
    if (!booking || (booking.source || "app") !== "app") return bad(res, "Not found", 404);
    if (!(await ownedArena(req.user._id, booking.arena))) return bad(res, "Not found", 404);

    const reason = String(req.body.reason || "").trim();
    if (reason.length < 3) return bad(res, "Please give the player a short reason.");
    if (booking.status !== "upcoming") return bad(res, "Only upcoming bookings can be cancelled.");
    if (started(booking)) return bad(res, "This booking has already started.");

    await cancelByOwner(booking, reason.slice(0, 200));
    res.json({ message: "Booking cancelled. The player will see your reason in My Bookings.", playerName: brief(booking).playerName, playerPhone: brief(booking).playerPhone });
  } catch (err) {
    next(err);
  }
};

module.exports = { getSchedule, createHold, releaseHold, cancelPlayerBooking };
