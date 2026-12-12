const mongoose = require("mongoose");

const { Schema } = mongoose;

// "Challenge accepted" – a player's answer to a feed post
const FeedChallengeSchema = new Schema(
  {
    post: { type: Schema.Types.ObjectId, ref: "FeedPost", required: true, index: true },
    responder: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    teamName: { type: String, required: true, trim: true, maxlength: 40 },
    playersCount: { type: Number, required: true, min: 1, max: 30 },
    message: { type: String, trim: true, maxlength: 300 },
    status: { type: String, enum: ["pending", "accepted", "rejected", "withdrawn"], default: "pending" },
  },
  { timestamps: true }
);

FeedChallengeSchema.index({ post: 1, responder: 1 }, { unique: true });

module.exports = mongoose.model("FeedChallenge", FeedChallengeSchema);
