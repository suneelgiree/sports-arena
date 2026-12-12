const express = require("express");
const { checkAuthorization, isUser } = require("../middleware/auth");
const c = require("../controller/feed");

const router = express.Router();

// Public
router.get("/api/feed", c.listFeed);
router.get("/api/feed/:id", c.getFeedPost);
router.get("/api/feed/:id/comments", c.listComments);

// Posts (players)
router.post("/api/feed", checkAuthorization, isUser, c.createFeedPost);
router.patch("/api/feed/:id/close", checkAuthorization, isUser, c.closeFeedPost);
router.delete("/api/feed/:id", checkAuthorization, c.deleteFeedPost); // author or admin

// Comments (any signed-in user, so arena owners can answer too)
router.post("/api/feed/:id/comments", checkAuthorization, c.addComment);
router.delete("/api/feed/comments/:commentId", checkAuthorization, c.deleteComment);

// "Accept challenge"
router.post("/api/feed/:id/challenges", checkAuthorization, isUser, c.sendChallenge);
router.patch("/api/feed/challenges/:cid/respond", checkAuthorization, isUser, c.respondToChallenge);
router.patch("/api/feed/challenges/:cid/withdraw", checkAuthorization, isUser, c.withdrawChallenge);
router.get("/api/my/feed", checkAuthorization, isUser, c.getMyFeed);
router.get("/api/my/feed-challenges", checkAuthorization, isUser, c.getMyChallenges);

module.exports = router;
