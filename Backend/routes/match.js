const express = require("express");
const { checkAuthorization, isUser } = require("../middleware/auth");
const {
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
} = require("../controller/match");

const router = express.Router();

// Public: browse open "looking for opponent" posts
router.get("/api/matches", listPosts);
router.get("/api/matches/:id", getPost);

// Host
router.post("/api/matches", checkAuthorization, isUser, createPost);
router.get("/api/my/matches", checkAuthorization, isUser, getMyPosts);
router.patch("/api/matches/:id/close", checkAuthorization, isUser, closePost);
router.patch("/api/matches/:id/result", checkAuthorization, isUser, reportResult);
router.patch("/api/match-requests/:requestId/respond", checkAuthorization, isUser, respondToRequest);

// Opponent
router.post("/api/matches/:id/requests", checkAuthorization, isUser, sendRequest);
router.get("/api/my/match-requests", checkAuthorization, isUser, getMyRequests);
router.patch("/api/match-requests/:requestId/withdraw", checkAuthorization, isUser, withdrawRequest);

module.exports = router;
