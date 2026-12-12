const mongoose = require("mongoose");
const Booking = require("../model/booking");
const Arena = require("../model/Arena");
const MatchPost = require("../model/MatchPost");
const MatchRequest = require("../model/MatchRequest");
const { SPORT_KEYS } = require("../Constants/Sports");
const { escapeRegex, clampInt } = require("../utils/helpers");
const { slotMoment, nowInTz, parseDateOnly, normalizeTime } = require("../utils/time");

const SKILLS = ["beginner", "intermediate", "advanced"];
const COSTS = ["host_pays", "split_equally", "loser_pays"];
const OUTCOMES = ["host_won", "opponent_won", "draw"];

const gameFinished = (post) => slotMoment(post.bookingDate, post.endTime).isSameOrBefore(nowInTz());

// How much the opponent has to pay the host (the host booked, so the host pays the venue).
// null = not known yet (loser_pays and the result is not confirmed).
const opponentOwes = (post) => {
  const fee = post.courtFee || 0;
  if (post.costSharing === "host_pays") return 0;
  if (post.costSharing === "split_equally") return Math.round(fee / 2);
  const r = post.result;
  if (r?.status !== "confirmed") return null;
  if (r.outcome === "host_won") return fee; // opponent lost -> pays everything
  if (r.outcome === "opponent_won") return 0; // host lost -> host bears everything
  return Math.round(fee / 2); // draw -> split
};

const decorate = (post) => {
  post.gameFinished = gameFinished(post);
  post.opponentOwes = post.status === "matched" ? opponentOwes(post) : null;
  return post;
};

const POST_POPULATE = [
  { path: "arena", select: "name location images sport pricePerHour teamSize" },
  { path: "host", select: "FirstName LastName" },
];

const validId = (id) => mongoose.isValidObjectId(id);
const isFuture = (post) => slotMoment(post.bookingDate, post.startTime).isAfter(nowInTz());
const clean = (v) => (typeof v === "string" ? v.trim() : v);

// Phone / email are only shared after the host accepted the request.
const withContact = (userDoc) => ({
  _id: userDoc._id,
  FirstName: userDoc.FirstName,
  LastName: userDoc.LastName,
  phoneNumber: userDoc.phoneNumber,
  Email: userDoc.Email,
});
const withoutContact = (userDoc) => ({
  _id: userDoc._id,
  FirstName: userDoc.FirstName,
  LastName: userDoc.LastName,
});

// ---------- public ----------

