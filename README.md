# Sports Arena – Arena Booking & Opponent Finder

A full-stack web app to **discover and book sports arenas** (cricksal, futsal – and any sport you add later) and to **find an opponent** for the slot you booked.

**Stack:** React 18 + Vite + Redux Toolkit + Tailwind · Node.js + Express · MongoDB (Mongoose) · JWT · Docker Compose

## Features

| Role | What they can do |
|------|------------------|
| **Player** | Search arenas by sport / location / price, book hourly slots, cancel, review after playing, **post a booking as "looking for opponent"**, browse and challenge other teams, accept / reject challenges |
| **Owner** | Add / edit / delete arenas (sport, team size, opening hours, images), see bookings and reviews |
| **Admin** | Manage users, arenas, bookings and reviews |

### Opponent finding – how it works
1. A player books a slot, then presses **Find Opponent** in *My Bookings* (team name, skill level, players per side, fee sharing, message).
2. The post appears on **Find Opponent** (filter by sport, skill, date, location). Phone / email are **not** shown.
3. Other players send a request. The host sees all requests in **My Matches** and accepts one.
4. Only after acceptance do both sides see each other's phone and email. The other requests are rejected automatically.
5. **Who pays the court fee** is chosen when posting: split equally, host pays, or **loser pays**. The terms are shown to challengers before they send a request.
6. After the game both teams report who won. Two matching answers confirm the result and the app shows who owes what (loser pays: the losing team covers the whole fee, a draw splits it). If the answers differ, the result stays "disputed" until they agree.
   *The app only records the agreement – money is settled directly between the teams. There is deliberately no real-money betting.*
7. Cancelling the booking closes the post. Posts expire when the game starts. A player can withdraw (post re-opens).

### Challenge Feed
A public, social feed where any player can post "we want a game" – **without booking first**:
- Pick a **registered arena** (linked, with a "View & book" shortcut) **or type any other venue**.
- **Pin the play location** on a map (tap the map or use the device location). Optional.
- Filter by sport, search by venue / area / team, or press **Near me** to see pinned posts within 5–100 km, nearest first.
- Others **comment** (arena owners can reply too, e.g. "we have a free slot") or press **Accept challenge**; the poster picks one team and only then are phone/email shared.
- Limits: 5 open posts per player, 20 comments per hour. Authors (and admins) can delete posts/comments.
- Owners see the feed under *Owner Panel → Challenge Feed* (read and comment only).

### Adding another sport (e.g. basketball)
Add one line to `Backend/Constants/Sports.js`:
```js
basketball: { label: "Basketball", defaultTeamSize: 5 },
```
The owner form, filters, badges and match pages read the list from `GET /api/sports`.

## UI
The look and the reasoning behind where each section sits are documented in [DESIGN.md](DESIGN.md).

The illustration set (logo, sport icons, court art, empty states, 404) is described under *Images* in DESIGN.md.

## Run with Docker
```bash
cp .env.docker.example .env.docker      # then edit JWT_SECRET, CORS_ORIGIN, VITE_API_URL
docker compose up --build
cd Backend && ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='strong-pass' npm run create-admin   # inside the backend container
```
Frontend: http://localhost:5173 · API: http://localhost:8000 · Health: `/api/health`

## Upgrading an existing Cricksy database
```bash
MONGODB_URI=mongodb://<host>:27017/Cricksy npm run migrate -- --cancel-duplicates
```
Renames `cricksals → arenas`, `cricksalArena → arena`, `cricksal → arena`, sets `sport: "cricksal"`, zero-pads times, and reports/cancels double bookings. Safe to run twice. Keep `MONGODB_URI` pointing at your old database name.

## Tests
```bash
cd Backend
MONGODB_URI=mongodb://127.0.0.1:27017/sports_arena_test npm run test:smoke   # needs a running MongoDB
```
74 end-to-end checks: auth, sports, booking rules, double-booking race, opponent flow, privacy, loser-pays, result reporting and the challenge feed.

## Main API
`GET /api/sports` · `GET /api/arena?sport=futsal&location=&searchTerm=&priceFrom=&priceTo=` · `GET /api/available-slots?arena=&bookingDate=YYYY-MM-DD` · `POST /api/book/:arenaId` ·
`GET|POST /api/matches` · `POST /api/matches/:id/requests` · `PATCH /api/match-requests/:id/respond|withdraw` · `PATCH /api/matches/:id/close` · `GET|POST /api/feed` (`?sport=&q=&lat=&lng=&radiusKm=`) · `POST /api/feed/:id/comments` · `POST /api/feed/:id/challenges` · `PATCH /api/matches/:id/result` · `GET /api/my/matches` · `GET /api/my/match-requests`

All times are Nepal time (`APP_TIMEZONE`, default `Asia/Kathmandu`). Bookings are 1-hour slots starting on the hour; the price is always calculated by the server.
