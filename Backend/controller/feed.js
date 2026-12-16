const mongoose = require("mongoose");
const Arena = require("../model/Arena");
const FeedPost = require("../model/FeedPost");
const FeedComment = require("../model/FeedComment");
const FeedChallenge = require("../model/FeedChallenge");
const { SPORTS, SPORT_KEYS } = require("../Constants/Sports");
const { escapeRegex, clampInt, haversineKm } = require("../utils/helpers");
const { isOwnerApproved } = require("../utils/visibility");

const SKILLS = ["beginner", "intermediate", "advanced"];
const MAX_OPEN_POSTS = 5;
const MAX_COMMENTS_PER_HOUR = 20;
const MAX_DAYS_AHEAD = 90;

const validId = (id) => mongoose.isValidObjectId(id);
const clean = (v) => (typeof v === "string" ? v.trim() : v);
const bad = (res, message, status = 400) => res.status(status).json({ message });

// Only a first name and last initial is ever shown publicly
const publicName = (u) => (u ? `${u.FirstName} ${(u.LastName || "").charAt(0)}.` : "Someone");
const contact = (u) => ({ _id: u._id, name: `${u.FirstName} ${u.LastName}`, phoneNumber: u.phoneNumber, Email: u.Email });
const nameOnly = (u) => ({ _id: u._id, name: `${u.FirstName} ${u.LastName}` });

const expired = (post) => post.playAt && new Date(post.playAt) < new Date();

const shapePost = (p, extra = {}) => ({
  _id: p._id,
  author: { _id: p.author._id, name: publicName(p.author) },
  sport: p.sport,
  teamName: p.teamName,
  skillLevel: p.skillLevel,
  playersPerTeam: p.playersPerTeam,
  text: p.text || "",
  playAt: p.playAt,
  venue: p.venue,
  location: p.geo?.coordinates?.length === 2 ? { lat: p.geo.coordinates[1], lng: p.geo.coordinates[0] } : null,
  status: p.status,
  createdAt: p.createdAt,
  ...extra,
});

const parseGeo = (lat, lng) => {
  if ((lat === undefined || lat === "" || lat === null) && (lng === undefined || lng === "" || lng === null)) return null;
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) {
    const err = new Error("Invalid map location.");
    err.status = 400;
    throw err;
  }
  return { type: "Point", coordinates: [ln, la] };
};

const countsFor = async (postIds) => {
  const [comments, challenges] = await Promise.all([
    FeedComment.aggregate([{ $match: { post: { $in: postIds } } }, { $group: { _id: "$post", n: { $sum: 1 } } }]),
    FeedChallenge.aggregate([
      { $match: { post: { $in: postIds }, status: "pending" } },
      { $group: { _id: "$post", n: { $sum: 1 } } },
    ]),
  ]);
  const c = new Map(comments.map((x) => [String(x._id), x.n]));
  const h = new Map(challenges.map((x) => [String(x._id), x.n]));
  return (id) => ({ commentCount: c.get(String(id)) || 0, challengeCount: h.get(String(id)) || 0 });
};

// ---------------------------------------------------------------- posts

// GET /api/feed?sport=&q=&lat=&lng=&radiusKm=&page=&limit=
const listFeed = async (req, res, next) => {
  try {
    const { sport, q, lat, lng } = req.query;
    const page = clampInt(req.query.page, 1, 100000, 1);
    const limit = clampInt(req.query.limit, 1, 30, 10);
    const radiusKm = clampInt(req.query.radiusKm, 1, 200, 25);

    const and = [
      { status: "open" },
      { $or: [{ playAt: null }, { playAt: { $gte: new Date() } }] },
    ];
    if (sport) {
      if (!SPORT_KEYS.includes(sport)) return bad(res, "Unknown sport");
      and.push({ sport });
    }
    if (q) {
      const rx = new RegExp(escapeRegex(String(q).slice(0, 60)), "i");
      and.push({ $or: [{ "venue.name": rx }, { "venue.address": rx }, { teamName: rx }, { text: rx }] });
    }

    const near = lat !== undefined && lng !== undefined && lat !== "" && lng !== "";
    let origin = null;
    if (near) {
      const g = parseGeo(lat, lng);
      origin = { lat: g.coordinates[1], lng: g.coordinates[0] };
      and.push({ geo: { $geoWithin: { $centerSphere: [g.coordinates, radiusKm / 6378.1] } } });
    }

    const query = { $and: and };
    let posts;
    let total;
    if (near) {
      const all = await FeedPost.find(query).populate("author", "FirstName LastName").limit(300).lean();
      all.forEach((p) => {
        p._distanceKm = haversineKm(origin.lat, origin.lng, p.geo.coordinates[1], p.geo.coordinates[0]);
      });
      all.sort((a, b) => a._distanceKm - b._distanceKm);
      total = all.length;
      posts = all.slice((page - 1) * limit, page * limit);
    } else {
      total = await FeedPost.countDocuments(query);
      posts = await FeedPost.find(query)
        .populate("author", "FirstName LastName")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    }

    const counts = await countsFor(posts.map((p) => p._id));
    res.json({
      posts: posts.map((p) =>
        shapePost(p, {
          ...counts(p._id),
          distanceKm: p._distanceKm !== undefined ? Math.round(p._distanceKm * 10) / 10 : null,
        })
      ),
      pagination: { total, page, totalPages: Math.ceil(total / limit), limit },
    });
  } catch (err) {
    if (err.status === 400) return bad(res, err.message);
    next(err);
  }
};

