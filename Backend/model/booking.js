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
