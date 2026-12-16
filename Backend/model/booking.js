const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  arena: { type: mongoose.Schema.Types.ObjectId, ref: "Arena", required: true },
  bookingDate: { type: Date, required: true }, // stored as UTC midnight of the booked day
  startTime: { type: String, required: true }, // always zero padded "HH:mm"
  endTime: { type: String, required: true }, // always zero padded "HH:mm"
  status: {
    type: String,
    enum: ["completed", "upcoming", "cancelled"],
    default: "upcoming",
  },
  totalAmount: { type: Number, required: true },

  // Where the booking came from. "app" = a player booked online. The other three are made by the
  // arena owner for calls / walk-ins / own use / closures, so the slot cannot be sold twice.
  source: { type: String, enum: ["app", "phone", "own", "block"], default: "app", index: true },
  customerName: { type: String, trim: true, maxlength: 60 }, // phone / walk-in customer
  customerPhone: { type: String, trim: true, maxlength: 20 },
  note: { type: String, trim: true, maxlength: 200 }, // e.g. "tournament", "floor repair"
  holdGroup: { type: String, index: true }, // same id for every hour / week created together

  cancelledBy: { type: String, enum: ["user", "owner", "admin", null], default: null },
  cancelReason: { type: String, trim: true, maxlength: 200 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// The database itself refuses a second active booking for the same slot,
// so two simultaneous requests can never double book.
bookingSchema.index(
  { arena: 1, bookingDate: 1, startTime: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["upcoming", "completed"] } },
  }
);
bookingSchema.index({ user: 1, bookingDate: 1 });

module.exports = mongoose.model("Booking", bookingSchema);
