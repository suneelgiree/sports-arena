require("dotenv").config();

const express = require("express");
const cors = require("cors");
const fileUpload = require("express-fileupload");

const handleServerError = require("./middleware/handleServerError.js");
require("./config/database.js");

const authRoutes = require("./routes/auth.js");
const bookingRoutes = require("./routes/booking.js");
const arenaRoutes = require("./routes/arena.js");
const adminRoutes = require("./routes/AdminPanel.js");
const profilesRoutes = require("./routes/profiles.js");
const reviewRoutes = require("./routes/review.js");
const matchRoutes = require("./routes/match.js");
const feedRoutes = require("./routes/feed.js");
const statsRoutes = require("./routes/stats.js");
const verificationRoutes = require("./routes/verification.js");
const ownerScheduleRoutes = require("./routes/ownerSchedule.js");
const healthRoutes = require("./routes/health");
const { startBookingStatusUpdater } = require("./controller/booking.js");

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not set. Copy .env.docker.example to .env.docker and fill it in.");
  process.exit(1);
}

const app = express();

// Comma separated list in CORS_ORIGIN, e.g. "http://localhost:5173,https://myapp.com"
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(express.json({ limit: "100kb" }));
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(
  fileUpload({
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5000000 }, // 5MB default
    abortOnLimit: true,
    responseOnLimit: "File size limit exceeded",
  })
);
app.use(express.static("uploads")); // uploaded images are served from the root, e.g. /abc.jpg

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || "development",
  });
});

app.use(authRoutes);
app.use(arenaRoutes);
app.use(bookingRoutes);
app.use(adminRoutes);
app.use(profilesRoutes);
app.use(reviewRoutes);
app.use(matchRoutes);
app.use(feedRoutes);
app.use(statsRoutes);
app.use(verificationRoutes);
app.use(ownerScheduleRoutes);
app.use("/api", healthRoutes);

app.use((req, res) => {
  res.status(404).send({ msg: "Resource not found" });
});
app.use(handleServerError);

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`Server started on port ${PORT} in ${process.env.NODE_ENV || "development"} mode`);
  startBookingStatusUpdater();
});

module.exports = app;
