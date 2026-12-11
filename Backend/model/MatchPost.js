const mongoose = require("mongoose");

const { Schema } = mongoose;

// A user who has booked a slot can publish it as "looking for an opponent".
const MatchPostSchema = new Schema(
  {
    booking: { type: Schema.Types.ObjectId, ref: "Booking", required: true, unique: true },
    arena: { type: Schema.Types.ObjectId, ref: "Arena", required: true },
    sport: { type: String, required: true, index: true },
    host: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },

    // copied from the booking so the list can be filtered / sorted quickly
    bookingDate: { type: Date, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },

    teamName: { type: String, required: true, trim: true, maxlength: 40 },
    skillLevel: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      default: "intermediate",
    },
    playersPerTeam: { type: Number, required: true, min: 1, max: 30 },
    costSharing: { type: String, enum: ["host_pays", "split_equally"], default: "split_equally" },
    message: { type: String, trim: true, maxlength: 300 },

    status: { type: String, enum: ["open", "matched", "closed"], default: "open", index: true },
    acceptedRequest: { type: Schema.Types.ObjectId, ref: "MatchRequest", default: null },
  },
  { timestamps: true }
);

MatchPostSchema.index({ status: 1, bookingDate: 1, startTime: 1 });

module.exports = mongoose.model("MatchPost", MatchPostSchema);