// GET /api/matches?sport=&location=&date=&skillLevel=&page=&limit=
const listPosts = async (req, res, next) => {
  try {
    const { sport, location, date, skillLevel } = req.query;
    const page = clampInt(req.query.page, 1, 100000, 1);
    const limit = clampInt(req.query.limit, 1, 50, 9);

    const now = nowInTz();
    const today = new Date(`${now.format("YYYY-MM-DD")}T00:00:00.000Z`);

    const query = {
      status: "open",
      $or: [
        { bookingDate: { $gt: today } },
        { bookingDate: today, startTime: { $gt: now.format("HH:mm") } },
      ],
    };

    if (sport) {
      if (!SPORT_KEYS.includes(sport)) return res.status(400).json({ message: "Unknown sport" });
      query.sport = sport;
    }
    if (skillLevel) {
      if (!SKILLS.includes(skillLevel)) return res.status(400).json({ message: "Unknown skill level" });
      query.skillLevel = skillLevel;
    }
    if (date) {
      const d = parseDateOnly(date);
      if (!d) return res.status(400).json({ message: "date must be YYYY-MM-DD" });
      query.bookingDate = d;
      delete query.$or;
      if (d.getTime() === today.getTime()) query.startTime = { $gt: now.format("HH:mm") };
      if (d < today) return res.json({ posts: [], pagination: { total: 0, page, totalPages: 0, limit } });
    }
    if (location) {
      const arenas = await Arena.find({ location: new RegExp(escapeRegex(location), "i") }).select("_id");
      query.arena = { $in: arenas.map((a) => a._id) };
    }

    const total = await MatchPost.countDocuments(query);
    const posts = await MatchPost.find(query)
      .populate(POST_POPULATE)
      .sort({ bookingDate: 1, startTime: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    // how many people already asked (so users see how popular a match is)
    const counts = await MatchRequest.aggregate([
      { $match: { post: { $in: posts.map((p) => p._id) }, status: "pending" } },
      { $group: { _id: "$post", n: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.n]));
    posts.forEach((p) => (p.pendingRequests = countMap.get(String(p._id)) || 0));

    res.json({ posts, pagination: { total, page, totalPages: Math.ceil(total / limit), limit } });
  } catch (err) {
    next(err);
  }
};

const getPost = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Match post not found" });
    const post = await MatchPost.findById(req.params.id).populate(POST_POPULATE).lean();
    if (!post) return res.status(404).json({ message: "Match post not found" });
    res.json(post);
  } catch (err) {
    next(err);
  }
};

// ---------- host ----------

// POST /api/matches   { bookingId, teamName, skillLevel, playersPerTeam, costSharing, message }
const createPost = async (req, res, next) => {
  try {
    const { bookingId } = req.body;
    if (!validId(bookingId)) return res.status(400).json({ message: "bookingId is required" });

    const booking = await Booking.findById(bookingId);
    if (!booking || String(booking.user) !== String(req.user._id)) {
      return res.status(404).json({ message: "Booking not found" });
    }
    const start = normalizeTime(booking.startTime);
    if (booking.status !== "upcoming" || !start || slotMoment(booking.bookingDate, start).isSameOrBefore(nowInTz())) {
      return res.status(400).json({ message: "You can only look for an opponent for an upcoming booking." });
    }

    const arena = await Arena.findById(booking.arena);
    if (!arena) return res.status(404).json({ message: "Arena not found" });

    const teamName = clean(req.body.teamName);
    if (!teamName) return res.status(400).json({ message: "Team name is required" });

    const skillLevel = req.body.skillLevel || "intermediate";
    const costSharing = req.body.costSharing || "split_equally";
    if (!SKILLS.includes(skillLevel)) return res.status(400).json({ message: "Invalid skill level" });
    if (!COSTS.includes(costSharing)) return res.status(400).json({ message: "Invalid cost sharing option" });

    const data = {
      teamName,
      skillLevel,
      costSharing,
      courtFee: booking.totalAmount,
      result: { hostReport: null, opponentReport: null, outcome: null, status: "none" },
      playersPerTeam: Number(req.body.playersPerTeam) || arena.teamSize,
      message: clean(req.body.message) || undefined,
      status: "open",
      acceptedRequest: null,
    };

    let post = await MatchPost.findOne({ booking: booking._id });
    if (post) {
      if (post.status !== "closed") {
        return res.status(409).json({ message: "You already posted this booking for opponents." });
      }
      // host closed it earlier and wants to publish again
      await MatchRequest.deleteMany({ post: post._id });
      post.set(data);
      await post.save();
    } else {
      post = await MatchPost.create({
        ...data,
        booking: booking._id,
        arena: arena._id,
        sport: arena.sport,
        host: req.user._id,
        bookingDate: booking.bookingDate,
        startTime: start,
        endTime: normalizeTime(booking.endTime),
      });
    }

    await post.populate(POST_POPULATE);
    res.status(201).json(post);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: "You already posted this booking for opponents." });
    next(err);
  }
};

// GET /api/my/matches  – my posts, each with its requests
const getMyPosts = async (req, res, next) => {
  try {
    const posts = await MatchPost.find({ host: req.user._id })
      .populate(POST_POPULATE)
      .sort({ bookingDate: -1, startTime: -1 })
      .lean();

    const requests = await MatchRequest.find({ post: { $in: posts.map((p) => p._id) } })
      .populate("requester", "FirstName LastName phoneNumber Email")
      .sort({ createdAt: 1 })
      .lean();

    const byPost = new Map();
    for (const r of requests) {
      r.requester = r.status === "accepted" ? withContact(r.requester) : withoutContact(r.requester);
      const key = String(r.post);
      if (!byPost.has(key)) byPost.set(key, []);
      byPost.get(key).push(r);
    }
    posts.forEach((p) => {
      p.requests = byPost.get(String(p._id)) || [];
      decorate(p);
    });

    res.json({ posts });
  } catch (err) {
    next(err);
  }
};

