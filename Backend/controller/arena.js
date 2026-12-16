const mongoose = require("mongoose");
const Arena = require("../model/Arena");
const Review = require("../model/review");
const Booking = require("../model/booking");
const { SPORTS, SPORT_KEYS } = require("../Constants/Sports");
const { escapeRegex } = require("../utils/helpers");
const { saveImage } = require("../utils/upload");
const { nowInTz } = require("../utils/time");
const { approvedOwnerIds, isOwnerApproved } = require("../utils/visibility");

const MIN_IMAGES = 2;

// avgRating + reviewCount for many arenas with ONE query
const ratingsFor = async (arenaIds) => {
  const rows = await Review.aggregate([
    { $match: { arena: { $in: arenaIds } } },
    { $group: { _id: "$arena", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r]));
};

const withRating = (arena, map) => {
  const r = map.get(String(arena._id));
  arena.avgRating = r ? Number(r.avg.toFixed(1)) : "No ratings";
  arena.reviewCount = r ? r.count : 0;
  return arena;
};

const getSports = (req, res) => {
  res.json({ sports: SPORT_KEYS.map((key) => ({ key, ...SPORTS[key] })) });
};

const getArenas = async (req, res, next) => {
  try {
    const { searchTerm = "", location = "", sport = "", sortByPrice = "asc" } = req.query;
    const priceFrom = parseFloat(req.query.priceFrom) || 0;
    const priceTo = parseFloat(req.query.priceTo) || Number.MAX_VALUE;

    const and = [
      { name: new RegExp(escapeRegex(searchTerm), "i") },
      { pricePerHour: { $gte: priceFrom, $lte: priceTo } },
    ];
    if (location) and.push({ location: new RegExp(escapeRegex(location), "i") });
    if (sport) {
      if (!SPORT_KEYS.includes(sport)) return res.status(400).json({ message: "Unknown sport" });
      and.push({ sport });
    }

    and.push({ createdBy: { $in: await approvedOwnerIds() } }); // arenas of unverified owners stay hidden
    const arenas = await Arena.find({ $and: and })
      .populate("createdBy", "FirstName LastName")
      .sort({ pricePerHour: sortByPrice === "desc" ? -1 : 1 })
      .lean();

    const ratings = await ratingsFor(arenas.map((a) => a._id));
    arenas.forEach((a) => withRating(a, ratings));

    res.status(200).send({ total: arenas.length, arenas });
  } catch (err) {
    next(err);
  }
};

const getSingleArena = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: "Arena not found" });
    }
    const arena = await Arena.findById(req.params.id)
      .populate("createdBy", "FirstName LastName Email phoneNumber")
      .lean();
    if (!arena || !(await isOwnerApproved(arena.createdBy?._id || arena.createdBy))) {
      return res.status(404).json({ message: "Arena not found" });
    }

    const ratings = await ratingsFor([arena._id]);
    withRating(arena, ratings);
    res.status(200).json(arena);
  } catch (err) {
    next(err);
  }
};

const readArenaBody = (body) => {
  const data = {
    name: body.name,
    description: body.description,
    location: body.location,
    pricePerHour: Number(body.pricePerHour),
  };
  if (body.sport) data.sport = body.sport;
  if (body.teamSize) data.teamSize = Number(body.teamSize);
  if (body.openingHour !== undefined && body.openingHour !== "") data.openingHour = Number(body.openingHour);
  if (body.closingHour !== undefined && body.closingHour !== "") data.closingHour = Number(body.closingHour);
  return data;
};

const validateHours = (data, current = {}) => {
  const open = data.openingHour ?? current.openingHour ?? 6;
  const close = data.closingHour ?? current.closingHour ?? 22;
  return open < close;
};

const toFileArray = (files) => (files ? (Array.isArray(files) ? files : [files]) : []);

const storeArena = async (req, res, next) => {
  try {
    const files = toFileArray(req.files?.images);
    if (files.length < MIN_IMAGES) {
      return res.status(400).send({ msg: `Please upload at least ${MIN_IMAGES} images.` });
    }
    const data = readArenaBody(req.body);
    if (data.sport && !SPORT_KEYS.includes(data.sport)) {
      return res.status(400).send({ msg: "Unknown sport" });
    }
    if (!validateHours(data)) {
      return res.status(400).send({ msg: "Opening hour must be before closing hour." });
    }

    const images = [];
    for (const file of files) images.push(await saveImage(file));

    const arena = await Arena.create({ ...data, createdBy: req.user._id, images });
    res.status(201).send(arena);
  } catch (error) {
    if (error.status === 400) return res.status(400).send({ msg: error.message });
    next(error);
  }
};

const updateArena = async (req, res, next) => {
  try {
    const arena = await Arena.findById(req.params.id);
    if (!arena) return res.status(404).send({ msg: "Arena not found" });
    if (String(req.user._id) !== String(arena.createdBy)) {
      return res.status(403).send({ msg: "Permission denied" });
    }

    const data = readArenaBody(req.body);
    if (data.sport && !SPORT_KEYS.includes(data.sport)) {
      return res.status(400).send({ msg: "Unknown sport" });
    }
    if (!validateHours(data, arena)) {
      return res.status(400).send({ msg: "Opening hour must be before closing hour." });
    }

    let images = [...arena.images];
    if (req.body.deletedImages) {
      const deleted = JSON.parse(req.body.deletedImages);
      images = images.filter((img) => !deleted.includes(img));
    }
    for (const file of toFileArray(req.files?.images)) images.push(await saveImage(file));

    if (images.length < MIN_IMAGES) {
      return res.status(400).send({ msg: `At least ${MIN_IMAGES} images are required.` });
    }

    const updated = await Arena.findByIdAndUpdate(
      req.params.id,
      { ...data, images },
      { new: true, runValidators: true }
    );
    res.status(200).send({ msg: "Arena updated", updatedArena: updated });
  } catch (error) {
    if (error.status === 400) return res.status(400).send({ msg: error.message });
    next(error);
  }
};

// Used by the owner delete and the admin delete. Returns true when deleted.
const removeArena = async (arenaId, res) => {
  const hasUpcoming = await Booking.exists({
    arena: arenaId,
    status: "upcoming",
    bookingDate: { $gte: new Date(`${nowInTz().format("YYYY-MM-DD")}T00:00:00.000Z`) },
  });
  if (hasUpcoming) {
    res.status(409).send({
      msg: "This arena has upcoming bookings. Cancel them before deleting the arena.",
      message: "This arena has upcoming bookings. Cancel them before deleting the arena.",
    });
    return false;
  }
  await Review.deleteMany({ arena: arenaId });
  await Arena.findByIdAndDelete(arenaId);
  return true;
};

const deleteArena = async (req, res, next) => {
  try {
    const arena = await Arena.findById(req.params.id);
    if (!arena) return res.status(404).send({ msg: "Arena not found" });
    if (String(req.user._id) !== String(arena.createdBy)) {
      return res.status(403).send({ msg: "Permission denied" });
    }
    if (await removeArena(arena._id, res)) res.status(200).send({ msg: "Arena deleted" });
  } catch (err) {
    next(err);
  }
};

const getOwnerArenas = async (req, res, next) => {
  try {
    const arenas = await Arena.find({ createdBy: req.user._id });
    if (!arenas.length) {
      return res.status(404).json({ message: "No arenas found for this owner" });
    }
    res.status(200).json({ success: true, arenas });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSports,
  getArenas,
  getSingleArena,
  storeArena,
  updateArena,
  deleteArena,
  getOwnerArenas,
  removeArena,
};
