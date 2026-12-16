const express = require("express");
const User = require("../model/User");
const Arena = require("../model/Arena");
const Booking = require("../model/booking");
const FeedPost = require("../model/FeedPost");
const MatchPost = require("../model/MatchPost");
const { nowInTz } = require("../utils/time");
const { approvedOwnerIds } = require("../utils/visibility");

const router = express.Router();

let cache = { at: 0, data: null };

// GET /api/stats – REAL, aggregate-only numbers for the home page (no personal data)
router.get("/api/stats", async (req, res, next) => {
  try {
    if (cache.data && Date.now() - cache.at < 60 * 1000) return res.json(cache.data);

    const now = nowInTz();
    const today = new Date(`${now.format("YYYY-MM-DD")}T00:00:00.000Z`);
    const [arenas, players, bookings, feedOpen, matchOpen] = await Promise.all([
      approvedOwnerIds().then((ids) => Arena.countDocuments({ createdBy: { $in: ids } })),
      User.countDocuments({ role: "user" }),
      Booking.countDocuments({ status: { $ne: "cancelled" }, source: { $in: ["app", null] } }),
      FeedPost.countDocuments({ status: "open", $or: [{ playAt: null }, { playAt: { $gte: new Date() } }] }),
      MatchPost.countDocuments({ status: "open", bookingDate: { $gte: today } }),
    ]);

    cache = { at: Date.now(), data: { arenas, players, bookings, openChallenges: feedOpen + matchOpen } };
    res.json(cache.data);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
