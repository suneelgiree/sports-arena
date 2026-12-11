// One-time migration: Cricksal  ->  Sports Arena (multi-sport)
//
//   MONGODB_URI=mongodb://localhost:27017/Cricksy node migrate-to-arenas.js
//   add --cancel-duplicates to auto-cancel the later one of any double booked slot
//
// What it does (safe to run twice):
//   1. renames collection  cricksals -> arenas and sets sport = "cricksal" on every old arena
//   2. renames booking field  cricksalArena -> arena, zero-pads times ("9:00" -> "09:00")
//   3. renames review field  cricksal -> arena
//   4. reports double bookings / duplicate reviews that would block the new unique indexes
require("dotenv").config();
const mongoose = require("mongoose");

const pad = (t) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || "").trim());
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : t;
};

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/SportsArena");
  const db = mongoose.connection.db;
  const names = (await db.listCollections().toArray()).map((c) => c.name);
  const cancelDuplicates = process.argv.includes("--cancel-duplicates");

  // 1. arenas
  if (names.includes("cricksals") && !names.includes("arenas")) {
    await db.collection("cricksals").rename("arenas");
    console.log("✔ renamed collection cricksals -> arenas");
  }
  if ((await db.listCollections({ name: "arenas" }).toArray()).length) {
    const r = await db.collection("arenas").updateMany({ sport: { $exists: false } }, { $set: { sport: "cricksal" } });
    console.log(`✔ arenas: sport set to "cricksal" on ${r.modifiedCount} document(s)`);
    await db.collection("arenas").updateMany({ openingHour: { $exists: false } }, { $set: { openingHour: 6 } });
    await db.collection("arenas").updateMany({ closingHour: { $exists: false } }, { $set: { closingHour: 22 } });
    await db.collection("arenas").updateMany({ teamSize: { $exists: false } }, { $set: { teamSize: 6 } });
  }

  // 2. bookings
  if (names.includes("bookings")) {
    const bookings = db.collection("bookings");
    const r = await bookings.updateMany({ cricksalArena: { $exists: true } }, { $rename: { cricksalArena: "arena" } });
    console.log(`✔ bookings: field renamed on ${r.modifiedCount} document(s)`);
    let padded = 0;
    for await (const b of bookings.find({})) {
      const s = pad(b.startTime), e = pad(b.endTime);
      if (s !== b.startTime || e !== b.endTime) {
        await bookings.updateOne({ _id: b._id }, { $set: { startTime: s, endTime: e } });
        padded++;
      }
    }
    console.log(`✔ bookings: ${padded} time value(s) zero-padded`);

    // double bookings (the old string comparison bug allowed some)
    const dups = await bookings.aggregate([
      { $match: { status: { $in: ["upcoming", "completed"] } } },
      { $sort: { createdAt: 1 } },
      { $group: { _id: { a: "$arena", d: "$bookingDate", s: "$startTime" }, ids: { $push: "$_id" }, n: { $sum: 1 } } },
      { $match: { n: { $gt: 1 } } },
    ]).toArray();
    if (dups.length) {
      console.log(`⚠ ${dups.length} double booked slot(s) found (they would block the unique slot index):`);
      for (const d of dups) {
        console.log("   ", JSON.stringify(d._id), "bookings:", d.ids.map(String).join(", "));
        if (cancelDuplicates) {
          await bookings.updateMany({ _id: { $in: d.ids.slice(1) } }, { $set: { status: "cancelled" } });
          console.log("      -> cancelled the later booking(s), kept the first");
        }
      }
      if (!cancelDuplicates) console.log("   Re-run with --cancel-duplicates, or fix them by hand.");
    }
  }

  // 3. reviews
  if (names.includes("reviews")) {
    const reviews = db.collection("reviews");
    const r = await reviews.updateMany({ cricksal: { $exists: true } }, { $rename: { cricksal: "arena" } });
    console.log(`✔ reviews: field renamed on ${r.modifiedCount} document(s)`);
    const dupR = await reviews.aggregate([
      { $group: { _id: { a: "$arena", u: "$user" }, n: { $sum: 1 } } },
      { $match: { n: { $gt: 1 } } },
    ]).toArray();
    if (dupR.length) console.log(`⚠ ${dupR.length} user(s) reviewed the same arena more than once – delete the extras by hand.`);
  }

  // old indexes on renamed fields are useless now
  for (const [coll, idx] of [["bookings", "cricksalArena_1"], ["reviews", "cricksal_1"]]) {
    try { await db.collection(coll).dropIndex(idx); } catch {}
  }

  console.log("Done. Start the server – the new indexes are built on startup.");
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
