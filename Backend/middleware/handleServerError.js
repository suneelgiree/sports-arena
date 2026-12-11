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
    return res.status(409).send({ msg: "Duplicate value", error: "That record already exists." });
  }

  res.status(500).send({
    msg: "Server error",
    error: process.env.NODE_ENV === "production" ? "An unexpected error occurred" : error.message,
  });
};

module.exports = handleServerError;