const closePost = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Match post not found" });
    const post = await MatchPost.findOne({ _id: req.params.id, host: req.user._id });
    if (!post) return res.status(404).json({ message: "Match post not found" });
    if (post.status === "closed") return res.status(400).json({ message: "Post is already closed" });
    if (post.status === "matched" && gameFinished(post)) {
      return res.status(400).json({ message: "This game has already been played." });
    }

    post.status = "closed";
    post.acceptedRequest = null;
    await post.save();
    await MatchRequest.updateMany(
      { post: post._id, status: { $in: ["pending", "accepted"] } },
      { status: "rejected" }
    );
    res.json({ message: "Post closed" });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/match-requests/:requestId/respond   { action: "accept" | "reject" }
const respondToRequest = async (req, res, next) => {
  try {
    const { action } = req.body;
    if (!["accept", "reject"].includes(action)) {
      return res.status(400).json({ message: 'action must be "accept" or "reject"' });
    }
    if (!validId(req.params.requestId)) return res.status(404).json({ message: "Request not found" });

    const request = await MatchRequest.findById(req.params.requestId);
    if (!request) return res.status(404).json({ message: "Request not found" });

    const post = await MatchPost.findById(request.post);
    if (!post || String(post.host) !== String(req.user._id)) {
      return res.status(404).json({ message: "Request not found" });
    }
    if (request.status !== "pending") {
      return res.status(400).json({ message: `This request is already ${request.status}.` });
    }

    if (action === "reject") {
      request.status = "rejected";
      await request.save();
      return res.json({ message: "Request rejected" });
    }

    if (!isFuture(post)) return res.status(400).json({ message: "This match has already started." });

    // atomic: only one request can ever win an open post
    const won = await MatchPost.findOneAndUpdate(
      { _id: post._id, status: "open" },
      { status: "matched", acceptedRequest: request._id },
      { new: true }
    );
    if (!won) return res.status(409).json({ message: "You already accepted another opponent." });

    request.status = "accepted";
    await request.save();
    await MatchRequest.updateMany(
      { post: post._id, _id: { $ne: request._id }, status: "pending" },
      { status: "rejected" }
    );

    await request.populate("requester", "FirstName LastName phoneNumber Email");
    res.json({ message: "Opponent confirmed", opponent: withContact(request.requester) });
  } catch (err) {
    next(err);
  }
};

// ---------- opponent ----------

// POST /api/matches/:id/requests   { teamName, playersCount, message }
const sendRequest = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Match post not found" });
    const post = await MatchPost.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Match post not found" });

    if (String(post.host) === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot request your own match." });
    }
    if (post.status !== "open" || !isFuture(post)) {
      return res.status(400).json({ message: "This match is no longer open." });
    }

    const teamName = clean(req.body.teamName);
    if (!teamName) return res.status(400).json({ message: "Team name is required" });

    // The same person must not hold two games at the same time
    const clash = await Booking.find({
      user: req.user._id,
      bookingDate: post.bookingDate,
      status: { $ne: "cancelled" },
    }).select("startTime endTime");
    const [ps, pe] = [post.startTime, post.endTime];
    if (clash.some((b) => normalizeTime(b.startTime) < pe && normalizeTime(b.endTime) > ps)) {
      return res.status(400).json({ message: "You already have a booking at that time." });
    }

    let request = await MatchRequest.findOne({ post: post._id, requester: req.user._id });
    const fields = {
      teamName,
      playersCount: Number(req.body.playersCount) || post.playersPerTeam,
      message: clean(req.body.message) || undefined,
      status: "pending",
    };
    if (request) {
      if (request.status !== "withdrawn") {
        return res.status(409).json({ message: "You already sent a request for this match." });
      }
      request.set(fields); // re-apply after withdrawing
      await request.save();
    } else {
      request = await MatchRequest.create({ ...fields, post: post._id, requester: req.user._id });
    }

    res.status(201).json(request);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: "You already sent a request for this match." });
    next(err);
  }
};

