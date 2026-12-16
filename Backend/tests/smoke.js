// End-to-end smoke test. Needs a running MongoDB:
//   MONGODB_URI=mongodb://127.0.0.1:27017/sports_arena_test JWT_SECRET=x PORT=8123 node tests/smoke.js
// (set LEGACY_MONGO=1 when testing against MongoDB < 6 – it uses a compatible slot index)
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.PORT = process.env.PORT || "8123";
process.env.NODE_ENV = "test";

const mongoose = require("mongoose");
if (process.env.LEGACY_MONGO) mongoose.set("autoIndex", false);

const assert = require("assert");
const app = require("../server");
const Booking = require("../model/booking");
const Review = require("../model/review");
const MatchRequest = require("../model/MatchRequest");
const MatchPost = require("../model/MatchPost");
const User = require("../model/User");
const OwnerVerification = require("../model/OwnerVerification");
const bcrypt = require("bcrypt");
const FeedPost = require("../model/FeedPost");
const FeedChallenge = require("../model/FeedChallenge");
const FeedComment = require("../model/FeedComment");
const { updateBookingStatus } = require("../controller/booking");
const moment = require("moment-timezone");

const BASE = `http://127.0.0.1:${process.env.PORT}`;
let passed = 0;
const ok = (name) => { passed++; console.log("  ✔", name); };

const api = async (method, path, { token, json, form } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  if (form) body = form;
  const res = await fetch(BASE + path, { method, headers, body });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
};

const PNG = Uint8Array.from(Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));

const signup = async (first, email, role, phone) => {
  const r = await api("POST", "/api/signup", { json: { FirstName: first, LastName: "Tester", Email: email, password: "password123", phoneNumber: phone, role } });
  assert.strictEqual(r.status, 200, "signup " + JSON.stringify(r.data));
  const l = await api("POST", "/api/login", { json: { Email: email, password: "password123" } });
  assert.strictEqual(l.status, 200);
  return l.data.token;
};

const arenaForm = (name, sport, price) => {
  const f = new FormData();
  f.append("name", name); f.append("sport", sport); f.append("pricePerHour", price);
  f.append("location", "Lakeside, Pokhara"); f.append("description", "test");
  f.append("images", new Blob([PNG], { type: "image/png" }), "a.png");
  f.append("images", new Blob([PNG], { type: "image/png" }), "b.png");
  return f;
};

