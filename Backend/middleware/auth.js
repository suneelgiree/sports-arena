var jwt = require("jsonwebtoken");
const { OWNER, USER, ADMIN } = require("../Constants/User");
const User = require("../model/User");

const checkAuthorization = (req, res, next) => {
    let token = req.headers.authorization?.replace("Bearer ", "");
    let isloggedIn = false;
  
    try {
      var decoded = jwt.verify(token, process.env.JWT_SECRET);  
      req.user = decoded;
  
      isloggedIn = true;
    } catch {}
  
    if (isloggedIn) {
      next();
    } else {
      res.status(401).send({
        msg: "Unauthorized",
      });
    }
  };
  

  
const isOwner= (req, res, next) => {

  if (req.user.role === OWNER) {
    next();
  } else {
    res.status(403).send({
      msg: "Access denied, only for owner",
    });
  }
};

const isUser = (req, res, next) => {

  if (req.user.role === USER) {
    next();
  } else {
    res.status(403).send({
      msg: "Access denied, only for user",
    });
  }
};

const isAdmin = (req, res, next) => {

  if (req.user.role === ADMIN) {
    next();
    // console.log(req.user.role);
    
  } else {
    res.status(403).send({
      msg: "Access denied",
    });
  }
};
  
// Owners must have their identity documents approved before they can list arenas or manage slots.
// The status is read from the database every time, so an admin decision takes effect immediately.
const requireVerifiedOwner = async (req, res, next) => {
  try {
    const u = await User.findById(req.user._id).select("role ownerStatus");
    if (!u || u.role !== OWNER) return res.status(403).send({ msg: "Access denied, only for owner" });
    if (u.ownerStatus !== "approved") {
      const message = "Please complete identity verification before you can do this.";
      return res.status(403).send({ code: "OWNER_NOT_VERIFIED", msg: message, message, ownerStatus: u.ownerStatus || "unverified" });
    }
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = {
  checkAuthorization,
  requireVerifiedOwner,
  isOwner,
  isUser,
  isAdmin
};