const getFeedPost = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return bad(res, "Post not found", 404);
    const p = await FeedPost.findById(req.params.id).populate("author", "FirstName LastName").lean();
    if (!p || p.status === "closed") return bad(res, "Post not found", 404);
    const counts = await countsFor([p._id]);
    res.json(shapePost(p, counts(p._id)));
  } catch (err) {
    next(err);
  }
};

// POST /api/feed
const createFeedPost = async (req, res, next) => {
  try {
    const b = req.body;
    const sport = b.sport;
    if (!SPORT_KEYS.includes(sport)) return bad(res, "Please choose a sport.");

    const teamName = clean(b.teamName);
    if (!teamName) return bad(res, "Team name is required.");

    const skillLevel = b.skillLevel || "intermediate";
    if (!SKILLS.includes(skillLevel)) return bad(res, "Invalid skill level.");

    let playAt = null;
    if (b.playAt) {
      playAt = new Date(b.playAt);
      if (Number.isNaN(playAt.getTime())) return bad(res, "Invalid date and time.");
      if (playAt <= new Date()) return bad(res, "The game time must be in the future.");
      if (playAt > new Date(Date.now() + MAX_DAYS_AHEAD * 86400000)) {
        return bad(res, `Please pick a date within the next ${MAX_DAYS_AHEAD} days.`);
      }
    }

    const venue = { arena: null, name: clean(b.venueName), address: clean(b.venueAddress) };
    if (b.arenaId) {
      if (!validId(b.arenaId)) return bad(res, "Arena not found.", 404);
      const arena = await Arena.findById(b.arenaId);
      if (!arena || !(await isOwnerApproved(arena.createdBy))) return bad(res, "Arena not found.", 404);
      if (arena.sport !== sport) {
        return bad(res, `${arena.name} is a ${SPORTS[arena.sport]?.label || arena.sport} arena.`);
      }
      venue.arena = arena._id;
      venue.name = arena.name;
      venue.address = arena.location;
    }
    if (!venue.name) return bad(res, "Please choose an arena or type the name of the venue.");

    const geo = parseGeo(b.lat, b.lng);

    const openCount = await FeedPost.countDocuments({ author: req.user._id, status: "open" });
    if (openCount >= MAX_OPEN_POSTS) {
      return bad(res, `You already have ${MAX_OPEN_POSTS} open posts. Close one before creating another.`, 429);
    }

    const post = await FeedPost.create({
      author: req.user._id,
      sport,
      teamName,
      skillLevel,
      playersPerTeam: Number(b.playersPerTeam) || SPORTS[sport].defaultTeamSize,
      text: clean(b.text) || undefined,
      playAt,
      venue,
      ...(geo ? { geo } : {}),
    });
    await post.populate("author", "FirstName LastName");
    res.status(201).json(shapePost(post.toObject(), { commentCount: 0, challengeCount: 0 }));
  } catch (err) {
    if (err.status === 400) return bad(res, err.message);
    next(err);
  }
};

const removePostData = async (postId) => {
  await Promise.all([FeedComment.deleteMany({ post: postId }), FeedChallenge.deleteMany({ post: postId })]);
  await FeedPost.deleteOne({ _id: postId });
};

