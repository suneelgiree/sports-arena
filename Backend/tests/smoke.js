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

  console.log("Sports & arenas");
  let r = await api("GET", "/api/sports");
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

  console.log("Public stats");
  r = await api("GET", "/api/stats");
  assert.strictEqual(r.status, 200); assert.ok(r.data.arenas >= 1 && r.data.players >= 3 && r.data.bookings >= 1);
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
