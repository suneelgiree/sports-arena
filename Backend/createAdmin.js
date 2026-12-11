// Creates the first admin user.
//   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-strong-password' node createAdmin.js
// If ADMIN_PASSWORD is not set, a random one is generated and printed once.
require("dotenv").config();
const bcrypt = require("bcrypt");
const crypto = require("crypto");
require("./config/database.js");
const User = require("./model/User.js");

const createAdmin = async () => {
  try {
    const email = process.env.ADMIN_EMAIL || "admin@sportsarena.com";
    if (await User.findOne({ Email: email })) {
      console.log("❌ Admin already exists!");
      process.exit(0);
    }

    const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString("base64url");
    const hashed = await bcrypt.hash(password, parseInt(process.env.BCRYPT_SALT_ROUNDS) || 10);

    await User.create({
      FirstName: "Admin",
      LastName: "User",
      Email: email,
      password: hashed,
      role: "admin",
      phoneNumber: process.env.ADMIN_PHONE || "9999999999",
      address: "Admin Office",
    });

    console.log("✅ Admin created");
    console.log("Email:   ", email);
    if (!process.env.ADMIN_PASSWORD) console.log("Password:", password, "(change it after the first login)");
    process.exit(0);
  } catch (error) {
    console.error("❌ Error creating admin:", error);
    process.exit(1);
  }
};

createAdmin();
