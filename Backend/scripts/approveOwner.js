// Marks owners as verified WITHOUT checking documents – for development, demos and for moving an
// existing database whose owners you already know and trust.
//
//   node scripts/approveOwner.js owner@example.com      approve one owner
//   node scripts/approveOwner.js --all                  approve every owner that exists right now
//
// Real owners should go through the admin review (Admin panel → Owner verification).
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../model/User");

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/SportsArena");
  const arg = process.argv[2];
  if (!arg) {
    console.log("Usage: node scripts/approveOwner.js <email> | --all");
    process.exit(1);
  }
  const filter = arg === "--all" ? { role: "owner", ownerStatus: { $ne: "approved" } } : { role: "owner", Email: arg.toLowerCase() };
  const owners = await User.find(filter).select("FirstName LastName Email ownerStatus");
  if (!owners.length) console.log("No matching owner found (or already approved).");
  for (const o of owners) {
    await User.updateOne({ _id: o._id }, { ownerStatus: "approved" });
    console.log(`✔ approved ${o.FirstName} ${o.LastName} <${o.Email}> (was: ${o.ownerStatus || "unverified"})`);
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
