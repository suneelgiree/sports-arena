const express = require("express");
const { checkAuthorization, isOwner, requireVerifiedOwner } = require("../middleware/auth");
const c = require("../controller/ownerSchedule");

const router = express.Router();
const owner = [checkAuthorization, isOwner, requireVerifiedOwner];

router.get("/api/owner/schedule", ...owner, c.getSchedule);
router.post("/api/owner/holds", ...owner, c.createHold);
router.delete("/api/owner/holds/:id", ...owner, c.releaseHold);
router.patch("/api/owner/bookings/:id/cancel", ...owner, c.cancelPlayerBooking);

module.exports = router;
