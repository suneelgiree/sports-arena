const Joi = require("joi");
const User = require("../model/User");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");


const TOKEN_TTL = process.env.JWT_EXPIRES_IN || "7d";

// Keep the token small: only what the app needs to know about the user
const signToken = (u) =>
  jwt.sign(
    { _id: u._id, FirstName: u.FirstName, LastName: u.LastName, Email: u.Email, role: u.role },
    process.env.JWT_SECRET,
    { expiresIn: TOKEN_TTL }
  );

const signUpSchema = Joi.object({
  FirstName: Joi.string().trim().pattern(/^[\p{L} .'-]+$/u).min(2).max(30).required(),
  LastName: Joi.string().trim().pattern(/^[\p{L} .'-]+$/u).min(2).max(30).required(),
  password: Joi.string().min(8).max(64).required(),
  Email: Joi.string().email().required(),
  phoneNumber: Joi.string().required(),
  address: Joi.string().min(5).max(100).optional(),
  role: Joi.string().valid("user", "owner").default("user"), // Accept only 'user' or 'owner'
});

const signup = async (req, res, next) => {
  try {
    const { error, value } = signUpSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      let errors = error.details.map((el) => ({
        msg: el.message,
        params: el.context.key,
      }));
      return res.status(400).send({ errors });
    }

    // Destructure role separately to sanitize
    let { role, ...userData } = value;

    // Fallback safety check
    if (!["user", "owner"].includes(role)) {
      role = "user";
    }

    let hashedPassword = await bcrypt.hash(userData.password, parseInt(process.env.BCRYPT_SALT_ROUNDS) || 10);

    let user = await User.create({
      ...userData,
      role,
      ownerStatus: role === "owner" ? "unverified" : null,
      password: hashedPassword,
    });

    let userObj = user.toObject();
    delete userObj.password;

    res.send(userObj);
  } catch (error) {
    console.log(error);
    next(error);
  }
};
const loginSchema = Joi.object({
  Email: Joi.string().email().required(),
  password: Joi.string().min(8).max(64).required(),
});

const login = async (req, res, next) => {
  try {
    const { error } = loginSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) {
      let errors = error.details.map((el) => {
        return {
          msg: el.message,
          params: el.context.key,
        };
      });
      return res.status(400).send({ errors });
    }
    let user = await User.findOne({ Email: req.body.Email }).select({
      "+password": 1,
    });
    if (!user) {
      return res.status(400).send({ msg: "User not found" });
    }

    let matched = await bcrypt.compare(req.body.password, user.password);
    if (matched) {
      user = user.toObject();
      delete user.password;
      const token = signToken(user);

      res.send({
        user,
        token,
      });
    } else {
      res.status(401).send({ msg: "Invalid credentials" });
    }
  } catch (error) {
    console.log(error);
    next(error);
  }
};

const becomeOwner = async (req, res, next) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({ success: false, message: "Unauthorized: No user found." });
    }

    const userId = req.user._id;
    // Only a PLAYER account can switch to owner. Owners (even approved ones) and admins must not be touched.
    const updatedUser = await User.findOneAndUpdate(
      { _id: userId, role: "user" },
      { role: "owner", ownerStatus: "unverified" },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return res.status(409).json({ success: false, message: "Only player accounts can become an owner." });
    }

    // Generate a new token with updated user role
    const token = signToken(updatedUser);

    return res.status(200).json({
      success: true,
      message: "User role updated to Owner.",
      updatedUser,
      token,
    });

  } catch (error) {
    console.error("Error updating user role:", error);
    return res.status(500).json({ success: false, message: "Server error." });
  }
}



module.exports = {
  signup,
  login,
  becomeOwner,
};
