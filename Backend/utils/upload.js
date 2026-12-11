const path = require("path");
const crypto = require("crypto");

const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const EXT_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

const UPLOAD_DIR = path.join(__dirname, "..", "uploads");

// Validates an express-fileupload file and stores it under a random, safe name.
// Returns the stored file name. Throws an Error with .status = 400 if invalid.
const saveImage = async (file) => {
  if (!file || !ALLOWED_MIME.includes(file.mimetype)) {
    const err = new Error("Only image files (jpg, png, webp, gif, avif) are allowed.");
    err.status = 400;
    throw err;
  }
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${EXT_BY_MIME[file.mimetype]}`;
  await file.mv(path.join(UPLOAD_DIR, name));
  return name;
};

module.exports = { saveImage, UPLOAD_DIR };
