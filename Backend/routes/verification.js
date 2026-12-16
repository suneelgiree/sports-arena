const express = require("express");
const { checkAuthorization, isOwner, isAdmin } = require("../middleware/auth");
const c = require("../controller/verification");

const router = express.Router();

// Owner: see status, submit / re-submit documents
router.get("/api/owner/verification", checkAuthorization, isOwner, c.getMyVerification);
router.post("/api/owner/verification", checkAuthorization, isOwner, c.submitVerification);

// Admin: review queue, documents, decision
router.get("/api/admin/verifications", checkAuthorization, isAdmin, c.listVerifications);
router.get("/api/admin/verifications/:id", checkAuthorization, isAdmin, c.getVerification);
router.get("/api/admin/verifications/:id/file/:kind", checkAuthorization, isAdmin, c.getVerificationFile);
router.patch("/api/admin/verifications/:id", checkAuthorization, isAdmin, c.decideVerification);

module.exports = router;
