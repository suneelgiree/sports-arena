const express = require("express");
const { checkAuthorization, isOwner, isAdmin } = require("../middleware/auth");
const router = express.Router();

const { createReview, getArenaReviews, getReviewsForOwner, getAllReviewsForAdmin } = require("../controller/review");

router.post("/api/create/arena/:id/review", checkAuthorization, createReview);
router.get("/api/arena/:id/reviews", getArenaReviews);

router.get("/api/owner/reviews", checkAuthorization, isOwner, getReviewsForOwner);
router.get("/api/admin/reviews", checkAuthorization, isAdmin, getAllReviewsForAdmin);

module.exports = router;
