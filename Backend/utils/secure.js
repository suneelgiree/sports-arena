const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

// ---- encryption for sensitive text (ID numbers) -------------------------------------------
// AES-256-GCM. The key comes from DATA_ENCRYPTION_KEY (recommended) or falls back to JWT_SECRET.
const key = () =>
  crypto.createHash("sha256").update(process.env.DATA_ENCRYPTION_KEY || process.env.JWT_SECRET || "dev").digest();

const encrypt = (plain) => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(String(plain), "utf8"), c.final()]);
  return [iv.toString("base64"), c.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
};

const decrypt = (blob) => {
  try {
    const [iv, tag, enc] = String(blob).split(".").map((x) => Buffer.from(x, "base64"));
    const d = crypto.createDecipheriv("aes-256-gcm", key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
  } catch {
    return null; // wrong key or tampered data
  }
};

// ---- private document storage -------------------------------------------------------------
// NOT inside /uploads (which is public). Files are only returned by authenticated endpoints.
const PRIVATE_DIR = process.env.PRIVATE_UPLOAD_DIR || path.join(__dirname, "..", "private-uploads", "verification");

const SIGNATURES = [
  { ext: ".jpg", mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: ".png", mime: "image/png", test: (b) => b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: ".webp", mime: "image/webp", test: (b) => b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP" },
  { ext: ".pdf", mime: "application/pdf", test: (b) => b.slice(0, 5).toString() === "%PDF-" },
];

// Checks the file's real content (not just the name or the browser's claim) and stores it
// under a random name. Throws an Error with .status = 400 when the file is not acceptable.
const savePrivateDocument = async (file, label) => {
  if (!file || !file.data || !file.data.length) {
    const e = new Error(`${label} is required.`);
    e.status = 400;
    throw e;
  }
  const sig = SIGNATURES.find((s) => s.test(file.data));
  if (!sig) {
    const e = new Error(`${label} must be a JPG, PNG, WEBP image or a PDF file.`);
    e.status = 400;
    throw e;
  }
  fs.mkdirSync(PRIVATE_DIR, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(10).toString("hex")}${sig.ext}`;
  fs.writeFileSync(path.join(PRIVATE_DIR, name), file.data, { mode: 0o600 });
  return name;
};

const privatePath = (name) => {
  if (!/^[\w-]+\.(jpg|png|webp|pdf)$/.test(String(name))) return null; // no path tricks
  return path.join(PRIVATE_DIR, name);
};

const mimeFor = (name) => SIGNATURES.find((s) => String(name).endsWith(s.ext))?.mime || "application/octet-stream";

module.exports = { encrypt, decrypt, savePrivateDocument, privatePath, mimeFor, PRIVATE_DIR };