// DELETE /api/feed/:id   (author or admin)
const deleteFeedPost = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return bad(res, "Post not found", 404);
    const post = await FeedPost.findById(req.params.id);
    if (!post) return bad(res, "Post not found", 404);
    if (String(post.author) !== String(req.user._id) && req.user.role !== "admin") {
      return bad(res, "You can only delete your own posts.", 403);
    }
    await removePostData(post._id);
    res.json({ message: "Post deleted" });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/feed/:id/close   (author)
const closeFeedPost = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return bad(res, "Post not found", 404);
    const post = await FeedPost.findOne({ _id: req.params.id, author: req.user._id });
    if (!post) return bad(res, "Post not found", 404);
    if (post.status === "closed") return bad(res, "Post is already closed.");
    post.status = "closed";
    post.acceptedChallenge = null;
    await post.save();
    await FeedChallenge.updateMany({ post: post._id, status: { $in: ["pending", "accepted"] } }, { status: "rejected" });
    res.json({ message: "Post closed" });
  } catch (err) {
    next(err);
  }
};

// ---------------------------------------------------------------- comments

const listComments = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return bad(res, "Post not found", 404);
    const comments = await FeedComment.find({ post: req.params.id })
      .populate("author", "FirstName LastName role")
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();
    res.json({
      comments: comments.map((c) => ({
        _id: c._id,
        text: c.text,
        createdAt: c.createdAt,
        author: { _id: c.author?._id, name: publicName(c.author), isOwner: c.author?.role === "owner" },
      })),
    });
  } catch (err) {
    next(err);
  }
};

const addComment = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return bad(res, "Post not found", 404);
    const post = await FeedPost.findById(req.params.id);
    if (!post || post.status === "closed") return bad(res, "Post not found", 404);

    const text = clean(req.body.text);
    if (!text) return bad(res, "Write something first.");
    if (text.length > 300) return bad(res, "Comments can be up to 300 characters.");

    const recent = await FeedComment.countDocuments({
      author: req.user._id,
      createdAt: { $gte: new Date(Date.now() - 3600000) },
    });
    if (recent >= MAX_COMMENTS_PER_HOUR) return bad(res, "You are commenting too fast. Please wait a bit.", 429);

    const c = await FeedComment.create({ post: post._id, author: req.user._id, text });
    res.status(201).json({
      _id: c._id,
      text: c.text,
      createdAt: c.createdAt,
      author: { _id: req.user._id, name: `${req.user.FirstName} ${(req.user.LastName || "").charAt(0)}.`, isOwner: req.user.role === "owner" },
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/feed/comments/:commentId  (comment author, post author, or admin)
const deleteComment = async (req, res, next) => {
  try {
    if (!validId(req.params.commentId)) return bad(res, "Comment not found", 404);
    const c = await FeedComment.findById(req.params.commentId);
    if (!c) return bad(res, "Comment not found", 404);
    const post = await FeedPost.findById(c.post).select("author");
    const me = String(req.user._id);
    if (String(c.author) !== me && String(post?.author) !== me && req.user.role !== "admin") {
      return bad(res, "You cannot delete this comment.", 403);
    }
    await c.deleteOne();
    res.json({ message: "Comment deleted" });
  } catch (err) {
    next(err);
  }
};

// ---------------------------------------------------------------- challenges ("Accept challenge")

// POST /api/feed/:id/challenges   { teamName, playersCount, message }
const sendChallenge = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return bad(res, "Post not found", 404);
    const post = await FeedPost.findById(req.params.id);
    if (!post || post.status === "closed") return bad(res, "Post not found", 404);
    if (String(post.author) === String(req.user._id)) return bad(res, "You cannot accept your own challenge.");
    if (post.status !== "open" || expired(post)) return bad(res, "This challenge is no longer open.");

    const teamName = clean(req.body.teamName);
    if (!teamName) return bad(res, "Team name is required.");

    const fields = {
      teamName,
      playersCount: Number(req.body.playersCount) || post.playersPerTeam,
      message: clean(req.body.message) || undefined,
      status: "pending",
    };

    let ch = await FeedChallenge.findOne({ post: post._id, responder: req.user._id });
    if (ch) {
      if (ch.status !== "withdrawn") return bad(res, "You already answered this challenge.", 409);
      ch.set(fields);
      await ch.save();
    } else {
      ch = await FeedChallenge.create({ ...fields, post: post._id, responder: req.user._id });
    }
    res.status(201).json(ch);
  } catch (err) {
    if (err.code === 11000) return bad(res, "You already answered this challenge.", 409);
    next(err);
  }
};

