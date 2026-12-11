const MatchPost = require("../model/MatchPost");
const MatchRequest = require("../model/MatchRequest");
const { slotMoment, nowInTz, dateOnlyString } = require("../utils/time");

// Called when a booking is cancelled/deleted: its "find opponent" post is closed
// and every pending/accepted request on it is rejected.
const closePostForBooking = async (bookingId) => {
  const post = await MatchPost.findOne({ booking: bookingId });
  if (!post || post.status === "closed") return;
  post.status = "closed";
  post.acceptedRequest = null;
  await post.save();
  await MatchRequest.updateMany(
    { post: post._id, status: { $in: ["pending", "accepted"] } },
    { status: "rejected" }
  );
};

// Open posts whose game has already started can no longer be joined.
const expireStartedPosts = async () => {
  const now = nowInTz();
  const candidates = await MatchPost.find({
    status: "open",
    bookingDate: { $lte: new Date(`${now.clone().add(1, "day").format("YYYY-MM-DD")}T00:00:00.000Z`) },
  });
  for (const post of candidates) {
    if (slotMoment(post.bookingDate, post.startTime).isSameOrBefore(now)) {
      post.status = "closed";
      await post.save();
      await MatchRequest.updateMany({ post: post._id, status: "pending" }, { status: "rejected" });
    }
  }
};

module.exports = { closePostForBooking, expireStartedPosts, dateOnlyString };