(async () => {
  await new Promise((r) => setTimeout(r, 1500));
  await mongoose.connection.dropDatabase();

  if (process.env.LEGACY_MONGO) {
    await Booking.collection.createIndex({ arena: 1, bookingDate: 1, startTime: 1 },
      { unique: true, partialFilterExpression: { status: { $gt: "cancelled" } } });
  } else await Booking.init();
  await Promise.all([Review.init(), MatchRequest.init(), MatchPost.init(), FeedPost.init(), FeedChallenge.init(), FeedComment.init()].map((p) => p.catch?.(() => {})));
  if (process.env.LEGACY_MONGO) await Promise.all([Review.createIndexes(), MatchRequest.createIndexes(), MatchPost.createIndexes(), FeedPost.createIndexes(), FeedChallenge.createIndexes()]);

  console.log("Auth & roles");
  const owner = await signup("Olivia", "owner@t.com", "owner", "9800000001");
  const alice = await signup("Alice", "alice@t.com", "user", "9800000002");
  const bob = await signup("Bobby", "bob@t.com", "user", "9800000003");
  const carl = await signup("Carlos", "carl@t.com", "user", "9800000004");
  ok("signup/login for owner + 3 users");

  console.log("Owner verification");
  await User.create({ FirstName: "Admin", LastName: "Root", Email: "admin@t.com", password: await bcrypt.hash("password123", 4), role: "admin", phoneNumber: "9811111111", address: "HQ" });
  const adminTok = (await api("POST", "/api/login", { json: { Email: "admin@t.com", password: "password123" } })).data.token;
  const docForm = (over = {}) => {
    const f = new FormData();
    const fields = { legalName: "Olivia Owner", businessName: "Olivia Sports", idType: "citizenship", idNumber: "12-34-567890", proofType: "pan_vat", ...over.fields };
    Object.entries(fields).forEach(([k, v]) => v !== undefined && f.append(k, v));
    const png = (n) => new Blob([PNG], { type: "image/png" }), pdf = new Blob(["%PDF-1.4 test document"], { type: "application/pdf" });
    const files = { idFront: png(), idBack: png(), proofFile: pdf, ...over.files };
    Object.entries(files).forEach(([k, v]) => v && f.append(k, v, k + (k === "proofFile" ? ".pdf" : ".png")));
    return f;
  };
  let r = await api("GET", "/api/owner/verification", { token: owner }); assert.strictEqual(r.data.ownerStatus, "unverified"); ok("new owner starts as 'unverified'");
  r = await api("POST", "/api/owner/arena", { token: owner, form: arenaForm("Too Early", "futsal", 100) });
  assert.strictEqual(r.status, 403); assert.strictEqual(r.data.code, "OWNER_NOT_VERIFIED"); ok("unverified owner cannot create an arena");
  r = await api("GET", `/api/owner/schedule?arena=${new mongoose.Types.ObjectId()}&date=2030-01-01`, { token: owner }); assert.strictEqual(r.data.code, "OWNER_NOT_VERIFIED"); ok("...nor use the slot manager");
  r = await api("POST", "/api/owner/verification", { token: alice, form: docForm() }); assert.strictEqual(r.status, 403); ok("players cannot submit owner documents");
  r = await api("POST", "/api/owner/verification", { token: owner, form: docForm({ files: { idFront: null } }) }); assert.strictEqual(r.status, 400); ok("missing document rejected");
  r = await api("POST", "/api/owner/verification", { token: owner, form: docForm({ files: { idFront: new Blob(["MZ not an image at all"], { type: "image/png" }) } }) }); assert.strictEqual(r.status, 400); ok("a disguised non-image file is rejected (real file content is checked)");
  r = await api("POST", "/api/owner/verification", { token: owner, form: docForm({ fields: { idType: "library_card" } }) }); assert.strictEqual(r.status, 400);
  r = await api("POST", "/api/owner/verification", { token: owner, form: docForm({ fields: { idNumber: "x" } }) }); assert.strictEqual(r.status, 400); ok("invalid ID type / number rejected");
  r = await api("POST", "/api/owner/verification", { token: owner, form: docForm() });
  assert.strictEqual(r.status, 201, JSON.stringify(r.data)); assert.strictEqual(r.data.ownerStatus, "pending");
  assert.strictEqual(r.data.verification.idMasked, "••••890"); assert.ok(!JSON.stringify(r.data).includes("12-34-567890")); ok("valid documents accepted -> pending; ID number is masked");
  r = await api("POST", "/api/owner/verification", { token: owner, form: docForm() }); assert.strictEqual(r.status, 409); ok("cannot re-submit while under review");
  const rec = await OwnerVerification.findOne({ legalName: "Olivia Owner" }).lean();
  assert.ok(!rec.idNumberEnc.includes("567890") && rec.idNumberEnc.split(".").length === 3); ok("ID number is encrypted in the database");
  r = await api("GET", "/private-uploads/verification/" + rec.idFront); assert.strictEqual(r.status, 404);
  r = await api("GET", "/" + rec.idFront); assert.strictEqual(r.status, 404); ok("document files are NOT reachable from the public web");
  r = await api("GET", "/api/admin/verifications"); assert.ok([401, 403].includes(r.status));
  r = await api("GET", "/api/admin/verifications", { token: owner }); assert.strictEqual(r.status, 403);
  r = await api("GET", "/api/admin/verifications", { token: alice }); assert.strictEqual(r.status, 403); ok("only admins can open the review queue");
  r = await api("GET", "/api/admin/verifications", { token: adminTok }); assert.strictEqual(r.data.verifications.length, 1); const vId = r.data.verifications[0]._id;
  assert.strictEqual(r.data.verifications[0].owner.email, "owner@t.com");
  r = await api("GET", `/api/admin/verifications/${vId}`, { token: adminTok }); assert.strictEqual(r.data.idNumber, "12-34-567890"); assert.deepStrictEqual(r.data.files.sort(), ["idBack", "idFront", "proofFile"]); ok("admin sees the full details and the decrypted ID number");
  const raw = await fetch(`${BASE}/api/admin/verifications/${vId}/file/idFront`, { headers: { Authorization: "Bearer " + adminTok } });
  assert.strictEqual(raw.status, 200); assert.strictEqual(raw.headers.get("content-type"), "image/png"); assert.strictEqual(raw.headers.get("cache-control"), "no-store");
  const rawNo = await fetch(`${BASE}/api/admin/verifications/${vId}/file/idFront`); assert.ok([401, 403].includes(rawNo.status));
  const rawOwner = await fetch(`${BASE}/api/admin/verifications/${vId}/file/idFront`, { headers: { Authorization: "Bearer " + owner } }); assert.strictEqual(rawOwner.status, 403); ok("documents are served only to admins (no-store)");
  r = await api("PATCH", `/api/admin/verifications/${vId}`, { token: adminTok, json: { action: "reject" } }); assert.strictEqual(r.status, 400); ok("rejecting needs a reason");
  r = await api("PATCH", `/api/admin/verifications/${vId}`, { token: adminTok, json: { action: "reject", reason: "The ID photo is blurry" } }); assert.strictEqual(r.status, 200);
  r = await api("GET", "/api/owner/verification", { token: owner }); assert.strictEqual(r.data.ownerStatus, "rejected"); assert.strictEqual(r.data.verification.rejectionReason, "The ID photo is blurry"); ok("rejected: the owner sees the reason");
  r = await api("POST", "/api/owner/arena", { token: owner, form: arenaForm("Still No", "futsal", 100) }); assert.strictEqual(r.status, 403);
  r = await api("POST", "/api/owner/verification", { token: owner, form: docForm() }); assert.strictEqual(r.status, 201);
  assert.strictEqual((await OwnerVerification.findById(vId)).attempts, 2); ok("after a rejection the owner can submit again (attempt 2)");
  r = await api("PATCH", `/api/admin/verifications/${vId}`, { token: adminTok, json: { action: "approve" } }); assert.strictEqual(r.status, 200);
  r = await api("PATCH", `/api/admin/verifications/${vId}`, { token: adminTok, json: { action: "approve" } }); assert.strictEqual(r.status, 409); ok("admin approves; a decision cannot be made twice");
  r = await api("GET", "/api/owner/verification", { token: owner }); assert.strictEqual(r.data.ownerStatus, "approved");

  // nobody can promote themselves
  const sneaky = await api("POST", "/api/signup", { json: { FirstName: "Sneaky", LastName: "Owner", Email: "sneaky@t.com", password: "password123", phoneNumber: "9800000077", role: "owner", ownerStatus: "approved" } });
  const sneakyUser = await User.findOne({ Email: "sneaky@t.com" });
  assert.ok(!sneakyUser || sneakyUser.ownerStatus !== "approved"); ok("signup cannot create an already-approved owner");
  r = await api("POST", "/api/become-owner", { token: owner }); assert.strictEqual(r.status, 409);
  assert.strictEqual((await User.findOne({ Email: "owner@t.com" })).ownerStatus, "approved"); ok("an approved owner is NOT reset by calling become-owner");
  r = await api("POST", "/api/become-owner", { token: adminTok }); assert.strictEqual(r.status, 409);
  assert.strictEqual((await User.findOne({ Email: "admin@t.com" })).role, "admin"); ok("an admin cannot be turned into an owner");
  r = await api("PUT", "/api/update/profile", { token: alice, json: { FirstName: "Alice", LastName: "Tester", role: "admin", ownerStatus: "approved" } });
  assert.notStrictEqual(r.status, 404, "profile route must exist"); // the request really reached the update handler
  const aliceDb = await User.findOne({ Email: "alice@t.com" }); assert.strictEqual(aliceDb.role, "user"); assert.notStrictEqual(aliceDb.ownerStatus, "approved"); ok("profile editing cannot change role or verification status");

  console.log("Sports & arenas");
  r = await api("GET", "/api/sports");
  assert.deepStrictEqual(r.data.sports.map((s) => s.key), ["cricksal", "futsal"]); ok("GET /api/sports lists cricksal + futsal");
  r = await api("POST", "/api/owner/arena", { token: owner, form: arenaForm("Pokhara Futsal Hub", "futsal", 1500) });
  assert.strictEqual(r.status, 201, JSON.stringify(r.data)); const futsal = r.data;
  assert.strictEqual(futsal.sport, "futsal"); assert.strictEqual(futsal.teamSize, 5); ok("owner creates a futsal arena (teamSize defaults to 5)");
  r = await api("POST", "/api/owner/arena", { token: owner, form: arenaForm("Lakeside Cricksal", "cricksal", 2000) });
  const crick = r.data; assert.strictEqual(r.status, 201);
  r = await api("POST", "/api/owner/arena", { token: owner, form: arenaForm("Bad", "chess", 10) });
  assert.strictEqual(r.status, 400); ok("unknown sport rejected");
  r = await api("GET", "/api/arena?sport=futsal"); assert.strictEqual(r.data.total, 1); assert.strictEqual(r.data.arenas[0].name, "Pokhara Futsal Hub");
  r = await api("GET", "/api/arena"); assert.strictEqual(r.data.total, 2); ok("filter by sport works");
  r = await api("GET", "/api/arena?searchTerm=" + encodeURIComponent("(((")); assert.strictEqual(r.status, 200); ok("regex characters in search do not crash");
  await User.updateOne({ Email: "owner@t.com" }, { ownerStatus: "pending" });
  r = await api("GET", "/api/arena"); assert.strictEqual(r.data.total, 0);
  r = await api("GET", `/api/arena/${futsal._id}`); assert.strictEqual(r.status, 404);
  r = await api("GET", `/api/available-slots?arena=${futsal._id}&bookingDate=2030-01-01`); assert.strictEqual(r.status, 404);
  await User.updateOne({ Email: "owner@t.com" }, { ownerStatus: "approved" });
  r = await api("GET", "/api/arena"); assert.strictEqual(r.data.total, 2); ok("arenas of an owner who is not (or no longer) approved are hidden from the public");
  const bad = new FormData(); bad.append("name","x"); bad.append("pricePerHour","1");
  bad.append("images", new Blob(["<?php"], { type: "text/plain" }), "x.php"); bad.append("images", new Blob(["<?php"], { type: "text/plain" }), "y.php");
  r = await api("POST", "/api/owner/arena", { token: owner, form: bad }); assert.strictEqual(r.status, 400); ok("non-image upload rejected");

  console.log("Booking bugs");
  const day = moment.tz("Asia/Kathmandu").add(2, "days").format("YYYY-MM-DD");
  const book = (token, arena, s, e, extra = {}) => api("POST", `/api/book/${arena._id}`, { token, json: { bookingDate: day, startTime: s, endTime: e, ...extra } });
  r = await book(alice, futsal, "9:00", "10:00", { totalAmount: 1 });
  assert.strictEqual(r.status, 201, JSON.stringify(r.data));
  assert.strictEqual(r.data.booking.totalAmount, 1500); ok("price comes from the server (client sent 1, charged 1500)");
  assert.strictEqual(r.data.booking.startTime, "09:00"); const aliceBooking = r.data.booking;
  r = await book(bob, futsal, "09:00", "10:00"); assert.strictEqual(r.status, 409); ok("9:00-10:00 slot can no longer be double booked");
  r = await book(bob, futsal, "9:30", "10:30"); assert.strictEqual(r.status, 400); ok("non whole-hour booking rejected");
  r = await book(bob, futsal, "04:00", "05:00"); assert.strictEqual(r.status, 400); ok("outside opening hours rejected");
  const yesterday = moment.tz("Asia/Kathmandu").subtract(1, "day").format("YYYY-MM-DD");
  r = await api("POST", `/api/book/${futsal._id}`, { token: bob, json: { bookingDate: yesterday, startTime: "10:00", endTime: "11:00" } });
  assert.strictEqual(r.status, 400); ok("past date rejected");
  r = await api("GET", `/api/available-slots?arena=${futsal._id}&bookingDate=${day}`);
  const nine = r.data.slots.find((s) => s.startTime === "09:00");
  assert.strictEqual(nine.status, "booked"); assert.strictEqual(r.data.slots.find((s) => s.startTime === "10:00").status, "available");
  ok("available-slots shows 09:00 as booked, 10:00 free");
  const results = await Promise.all([1, 2, 3, 4, 5].map(() => book(carl, futsal, "15:00", "16:00")));
  assert.strictEqual(results.filter((x) => x.status === 201).length, 1); ok("5 simultaneous requests for one slot -> exactly 1 booking");
  r = await api("PATCH", `/api/booking/cancel/${results.find((x) => x.status === 201).data.bookingId}`, { token: carl });
  assert.strictEqual(r.status, 200);
  await updateBookingStatus();
  const still = await Booking.findById(results.find((x) => x.status === 201).data.bookingId);
  assert.strictEqual(still.status, "cancelled"); ok("hourly job does NOT un-cancel a cancelled booking");
  r = await book(bob, futsal, "15:00", "16:00"); assert.strictEqual(r.status, 201); ok("a cancelled slot can be booked again");
  const bobBooking = r.data.booking;

  console.log("Opponent finding");
  r = await api("POST", "/api/matches", { token: bob, json: { bookingId: aliceBooking._id, teamName: "X" } });
  assert.strictEqual(r.status, 404); ok("cannot post someone else's booking");
  r = await api("POST", "/api/matches", { token: alice, json: { bookingId: aliceBooking._id, teamName: "Lakeside FC", skillLevel: "advanced", message: "Friendly game" } });
  assert.strictEqual(r.status, 201, JSON.stringify(r.data)); const post = r.data;
  assert.strictEqual(post.sport, "futsal"); assert.strictEqual(post.playersPerTeam, 5); ok("alice posts her futsal booking as 'looking for opponent'");
  r = await api("POST", "/api/matches", { token: alice, json: { bookingId: aliceBooking._id, teamName: "Dup" } });
  assert.strictEqual(r.status, 409); ok("same booking cannot be posted twice");
  r = await api("GET", "/api/matches?sport=futsal&skillLevel=advanced"); assert.strictEqual(r.data.posts.length, 1);
  assert.ok(!JSON.stringify(r.data).includes("9800000002") && !JSON.stringify(r.data).includes("alice@t.com")); ok("public list works and shows NO phone/email");
  r = await api("GET", "/api/matches?sport=cricksal"); assert.strictEqual(r.data.posts.length, 0); ok("sport filter on match list");
  r = await api("POST", `/api/matches/${post._id}/requests`, { token: alice, json: { teamName: "Self" } }); assert.strictEqual(r.status, 400); ok("host cannot request own match");
  r = await api("POST", `/api/matches/${post._id}/requests`, { token: owner, json: { teamName: "Own" } }); assert.strictEqual(r.status, 403); ok("owner role cannot request");
  r = await api("POST", `/api/matches/${post._id}/requests`, { token: bob, json: { teamName: "Bob Boys", playersCount: 5 } }); assert.strictEqual(r.status, 201); const reqBob = r.data;
  r = await api("POST", `/api/matches/${post._id}/requests`, { token: bob, json: { teamName: "Again" } }); assert.strictEqual(r.status, 409); ok("duplicate request blocked");
  r = await api("POST", `/api/matches/${post._id}/requests`, { token: carl, json: { teamName: "Carl United" } }); assert.strictEqual(r.status, 201); const reqCarl = r.data;
  r = await api("GET", "/api/my/matches", { token: alice });
  assert.strictEqual(r.data.posts[0].requests.length, 2);
  assert.ok(!JSON.stringify(r.data.posts[0].requests).includes("9800000003")); ok("host sees 2 requests, contacts still hidden while pending");
  r = await api("PATCH", `/api/match-requests/${reqBob._id}/respond`, { token: carl, json: { action: "accept" } }); assert.strictEqual(r.status, 404); ok("only the host can accept");
  r = await api("PATCH", `/api/match-requests/${reqBob._id}/respond`, { token: alice, json: { action: "accept" } });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.data.opponent.phoneNumber, "9800000003"); ok("host accepts Bob -> gets Bob's phone");
  r = await api("PATCH", `/api/match-requests/${reqCarl._id}/respond`, { token: alice, json: { action: "accept" } }); assert.ok([400, 409].includes(r.status)); ok("Carl was auto-rejected; cannot accept a second opponent");
  r = await api("GET", "/api/my/match-requests", { token: bob });
  assert.strictEqual(r.data.requests[0].status, "accepted"); assert.strictEqual(r.data.requests[0].post.host.phoneNumber, "9800000002"); ok("Bob sees Alice's phone after acceptance");
  r = await api("GET", "/api/my/match-requests", { token: carl }); assert.strictEqual(r.data.requests[0].status, "rejected");
  assert.ok(!JSON.stringify(r.data).includes("9800000002")); ok("Carl (rejected) gets no contact details");
  r = await api("GET", "/api/matches"); assert.strictEqual(r.data.posts.length, 0); ok("matched post disappears from the public list");
  r = await api("PATCH", `/api/match-requests/${reqBob._id}/withdraw`, { token: bob }); assert.strictEqual(r.status, 200);
  r = await api("GET", "/api/matches"); assert.strictEqual(r.data.posts.length, 1); ok("Bob withdraws -> post is open again");
  r = await api("PATCH", `/api/booking/cancel/${aliceBooking._id}`, { token: alice }); assert.strictEqual(r.status, 200);
  r = await api("GET", "/api/matches"); assert.strictEqual(r.data.posts.length, 0); ok("cancelling the booking closes the match post");
  r = await api("GET", "/api/booking", { token: bob }); assert.strictEqual(r.data.upcoming.length, 1); ok("GET /api/booking has no side effects and lists Bob's upcoming game");

  console.log("Loser pays + result reporting");
  r = await api("POST", "/api/matches", { token: bob, json: { bookingId: bobBooking._id, teamName: "Bob Boys", costSharing: "winner_takes_all" } });
  assert.strictEqual(r.status, 400); ok("unknown cost-sharing option rejected (no betting/other modes)");
  r = await api("POST", "/api/matches", { token: bob, json: { bookingId: bobBooking._id, teamName: "Bob Boys", costSharing: "loser_pays" } });
  assert.strictEqual(r.status, 201, JSON.stringify(r.data)); const lp = r.data;
  assert.strictEqual(lp.costSharing, "loser_pays"); assert.strictEqual(lp.courtFee, 1500); ok("bob posts with 'loser pays' (court fee Rs 1500 recorded)");
  r = await api("POST", `/api/matches/${lp._id}/requests`, { token: carl, json: { teamName: "Carl United" } });
  const lpReq = r.data; assert.strictEqual(r.status, 201);
  r = await api("PATCH", `/api/match-requests/${lpReq._id}/respond`, { token: bob, json: { action: "accept" } }); assert.strictEqual(r.status, 200);
  r = await api("PATCH", `/api/matches/${lp._id}/result`, { token: bob, json: { outcome: "host_won" } });
  assert.strictEqual(r.status, 400); ok("cannot report a result before the game has finished");
  r = await api("GET", "/api/my/matches", { token: bob });
  assert.strictEqual(r.data.posts[0].opponentOwes, null); ok("loser pays: amount unknown until the result is confirmed");
  const yest = moment.tz("Asia/Kathmandu").subtract(1, "day").format("YYYY-MM-DD");
  await MatchPost.updateOne({ _id: lp._id }, { bookingDate: new Date(yest + "T00:00:00.000Z"), startTime: "10:00", endTime: "11:00" });
  r = await api("PATCH", `/api/matches/${lp._id}/result`, { token: alice, json: { outcome: "draw" } });
  assert.strictEqual(r.status, 404); ok("someone outside the match cannot report");
  r = await api("PATCH", `/api/matches/${lp._id}/result`, { token: bob, json: { outcome: "nonsense" } });
  assert.strictEqual(r.status, 400);
  r = await api("PATCH", `/api/matches/${lp._id}/close`, { token: bob }); assert.strictEqual(r.status, 400);
  r = await api("PATCH", `/api/match-requests/${lpReq._id}/withdraw`, { token: carl }); assert.strictEqual(r.status, 400); ok("a finished game can no longer be closed or withdrawn");
  r = await api("PATCH", `/api/matches/${lp._id}/result`, { token: bob, json: { outcome: "host_won" } });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.data.result.status, "pending");
  r = await api("PATCH", `/api/matches/${lp._id}/result`, { token: carl, json: { outcome: "opponent_won" } });
  assert.strictEqual(r.data.result.status, "disputed"); assert.strictEqual(r.data.opponentOwes, null); ok("conflicting reports -> disputed");
  r = await api("PATCH", `/api/matches/${lp._id}/result`, { token: carl, json: { outcome: "host_won" } });
  assert.strictEqual(r.data.result.status, "confirmed"); assert.strictEqual(r.data.opponentOwes, 1500);
  ok("matching reports -> confirmed: host won, loser (Carl) owes the full Rs 1500");
  r = await api("PATCH", `/api/matches/${lp._id}/result`, { token: carl, json: { outcome: "draw" } });
  assert.strictEqual(r.status, 400); ok("a confirmed result cannot be changed afterwards");
  r = await api("GET", "/api/my/match-requests", { token: carl });
  assert.strictEqual(r.data.requests.find((x) => x.post._id === lp._id).post.opponentOwes, 1500); ok("Carl sees what he owes in My Matches");

  console.log("Challenge feed");
  const KTM = { lat: 27.7172, lng: 85.324 }, POKHARA = { lat: 28.2096, lng: 83.9856 };
  const soon = new Date(Date.now() + 3 * 86400000).toISOString();
  r = await api("POST", "/api/feed", { json: { sport: "futsal", teamName: "X", venueName: "Y" } });
  assert.ok([401, 403].includes(r.status)); ok("feed: posting requires login");
  r = await api("POST", "/api/feed", { token: alice, json: { sport: "chess", teamName: "A", venueName: "V" } }); assert.strictEqual(r.status, 400);
  r = await api("POST", "/api/feed", { token: alice, json: { sport: "futsal", teamName: "A" } }); assert.strictEqual(r.status, 400); ok("feed: sport and venue are required");
  r = await api("POST", "/api/feed", { token: alice, json: { sport: "cricksal", teamName: "A", arenaId: futsal._id } }); assert.strictEqual(r.status, 400); ok("feed: arena sport must match the post's sport");
  r = await api("POST", "/api/feed", { token: alice, json: { sport: "futsal", teamName: "A", venueName: "V", playAt: new Date(Date.now() - 3600000).toISOString() } }); assert.strictEqual(r.status, 400);
  r = await api("POST", "/api/feed", { token: alice, json: { sport: "futsal", teamName: "A", venueName: "V", lat: 999, lng: 0 } }); assert.strictEqual(r.status, 400); ok("feed: past time and invalid map pin rejected");

  r = await api("POST", "/api/feed", { token: alice, json: { sport: "futsal", teamName: "Thamel Tigers", skillLevel: "advanced", venueName: "Dhumbarahi Futsal (not on this app)", venueAddress: "Dhumbarahi, Kathmandu", lat: KTM.lat, lng: KTM.lng, playAt: soon, text: "Looking for a serious 5v5 this week" } });
  assert.strictEqual(r.status, 201, JSON.stringify(r.data)); const fp = r.data;
  assert.strictEqual(fp.author.name, "Alice T."); assert.strictEqual(fp.location.lat, KTM.lat); ok("feed: post at an UNREGISTERED venue with a map pin");
  r = await api("POST", "/api/feed", { token: bob, json: { sport: "futsal", teamName: "Bob Boys", arenaId: futsal._id, text: "Anyone free at Pokhara Futsal Hub?" } });
  assert.strictEqual(r.status, 201); const fp2 = r.data; assert.strictEqual(fp2.venue.name, "Pokhara Futsal Hub"); assert.ok(fp2.venue.arena); ok("feed: post at a REGISTERED arena (linked)");

  r = await api("GET", "/api/feed");
  assert.strictEqual(r.data.posts.length, 2); assert.strictEqual(r.data.posts[0]._id, fp2._id);
  assert.ok(!JSON.stringify(r.data).includes("alice@t.com") && !JSON.stringify(r.data).includes("9800000002")); ok("feed: public list, newest first, no contact details");
  r = await api("GET", "/api/feed?q=dhumbarahi"); assert.strictEqual(r.data.posts.length, 1); ok("feed: text search");
  r = await api("GET", "/api/feed?sport=cricksal"); assert.strictEqual(r.data.posts.length, 0); ok("feed: sport filter");
  r = await api("GET", `/api/feed?lat=${KTM.lat + 0.01}&lng=${KTM.lng}&radiusKm=10`);
  assert.strictEqual(r.data.posts.length, 1); assert.ok(r.data.posts[0].distanceKm < 2); ok("feed: 'near me' finds the pinned post with its distance");
  r = await api("GET", `/api/feed?lat=${POKHARA.lat}&lng=${POKHARA.lng}&radiusKm=10`); assert.strictEqual(r.data.posts.length, 0);
  r = await api("GET", `/api/feed?lat=${POKHARA.lat}&lng=${POKHARA.lng}&radiusKm=200`); assert.strictEqual(r.data.posts.length, 1); ok("feed: radius filter works (Kathmandu post is ~140 km from Pokhara)");

  r = await api("POST", `/api/feed/${fp._id}/comments`, { token: carl, json: { text: "We are free Friday evening!" } }); assert.strictEqual(r.status, 201);
  const cm = r.data; assert.strictEqual(cm.author.name, "Carlos T.");
  r = await api("POST", `/api/feed/${fp._id}/comments`, { token: owner, json: { text: "Our arena has a free slot" } }); assert.strictEqual(r.status, 201); assert.strictEqual(r.data.author.isOwner, true);
  r = await api("POST", `/api/feed/${fp._id}/comments`, { token: carl, json: { text: "   " } }); assert.strictEqual(r.status, 400);
  r = await api("POST", `/api/feed/${fp._id}/comments`, { token: carl, json: { text: "x".repeat(301) } }); assert.strictEqual(r.status, 400);
  r = await api("GET", `/api/feed/${fp._id}/comments`); assert.strictEqual(r.data.comments.length, 2);
  r = await api("GET", `/api/feed/${fp._id}`); assert.strictEqual(r.data.commentCount, 2); ok("feed: comments (players + arena owners), validation, counts");
  r = await api("DELETE", `/api/feed/comments/${cm._id}`, { token: bob }); assert.strictEqual(r.status, 403); ok("feed: strangers cannot delete a comment");
  r = await api("DELETE", `/api/feed/comments/${cm._id}`, { token: alice }); assert.strictEqual(r.status, 200); ok("feed: post author can remove a comment");

  r = await api("POST", `/api/feed/${fp._id}/challenges`, { token: alice, json: { teamName: "Me" } }); assert.strictEqual(r.status, 400); ok("feed: cannot accept your own challenge");
  r = await api("POST", `/api/feed/${fp._id}/challenges`, { token: owner, json: { teamName: "Own" } }); assert.strictEqual(r.status, 403);
  r = await api("POST", `/api/feed/${fp._id}/challenges`, { token: bob, json: { teamName: "Bob Boys", playersCount: 5, message: "Challenge accepted" } }); assert.strictEqual(r.status, 201); const chBob = r.data;
  r = await api("POST", `/api/feed/${fp._id}/challenges`, { token: bob, json: { teamName: "Again" } }); assert.strictEqual(r.status, 409);
  r = await api("POST", `/api/feed/${fp._id}/challenges`, { token: carl, json: { teamName: "Carl United" } }); assert.strictEqual(r.status, 201); const chCarl = r.data;
  r = await api("GET", "/api/my/feed", { token: alice }); assert.strictEqual(r.data.posts[0].challenges.length, 2);
  assert.ok(!JSON.stringify(r.data).includes("9800000003")); ok("feed: 'Accept challenge' sent by 2 teams, contacts hidden while pending");
  r = await api("PATCH", `/api/feed/challenges/${chBob._id}/respond`, { token: carl, json: { action: "accept" } }); assert.strictEqual(r.status, 404); ok("feed: only the post author can accept");
  r = await api("PATCH", `/api/feed/challenges/${chBob._id}/respond`, { token: alice, json: { action: "accept" } });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.data.opponent.phoneNumber, "9800000003"); ok("feed: author accepts Bob and receives his phone");
  r = await api("PATCH", `/api/feed/challenges/${chCarl._id}/respond`, { token: alice, json: { action: "accept" } }); assert.ok([400, 409].includes(r.status)); ok("feed: Carl was auto-rejected, second accept impossible");
  r = await api("GET", "/api/my/feed-challenges", { token: bob });
  const mine = r.data.challenges.find((x) => x._id === chBob._id); assert.strictEqual(mine.status, "accepted"); assert.strictEqual(mine.post.author.phoneNumber, "9800000002");
  r = await api("GET", "/api/my/feed-challenges", { token: carl }); assert.ok(!JSON.stringify(r.data).includes("9800000002")); ok("feed: Bob sees Alice's phone, rejected Carl does not");
  r = await api("GET", "/api/feed"); assert.ok(!r.data.posts.find((x) => x._id === fp._id)); ok("feed: matched post leaves the public feed");
  r = await api("PATCH", `/api/feed/challenges/${chBob._id}/withdraw`, { token: bob }); assert.strictEqual(r.status, 200);
  r = await api("GET", "/api/feed"); assert.ok(r.data.posts.find((x) => x._id === fp._id)); ok("feed: withdrawing re-opens the post");

  for (let i = 0; i < 4; i++) await api("POST", "/api/feed", { token: alice, json: { sport: "futsal", teamName: "T" + i, venueName: "Somewhere " + i } });
  r = await api("POST", "/api/feed", { token: alice, json: { sport: "futsal", teamName: "T9", venueName: "Too many" } }); assert.strictEqual(r.status, 429); ok("feed: limit of 5 open posts per player");
  r = await api("PATCH", `/api/feed/${fp._id}/close`, { token: bob }); assert.strictEqual(r.status, 404);
  r = await api("DELETE", `/api/feed/${fp._id}`, { token: bob }); assert.strictEqual(r.status, 403); ok("feed: only the author can close/delete");
  r = await api("DELETE", `/api/feed/${fp._id}`, { token: alice }); assert.strictEqual(r.status, 200);
  assert.strictEqual(await FeedComment.countDocuments({ post: fp._id }), 0); assert.strictEqual(await FeedChallenge.countDocuments({ post: fp._id }), 0);
  r = await api("POST", `/api/feed/${fp._id}/comments`, { token: bob, json: { text: "hi" } }); assert.strictEqual(r.status, 404); ok("feed: deleting a post also removes its comments and challenges");

  console.log("Owner slot manager (phone bookings, own use, blocks)");
  const hold = (token, body) => api("POST", "/api/owner/holds", { token, json: { arenaId: futsal._id, date: day, ...body } });
  const sched = (token = owner) => api("GET", `/api/owner/schedule?arena=${futsal._id}&date=${day}`, { token });
  const slotOf = (r, t) => r.data.slots.find((x) => x.startTime === t);

  r = await sched(); assert.strictEqual(r.status, 200); assert.strictEqual(r.data.slots.length, 16);
  assert.strictEqual(slotOf(r, "10:00").state, "free");
  assert.strictEqual(slotOf(r, "15:00").state, "app"); assert.strictEqual(slotOf(r, "15:00").booking.playerName, "Bobby Tester"); assert.strictEqual(slotOf(r, "15:00").booking.playerPhone, "9800000003");
  ok("schedule: free hours, and for a player booking the owner sees WHO to call");

  r = await hold(owner, { type: "phone", startTime: "10:00", endTime: "12:00", customerName: "Ram (phone call)", customerPhone: "9841000000" });
  assert.strictEqual(r.status, 201, JSON.stringify(r.data)); assert.strictEqual(r.data.created, 2);
  r = await sched(); assert.strictEqual(slotOf(r, "10:00").state, "phone"); assert.strictEqual(slotOf(r, "11:00").booking.customerName, "Ram (phone call)"); assert.strictEqual(slotOf(r, "11:00").booking.amount, 1500);
  ok("phone booking: two hours reserved, priced from the arena rate");
  r = await book(alice, futsal, "10:00", "11:00"); assert.strictEqual(r.status, 409);
  r = await api("GET", `/api/available-slots?arena=${futsal._id}&bookingDate=${day}`);
  assert.strictEqual(r.data.slots.find((x) => x.startTime === "10:00").status, "booked");
  assert.ok(!JSON.stringify(r.data).includes("Ram")); ok("players can no longer book it, and never see the customer's details");
  r = await hold(owner, { type: "phone", startTime: "11:00", endTime: "12:00", customerName: "Sita" }); assert.strictEqual(r.status, 409); assert.strictEqual(r.data.skipped[0].reason, "already_held"); ok("two phone bookings cannot take the same hour");

  r = await hold(owner, { type: "block", startTime: "14:00", endTime: "16:00", note: "Floor repair" });
  assert.strictEqual(r.status, 201); assert.strictEqual(r.data.created, 1); assert.strictEqual(r.data.skipped.length, 1);
  assert.strictEqual(r.data.skipped[0].reason, "player_booking"); assert.strictEqual(r.data.skipped[0].booking.playerName, "Bobby Tester"); assert.strictEqual(r.data.skipped[0].booking.playerPhone, "9800000003");
  assert.strictEqual((await Booking.findById(bobBooking._id)).status, "upcoming"); ok("blocking over a player booking: free hours blocked, the clash is REPORTED (with the player's phone), nothing is cancelled silently");
  r = await hold(owner, { type: "block", startTime: "15:00", endTime: "16:00", note: "Floor repair", cancelConflicts: true });
  assert.strictEqual(r.status, 201); assert.strictEqual(r.data.cancelled.length, 1);
  const cb = await Booking.findById(bobBooking._id); assert.strictEqual(cb.status, "cancelled"); assert.strictEqual(cb.cancelledBy, "owner"); assert.strictEqual(cb.cancelReason, "Floor repair");
  r = await api("GET", "/api/booking", { token: bob }); assert.strictEqual(r.data.cancelled[0].cancelReason, "Floor repair"); assert.strictEqual(r.data.cancelled[0].cancelledBy, "owner");
  ok("only after the owner confirms, the player's booking is cancelled WITH a reason the player can see");
  r = await api("GET", `/api/available-slots?arena=${futsal._id}&bookingDate=${day}`);
  assert.strictEqual(r.data.slots.find((x) => x.startTime === "14:00").reason, "blocked"); assert.strictEqual(r.data.slots.find((x) => x.startTime === "10:00").reason, "booked"); ok("blocked hours show as unavailable to players");

  r = await hold(owner, { type: "own", startTime: "18:00", endTime: "19:00" });
  assert.strictEqual(r.status, 201); r = await sched(); assert.strictEqual(slotOf(r, "18:00").state, "own"); assert.strictEqual(slotOf(r, "18:00").booking.amount, 0); assert.strictEqual(slotOf(r, "18:00").booking.customerName, "Owner (own use)");
  const ownId = slotOf(r, "18:00").booking._id; ok("own use: reserved for the owner, no revenue");
  r = await hold(owner, { type: "phone", startTime: "20:00", endTime: "21:00", customerName: "Weekly team", repeatWeeks: 3 });
  assert.strictEqual(r.data.created, 3); const gid = r.data.holdGroup; assert.strictEqual(await Booking.countDocuments({ holdGroup: gid }), 3); ok("weekly repeat: three weeks reserved in one go");
  const series = await Booking.findOne({ holdGroup: gid });
  r = await api("DELETE", `/api/owner/holds/${series._id}?scope=series`, { token: owner }); assert.strictEqual(r.data.released, 3); ok("release a whole series with one click");
  r = await api("DELETE", `/api/owner/holds/${ownId}`, { token: owner }); assert.strictEqual(r.data.released, 1);
  r = await book(alice, futsal, "18:00", "19:00"); assert.strictEqual(r.status, 201); const aliceHeld = r.data.booking; ok("a released hour can be booked by a player again");

  r = await api("PATCH", `/api/owner/bookings/${aliceHeld._id}/cancel`, { token: owner, json: {} }); assert.strictEqual(r.status, 400);
  r = await api("PATCH", `/api/owner/bookings/${aliceHeld._id}/cancel`, { token: owner, json: { reason: "Power cut, sorry" } });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.data.playerPhone, "9800000002");
  r = await api("GET", "/api/booking", { token: alice }); assert.ok(r.data.cancelled.some((x) => x.cancelReason === "Power cut, sorry")); ok("owner cancels a player's booking: a reason is required, the player sees it");
  r = await api("DELETE", `/api/owner/holds/${aliceHeld._id}`, { token: owner }); assert.strictEqual(r.status, 404); ok("the 'release hold' tool cannot cancel a player's booking by accident");

  r = await hold(owner, { type: "phone", startTime: "10:30", endTime: "11:30", customerName: "X" }); assert.strictEqual(r.status, 400);
  r = await hold(owner, { type: "phone", startTime: "04:00", endTime: "05:00", customerName: "X" }); assert.strictEqual(r.status, 400);
  r = await hold(owner, { type: "phone", startTime: "10:00", endTime: "11:00" }); assert.strictEqual(r.status, 400);
  r = await hold(owner, { type: "gift", startTime: "10:00", endTime: "11:00" }); assert.strictEqual(r.status, 400);
  r = await api("POST", "/api/owner/holds", { token: owner, json: { arenaId: futsal._id, date: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10), type: "block", startTime: "10:00", endTime: "11:00" } }); assert.strictEqual(r.status, 409); ok("bad input is rejected: half hours, outside opening hours, missing name, unknown type, past dates");
  r = await hold(alice, { type: "block", startTime: "16:00", endTime: "17:00" }); assert.strictEqual(r.status, 403); ok("players cannot use the owner tools");

  // a second owner: unverified first, then approved but not the owner of this arena
  const owner2 = await signup("Other", "owner2@t.com", "owner", "9800000009");
  r = await api("GET", `/api/owner/schedule?arena=${futsal._id}&date=${day}`, { token: owner2 }); assert.strictEqual(r.data.code, "OWNER_NOT_VERIFIED");
  await User.updateOne({ Email: "owner2@t.com" }, { ownerStatus: "approved" });
  r = await api("GET", `/api/owner/schedule?arena=${futsal._id}&date=${day}`, { token: owner2 }); assert.strictEqual(r.status, 404);
  r = await api("POST", "/api/owner/holds", { token: owner2, json: { arenaId: futsal._id, date: day, type: "block", startTime: "16:00", endTime: "17:00" } }); assert.strictEqual(r.status, 404);
  const anyHold = await Booking.findOne({ arena: futsal._id, source: "phone", status: "upcoming" });
  r = await api("DELETE", `/api/owner/holds/${anyHold._id}`, { token: owner2 }); assert.strictEqual(r.status, 404); ok("an owner can only manage their OWN arenas (and only once verified)");

  console.log("Public stats");
  r = await api("GET", "/api/stats");
  assert.strictEqual(r.status, 200); assert.ok(r.data.arenas >= 1 && r.data.players >= 3);
  assert.strictEqual(r.data.bookings, await Booking.countDocuments({ status: { $ne: "cancelled" }, source: { $in: ["app", null] } })); // holds are not "games booked"
  assert.deepStrictEqual(Object.keys(r.data).sort(), ["arenas", "bookings", "openChallenges", "players"]); ok("stats: real aggregate counts only (no personal data)");

  console.log("Misc");
  r = await api("POST", `/api/create/arena/${futsal._id}/review`, { token: bob, json: { rating: 5, comment: "great" } });
  assert.strictEqual(r.status, 403); ok("cannot review before the booked time has finished");
  r = await api("DELETE", `/api/owner/arena/${futsal._id}`, { token: owner }); assert.strictEqual(r.status, 409); ok("arena with upcoming bookings cannot be deleted");
  r = await api("DELETE", `/api/owner/arena/${crick._id}`, { token: owner }); assert.strictEqual(r.status, 200); ok("arena without bookings can be deleted");
  r = await api("GET", "/api/owner/bookings", { token: owner }); assert.strictEqual(r.status, 200); assert.ok(r.data.bookings[0].arena.sport); ok("owner bookings list works");

  console.log(`\nALL ${passed} CHECKS PASSED`);
  process.exit(0);
})().catch((e) => { console.error("\nFAILED:", e.message, "\n", e.stack.split("\n").slice(1, 4).join("\n")); process.exit(1); });
