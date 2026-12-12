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
    // host_pays: host bears the court fee · split_equally: 50/50 · loser_pays: the losing team bears it
    costSharing: {
      type: String,
      enum: ["host_pays", "split_equally", "loser_pays"],
      default: "split_equally",
    },
    courtFee: { type: Number, default: 0 }, // total fee of the booking, copied when the post is created
    message: { type: String, trim: true, maxlength: 300 },

    // Result reporting after the game. Outcomes are always from the HOST's point of view.
    result: {
      hostReport: { type: String, enum: ["host_won", "opponent_won", "draw", null], default: null },
      opponentReport: { type: String, enum: ["host_won", "opponent_won", "draw", null], default: null },
      outcome: { type: String, enum: ["host_won", "opponent_won", "draw", null], default: null },
      status: { type: String, enum: ["none", "pending", "confirmed", "disputed"], default: "none" },
    },

    status: { type: String, enum: ["open", "matched", "closed"], default: "open", index: true },
    acceptedRequest: { type: Schema.Types.ObjectId, ref: "MatchRequest", default: null },
  },
  { timestamps: true }
);

MatchPostSchema.index({ status: 1, bookingDate: 1, startTime: 1 });

module.exports = mongoose.model("MatchPost", MatchPostSchema);
