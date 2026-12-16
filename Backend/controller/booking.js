const Booking = require("../model/booking");
const User = require("../model/User");
const Arena = require("../model/Arena");
const MatchPost = require("../model/MatchPost");
const { closePostForBooking, expireStartedPosts } = require("../services/matchService");
const { isOwnerApproved } = require("../utils/visibility");
const { escapeRegex, clampInt } = require("../utils/helpers");
const {
  normalizeTime,
  toMinutes,
  parseDateOnly,
  slotMoment,
  nowInTz,
} = require("../utils/time");

const pad = (n) => String(n).padStart(2, "0");

// "upcoming" | "current" | "completed" for a non-cancelled booking
const timeState = (booking, now = nowInTz()) => {
  if (now.isSameOrAfter(slotMoment(booking.bookingDate, booking.endTime))) return "completed";
  if (now.isSameOrAfter(slotMoment(booking.bookingDate, booking.startTime))) return "current";
  return "upcoming";
};

const overlaps = (aStart, aEnd, bStart, bEnd) =>
  toMinutes(aStart) < toMinutes(bEnd) && toMinutes(aEnd) > toMinutes(bStart);

// Is [start,end) free on this arena/date? (ignores cancelled bookings)
const isSlotFree = async (arenaId, bookingDate, start, end, ignoreBookingId = null) => {
  const query = { arena: arenaId, bookingDate, status: { $ne: "cancelled" } };
  if (ignoreBookingId) query._id = { $ne: ignoreBookingId };
  const existing = await Booking.find(query).select("startTime endTime");
  return !existing.some((b) => {
    const s = normalizeTime(b.startTime);
    const e = normalizeTime(b.endTime);
    return s && e && overlaps(start, end, s, e);
  });
};

const makeBooking = async (req, res, next) => {
  try {
    const arenaId = req.params.id;
    const { bookingDate, startTime, endTime } = req.body;

    const date = parseDateOnly(bookingDate);
    const start = normalizeTime(startTime);
    const end = normalizeTime(endTime);
    if (!date || !start || !end) {
      return res.status(400).json({ message: "Valid date, startTime and endTime are required" });
    }

    const arena = await Arena.findById(arenaId);
    if (!arena || !(await isOwnerApproved(arena.createdBy))) return res.status(404).json({ message: "Arena not found" });

    const startMin = toMinutes(start);
    const endMin = toMinutes(end);
    const durationMin = endMin - startMin;
    if (durationMin <= 0 || durationMin % 60 !== 0 || startMin % 60 !== 0) {
      return res.status(400).json({ message: "Bookings must start on the hour and last a whole number of hours" });
    }
    if (startMin < arena.openingHour * 60 || endMin > arena.closingHour * 60) {
      return res.status(400).json({
        message: `This arena is open ${pad(arena.openingHour)}:00 - ${pad(arena.closingHour)}:00`,
      });
    }
    if (slotMoment(date, start).isSameOrBefore(nowInTz())) {
      return res.status(400).json({ message: "You cannot book a time that has already passed" });
    }

    if (!(await isSlotFree(arena._id, date, start, end))) {
      return res.status(409).json({ message: "Slot already booked." });
    }

    // The price is always calculated on the server, never trusted from the client
    const totalAmount = arena.pricePerHour * (durationMin / 60);

    const booking = await Booking.create({
      user: req.user._id,
      arena: arena._id,
      bookingDate: date,
      startTime: start,
      endTime: end,
      totalAmount,
      status: "upcoming",
    });

    res.status(201).json({
      message: "Booking created successfully",
      bookingId: booking._id,
      booking,
    });
  } catch (err) {
    // unique index hit by a simultaneous request for the same slot
    if (err.code === 11000) {
      return res.status(409).json({ message: "Slot already booked." });
    }
    next(err);
  }
};

const getBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find({ user: req.user._id, status: { $ne: "cancelled" } })
      .populate("arena", "name location images sport")
      .sort({ bookingDate: 1, startTime: 1 })
      .lean();

    const posts = await MatchPost.find({ booking: { $in: bookings.map((b) => b._id) } })
      .select("booking status")
      .lean();
    const postByBooking = new Map(posts.map((p) => [String(p.booking), p]));

    const now = nowInTz();
    const result = { completed: [], current: [], upcoming: [], cancelled: [] };
    // recent cancellations, so a player always finds out when the arena cancelled their booking
    result.cancelled = await Booking.find({
      user: req.user._id,
      status: "cancelled",
      source: { $in: ["app", null] },
      updatedAt: { $gte: new Date(Date.now() - 60 * 86400000) },
    })
      .populate("arena", "name location images sport")
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean();
    for (const booking of bookings) {
      const state = timeState(booking, now);
      booking.matchPost = postByBooking.get(String(booking._id)) || null;
      result[state].push(booking);
    }
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

const getAvailableSlots = async (req, res, next) => {
  try {
    const arenaId = req.query.arena;
    const date = parseDateOnly(req.query.bookingDate);
    if (!arenaId || !date) {
      return res.status(400).json({ message: "Arena and booking date (YYYY-MM-DD) are required" });
    }

    const arena = await Arena.findById(arenaId).select("openingHour closingHour pricePerHour createdBy");
    if (!arena || !(await isOwnerApproved(arena.createdBy))) return res.status(404).json({ message: "Arena not found" });

    const booked = await Booking.find({
      arena: arena._id,
      bookingDate: date,
      status: { $ne: "cancelled" },
    }).select("startTime endTime source");

    const now = nowInTz();
    const slots = [];
    for (let hour = arena.openingHour; hour < arena.closingHour; hour++) {
      const startTime = `${pad(hour)}:00`;
      const endTime = `${pad(hour + 1)}:00`;
      const isPast = slotMoment(date, startTime).isSameOrBefore(now);
      const hit = booked.find((b) => {
        const s = normalizeTime(b.startTime);
        const e = normalizeTime(b.endTime);
        return s && e && overlaps(startTime, endTime, s, e);
      });
      const isBooked = !!hit;
      slots.push({
        startTime,
        endTime,
        price: arena.pricePerHour,
        status: isBooked || isPast ? "booked" : "available",
        // players never learn WHY an owner-held hour is taken, only that it is not available
        reason: isBooked ? (hit.source === "block" ? "blocked" : "booked") : isPast ? "past" : null,
      });
    }

    res.status(200).json({ slots });
  } catch (err) {
    next(err);
  }
};

// Shared by the owner and admin list endpoints
const listBookings = async (req, res, baseQuery, arenaSelect, allowedSort) => {
  const { search = "", sortBy = "bookingDate", sortOrder = "desc" } = req.query;
  const page = clampInt(req.query.page, 1, 100000, 1);
  const limit = clampInt(req.query.limit, 1, 100, 5);

  const query = { ...baseQuery };

  if (search) {
    const rx = { $regex: escapeRegex(search), $options: "i" };
    const [users, arenas] = await Promise.all([
      User.find({ $or: [{ FirstName: rx }, { LastName: rx }] }).select("_id"),
      Arena.find({ name: rx, ...(baseQuery.arena ? { _id: baseQuery.arena } : {}) }).select("_id"),
    ]);
    const or = [];
    if (users.length) or.push({ user: { $in: users.map((u) => u._id) } });
    if (arenas.length) or.push({ arena: { $in: arenas.map((a) => a._id) } });
    if (!or.length) {
      return res.status(404).json({ message: "No bookings found matching the search." });
    }
    query.$or = or;
  }

  const sortField = allowedSort.includes(sortBy) ? sortBy : "bookingDate";
  const sort = { [sortField]: sortOrder === "asc" ? 1 : -1 };

  const totalBookings = await Booking.countDocuments(query);
  if (totalBookings === 0) return res.status(404).json({ message: "No bookings found." });

  const bookings = await Booking.find(query)
    .populate({ path: "arena", select: arenaSelect })
    .populate("user", "FirstName LastName Email phoneNumber")
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit);

  res.status(200).json({
    bookings,
    pagination: { totalBookings, currentPage: page, totalPages: Math.ceil(totalBookings / limit), limit },
  });
};

