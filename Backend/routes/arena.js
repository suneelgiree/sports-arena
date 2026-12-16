const express = require("express");
const {
  getSports,
  getArenas,
  getSingleArena,
  storeArena,
  updateArena,
  deleteArena,
  getOwnerArenas,
} = require("../controller/arena");
const { checkAuthorization, isOwner, isAdmin, requireVerifiedOwner } = require("../middleware/auth");
const { getAllArenasForAdmin, deleteArenaByAdmin } = require("../controller/adminManage");

const router = express.Router();

router.get("/api/sports", getSports); // list of supported sports

// Public
router.get("/api/arena", getArenas); // ?sport=futsal&location=&searchTerm=&priceFrom=&priceTo=
router.get("/api/arena/:id", getSingleArena);

// Owner
router.get("/api/arenas/owner", checkAuthorization, isOwner, getOwnerArenas);
router.post("/api/owner/arena", checkAuthorization, isOwner, requireVerifiedOwner, storeArena);
router.put("/api/owner/arena/:id", checkAuthorization, isOwner, requireVerifiedOwner, updateArena);
router.delete("/api/owner/arena/:id", checkAuthorization, isOwner, deleteArena);

// Admin
router.get("/api/arenas", checkAuthorization, isAdmin, getAllArenasForAdmin);
router.delete("/api/arenas/:arenaId", checkAuthorization, isAdmin, deleteArenaByAdmin);

module.exports = router;
