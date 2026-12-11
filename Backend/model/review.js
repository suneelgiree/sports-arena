const mongoose = require("mongoose");

const ReviewSchema = new mongoose.Schema({
  arena: { type: mongoose.Schema.Types.ObjectId, ref: "Arena", required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },
});

// One review per user per arena
ReviewSchema.index({ arena: 1, user: 1 }, { unique: true });

module.exports = mongoose.model("Review", ReviewSchema);