const getAllBookingsOfUsers = async (req, res, next) => {
  try {
    const arenas = await Arena.find({ createdBy: req.user._id }).select("_id");
    if (!arenas.length) {
      return res.status(404).json({ message: "No arenas found for this owner." });
    }
    await listBookings(
      req,
      res,
      { arena: { $in: arenas.map((a) => a._id) } },
      "name location sport",
      ["bookingDate", "totalAmount", "createdAt"]
    );
  } catch (err) {
    next(err);
  }
};

const getAllBookingsForAdmin = async (req, res, next) => {
  try {
    await listBookings(req, res, {}, "name location sport createdBy", ["bookingDate", "totalAmount"]);
  } catch (err) {
    next(err);
  }
};

const deleteBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    await closePostForBooking(booking._id);
    await Booking.findByIdAndDelete(booking._id);
    res.status(200).json({ message: "Booking deleted successfully" });
  } catch (err) {
    next(err);
  }
};

const cancelBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });

    if (String(req.user._id) !== String(booking.user) && req.user.role !== "admin") {
      return res.status(403).json({ message: "Access denied. You are not authorized to cancel this booking." });
    }
    if (booking.status === "cancelled") {
      return res.status(400).json({ message: "Booking is already cancelled." });
    }
    if (timeState(booking) !== "upcoming") {
      return res.status(400).json({ message: "Cannot cancel a booking that has started or is completed." });
    }

    booking.status = "cancelled";
    booking.cancelledBy = req.user.role === "admin" ? "admin" : "user";
    booking.updatedAt = new Date();
    await booking.save();
    await closePostForBooking(booking._id);

    res.status(200).json({ message: "Booking cancelled successfully" });
  } catch (err) {
    next(err);
  }
};

const updateBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });

    const { bookingDate, startTime, endTime, totalAmount, status } = req.body;

    const date = bookingDate ? parseDateOnly(bookingDate) : booking.bookingDate;
    const start = startTime ? normalizeTime(startTime) : normalizeTime(booking.startTime);
    const end = endTime ? normalizeTime(endTime) : normalizeTime(booking.endTime);
    if (!date || !start || !end || toMinutes(end) <= toMinutes(start)) {
      return res.status(400).json({ message: "Invalid date or time" });
    }
    if (status && !["upcoming", "completed", "cancelled"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const newStatus = status || booking.status;
    if (newStatus !== "cancelled" && !(await isSlotFree(booking.arena, date, start, end, booking._id))) {
      return res.status(400).json({ message: "Time slot conflict with another booking." });
    }

    booking.bookingDate = date;
    booking.startTime = start;
    booking.endTime = end;
    if (totalAmount !== undefined && totalAmount !== "") booking.totalAmount = Number(totalAmount);
    booking.status = newStatus;
    booking.updatedAt = new Date();
    await booking.save();

    if (newStatus === "cancelled") await closePostForBooking(booking._id);

    await booking.populate([
      { path: "arena", select: "name location" },
      { path: "user", select: "FirstName LastName Email" },
    ]);
    res.status(200).json({ message: "Booking updated successfully", booking });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: "Time slot conflict with another booking." });
    next(err);
  }
};

// Hourly job: moves finished bookings to "completed" and closes stale match posts.
// It NEVER touches cancelled bookings.
const updateBookingStatus = async () => {
  try {
    const now = nowInTz();
    const limitDate = new Date(`${now.clone().add(1, "day").format("YYYY-MM-DD")}T00:00:00.000Z`);
    const candidates = await Booking.find({ status: "upcoming", bookingDate: { $lte: limitDate } });
    for (const booking of candidates) {
      if (timeState(booking, now) === "completed") {
        booking.status = "completed";
        booking.updatedAt = new Date();
        await booking.save();
      }
    }
    await expireStartedPosts();
  } catch (error) {
    console.error("Error updating booking statuses:", error);
  }
};

const startBookingStatusUpdater = () => {
  console.log("Starting booking status updater...");
  updateBookingStatus();
  setInterval(updateBookingStatus, 15 * 60 * 1000); // every 15 minutes
};

module.exports = {
  makeBooking,
  getBookings,
  getAvailableSlots,
  getAllBookingsOfUsers,
  getAllBookingsForAdmin,
  deleteBooking,
  updateBooking,
  cancelBooking,
  startBookingStatusUpdater,
  updateBookingStatus,
};
