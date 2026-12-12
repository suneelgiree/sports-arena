const mongoose = require("mongoose");

const FeedCommentSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: "FeedPost", required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 300 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("FeedComment", FeedCommentSchema);
