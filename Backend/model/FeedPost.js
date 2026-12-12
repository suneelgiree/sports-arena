const mongoose = require("mongoose");
const { SPORT_KEYS } = require("../Constants/Sports");

const { Schema } = mongoose;

// A public "we want a game" post. Not tied to a booking, and the venue can be
// a registered arena OR any place the player types in (with an optional map pin).
const FeedPostSchema = new Schema(
  {
    author: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sport: { type: String, enum: SPORT_KEYS, required: true, index: true },
    teamName: { type: String, required: true, trim: true, maxlength: 40 },
    skillLevel: { type: String, enum: ["beginner", "intermediate", "advanced"], default: "intermediate" },
    playersPerTeam: { type: Number, min: 1, max: 30, default: 5 },
    text: { type: String, trim: true, maxlength: 500 },
    playAt: { type: Date, default: null }, // optional wished date & time

    venue: {
      arena: { type: Schema.Types.ObjectId, ref: "Arena", default: null },
      name: { type: String, required: true, trim: true, maxlength: 80 },
      address: { type: String, trim: true, maxlength: 160 },
    },

    // optional map pin (GeoJSON, [lng, lat])
    geo: {
      type: { type: String, enum: ["Point"], default: undefined },
      coordinates: { type: [Number], default: undefined },
    },

    status: { type: String, enum: ["open", "matched", "closed"], default: "open", index: true },
    acceptedChallenge: { type: Schema.Types.ObjectId, ref: "FeedChallenge", default: null },
  },
  { timestamps: true }
);

FeedPostSchema.index({ geo: "2dsphere" });
FeedPostSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("FeedPost", FeedPostSchema);