// GET /api/my/match-requests
const getMyRequests = async (req, res, next) => {
  try {
    const requests = await MatchRequest.find({ requester: req.user._id })
      .populate({
        path: "post",
        populate: [
          ...POST_POPULATE,
          { path: "host", select: "FirstName LastName phoneNumber Email" },
        ],
      })
      .sort({ createdAt: -1 })
      .lean();

    for (const r of requests) {
      if (!r.post) continue;
      decorate(r.post);
      r.post.host = r.status === "accepted" ? withContact(r.post.host) : withoutContact(r.post.host);
    }
    res.json({ requests: requests.filter((r) => r.post) });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/match-requests/:requestId/withdraw
const withdrawRequest = async (req, res, next) => {
  try {
    if (!validId(req.params.requestId)) return res.status(404).json({ message: "Request not found" });
    const request = await MatchRequest.findOne({ _id: req.params.requestId, requester: req.user._id });
    if (!request) return res.status(404).json({ message: "Request not found" });
    if (!["pending", "accepted"].includes(request.status)) {
      return res.status(400).json({ message: `This request is already ${request.status}.` });
    }

    const wasAccepted = request.status === "accepted";
    if (wasAccepted) {
      const post = await MatchPost.findById(request.post);
      if (post && gameFinished(post)) {
        return res.status(400).json({ message: "This game has already been played." });
      }
    }
    request.status = "withdrawn";
    await request.save();

    if (wasAccepted) {
      // the host is looking for an opponent again
      await MatchPost.findOneAndUpdate(
        { _id: request.post, status: "matched", acceptedRequest: request._id },
        { status: "open", acceptedRequest: null }
      );
    }
    res.json({ message: "Request withdrawn" });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/matches/:id/result   { outcome: "host_won" | "opponent_won" | "draw" }
// Either team reports after the game. Two matching reports confirm the result.
const reportResult = async (req, res, next) => {
  try {
    const { outcome } = req.body;
    if (!OUTCOMES.includes(outcome)) {
      return res.status(400).json({ message: `outcome must be one of: ${OUTCOMES.join(", ")}` });
    }
    if (!validId(req.params.id)) return res.status(404).json({ message: "Match not found" });

    const post = await MatchPost.findById(req.params.id).populate("acceptedRequest");
    if (!post) return res.status(404).json({ message: "Match not found" });

    const isHost = String(post.host) === String(req.user._id);
    const isOpponent = post.acceptedRequest && String(post.acceptedRequest.requester) === String(req.user._id);
    if (!isHost && !isOpponent) return res.status(404).json({ message: "Match not found" });

    if (post.status !== "matched") {
      return res.status(400).json({ message: "Only a match with a confirmed opponent can have a result." });
    }
    if (!gameFinished(post)) {
      return res.status(400).json({ message: "You can report the result after the game has finished." });
    }

    const r = post.result;
    if (r.status === "confirmed") {
      return res.status(400).json({ message: "The result has already been confirmed by both teams." });
    }
    if (isHost) r.hostReport = outcome;
    else r.opponentReport = outcome;

    if (r.hostReport && r.opponentReport) {
      if (r.hostReport === r.opponentReport) {
        r.outcome = r.hostReport;
        r.status = "confirmed";
      } else {
        r.outcome = null;
        r.status = "disputed";
      }
    } else {
      r.outcome = null;
      r.status = "pending";
    }
    await post.save();

    const plain = post.toObject();
    res.json({ result: plain.result, opponentOwes: opponentOwes(plain) });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listPosts,
  reportResult,
  getPost,
  createPost,
  getMyPosts,
  closePost,
  respondToRequest,
  sendRequest,
  getMyRequests,
  withdrawRequest,
};
