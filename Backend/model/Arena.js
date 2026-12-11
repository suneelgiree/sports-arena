const mongoose = require("mongoose");
const { SPORT_KEYS, SPORTS } = require("../Constants/Sports");

const { Schema } = mongoose;

const ArenaSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },

    sport: {
      type: String,
      enum: SPORT_KEYS,
      required: true,
      default: "cricksal",
      index: true,
    },

    // Players per side this arena is made for (e.g. 5 for futsal)
    teamSize: {
      type: Number,
      min: 1,
      max: 30,
      default: function () {
        return SPORTS[this.sport]?.defaultTeamSize || 5;
      },
    },

    pricePerHour: { type: Number, required: true, min: 0 },
    description: { type: String },
    location: { type: String, trim: true },

    // Opening hours (24h clock). Slots are generated hourly in between.
    openingHour: { type: Number, min: 0, max: 23, default: 6 },
    closingHour: { type: Number, min: 1, max: 24, default: 22 },

    images: {
      type: [String],
      required: true,
      validate: {
        validator: (value) => value.length >= 2,
        message: "At least 2 images are required.",
      },
    },
    createdBy: { ref: "User", type: Schema.ObjectId, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Arena", ArenaSchema);
