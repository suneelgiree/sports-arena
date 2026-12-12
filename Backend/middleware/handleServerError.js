const handleServerError = (error, req, res, next) => {
  console.error(error);

  if (res.headersSent) return next(error);

  if (error.isJoi) {
    return res.status(400).send({
      msg: "Validation error (Joi)",
      error: error.details.map((detail) => detail.message),
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).send({
      msg: "Validation error (Mongoose)",
      error: Object.values(error.errors).map((err) => err.message),
    });
  }

  if (error.name === "CastError") {
    return res.status(400).send({ msg: "Invalid id or value", error: error.message });
  }

  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || error.keyValue || {})[0];
    const label = { Email: "Email", phoneNumber: "Phone number" }[field] || "A value";
    return res.status(409).send({ msg: `${label} is already in use.`, error: [`${label} is already in use.`] });
  }

  res.status(500).send({
    msg: "Server error. Please try again later.",
    detail: process.env.NODE_ENV === "production" ? undefined : error.message,
  });
};

module.exports = handleServerError;