// GET /api/my/feed  – my posts with the answers they received
const getMyFeed = async (req, res, next) => {
  try {
    const posts = await FeedPost.find({ author: req.user._id, status: { $ne: "closed" } })
      .populate("author", "FirstName LastName")
      .sort({ createdAt: -1 })
      .lean();
    const challenges = await FeedChallenge.find({ post: { $in: posts.map((p) => p._id) } })
      .populate("responder", "FirstName LastName phoneNumber Email")
      .sort({ createdAt: 1 })
      .lean();

    const byPost = new Map();
    for (const c of challenges) {
      c.responder = c.status === "accepted" ? contact(c.responder) : nameOnly(c.responder);
      const k = String(c.post);
      if (!byPost.has(k)) byPost.set(k, []);
      byPost.get(k).push(c);
    }
    res.json({ posts: posts.map((p) => shapePost(p, { challenges: byPost.get(String(p._id)) || [], expired: !!expired(p) })) });
  } catch (err) {
    next(err);
  }
};

// GET /api/my/feed-challenges – challenges I accepted
const getMyChallenges = async (req, res, next) => {
  try {
    const list = await FeedChallenge.find({ responder: req.user._id })
      .populate({ path: "post", populate: { path: "author", select: "FirstName LastName phoneNumber Email" } })
      .sort({ createdAt: -1 })
      .lean();

    const challenges = list
      .filter((c) => c.post)
      .map((c) => {
        const a = c.post.author;
        const shown = c.status === "accepted" ? contact(a) : nameOnly(a);
        return { ...c, post: shapePost({ ...c.post, author: a }, { author: shown }) };
      });
    res.json({ challenges });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/feed/challenges/:cid/respond  { action: "accept" | "reject" }  (post author)
const respondToChallenge = async (req, res, next) => {
  try {
    const { action } = req.body;
    if (!["accept", "reject"].includes(action)) return bad(res, 'action must be "accept" or "reject"');
    if (!validId(req.params.cid)) return bad(res, "Challenge not found", 404);

    const ch = await FeedChallenge.findById(req.params.cid);
    if (!ch) return bad(res, "Challenge not found", 404);
    const post = await FeedPost.findById(ch.post);
    if (!post || String(post.author) !== String(req.user._id)) return bad(res, "Challenge not found", 404);
    if (ch.status !== "pending") return bad(res, `This answer is already ${ch.status}.`);

    if (action === "reject") {
      ch.status = "rejected";
      await ch.save();
      return res.json({ message: "Rejected" });
    }

    if (expired(post)) return bad(res, "The planned game time has already passed.");
    const won = await FeedPost.findOneAndUpdate(
      { _id: post._id, status: "open" },
      { status: "matched", acceptedChallenge: ch._id },
      { new: true }
    );
    if (!won) return bad(res, "You already accepted another team.", 409);

    ch.status = "accepted";
    await ch.save();
    await FeedChallenge.updateMany({ post: post._id, _id: { $ne: ch._id }, status: "pending" }, { status: "rejected" });
    await ch.populate("responder", "FirstName LastName phoneNumber Email");
    res.json({ message: "Opponent confirmed", opponent: contact(ch.responder) });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/feed/challenges/:cid/withdraw  (responder)
const withdrawChallenge = async (req, res, next) => {
  try {
    if (!validId(req.params.cid)) return bad(res, "Challenge not found", 404);
    const ch = await FeedChallenge.findOne({ _id: req.params.cid, responder: req.user._id });
    if (!ch) return bad(res, "Challenge not found", 404);
    if (!["pending", "accepted"].includes(ch.status)) return bad(res, `This answer is already ${ch.status}.`);

    const wasAccepted = ch.status === "accepted";
    ch.status = "withdrawn";
    await ch.save();
    if (wasAccepted) {
      await FeedPost.findOneAndUpdate(
        { _id: ch.post, status: "matched", acceptedChallenge: ch._id },
        { status: "open", acceptedChallenge: null }
      );
    }
    res.json({ message: "Withdrawn" });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listFeed,
  getFeedPost,
  createFeedPost,
  deleteFeedPost,
  closeFeedPost,
  listComments,
  addComment,
  deleteComment,
  sendChallenge,
  getMyFeed,
  getMyChallenges,
  respondToChallenge,
  withdrawChallenge,
};
