const mongoose = require("mongoose");

const { Schema } = mongoose;

// Another user's request to play against the host of a MatchPost.
const MatchRequestSchema = new Schema(
  {
    post: { type: Schema.Types.ObjectId, ref: "MatchPost", required: true, index: true },
    requester: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    teamName: { type: String, required: true, trim: true, maxlength: 40 },
    playersCount: { type: Number, required: true, min: 1, max: 30 },
    message: { type: String, trim: true, maxlength: 300 },
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "withdrawn"],
      default: "pending",
    },
  },
  { timestamps: true }
);

// A user can send only one request per post
MatchRequestSchema.index({ post: 1, requester: 1 }, { unique: true });

module.exports = mongoose.model("MatchRequest", MatchRequestSchema);
