const fs = require("fs");
const mongoose = require("mongoose");
const User = require("../model/User");
const OwnerVerification = require("../model/OwnerVerification");
const { ID_TYPES, PROOF_TYPES } = OwnerVerification;
const { encrypt, decrypt, savePrivateDocument, privatePath, mimeFor } = require("../utils/secure");
const { escapeRegex } = require("../utils/helpers");

const bad = (res, message, status = 400) => res.status(status).json({ message, msg: message });
const FILE_FIELDS = ["idFront", "idBack", "proofFile", "selfie"];
const mask = (last) => (last ? `••••${last}` : "••••");

const ownerView = (v) =>
  v && {
    status: v.status,
    legalName: v.legalName,
    businessName: v.businessName || "",
    idType: v.idType,
    idMasked: mask(v.idNumberLast),
    proofType: v.proofType,
    hasSelfie: !!v.selfie,
    submittedAt: v.submittedAt,
    reviewedAt: v.reviewedAt,
    rejectionReason: v.status === "rejected" ? v.rejectionReason : undefined,
    attempts: v.attempts,
  };

// ---------------------------------------------------------------- owner

// GET /api/owner/verification
const getMyVerification = async (req, res, next) => {
  try {
    const [user, v] = await Promise.all([
      User.findById(req.user._id).select("ownerStatus"),
      OwnerVerification.findOne({ user: req.user._id }),
    ]);
    res.json({ ownerStatus: user?.ownerStatus || "unverified", verification: ownerView(v) });
  } catch (err) {
    next(err);
  }
};

const removeFiles = (v) => FILE_FIELDS.forEach((f) => v?.[f] && fs.rmSync(privatePath(v[f]) || "", { force: true }));

// POST /api/owner/verification  (multipart)
// fields: legalName, businessName?, idType, idNumber, proofType · files: idFront, idBack, proofFile, selfie?
const submitVerification = async (req, res, next) => {
  const saved = [];
  try {
    const user = await User.findById(req.user._id).select("ownerStatus role");
    if (!user || user.role !== "owner") return bad(res, "Only arena owners can submit documents.", 403);
    if (user.ownerStatus === "approved") return bad(res, "Your account is already verified.", 409);
    if (user.ownerStatus === "pending") return bad(res, "Your documents are already being reviewed.", 409);

    const b = req.body || {};
    const legalName = String(b.legalName || "").trim();
    const businessName = String(b.businessName || "").trim();
    const idNumber = String(b.idNumber || "").trim();
    if (legalName.length < 2 || legalName.length > 80) return bad(res, "Please enter your full name exactly as on your ID.");
    if (!ID_TYPES.includes(b.idType)) return bad(res, "Please choose the type of ID document.");
    if (!/^[A-Za-z0-9][A-Za-z0-9\-\/ ]{3,29}$/.test(idNumber)) return bad(res, "Please enter a valid ID number (4–30 letters, digits, - or /).");
    if (!PROOF_TYPES.includes(b.proofType)) return bad(res, "Please choose the type of business / ownership document.");
    if (businessName.length > 80) return bad(res, "Business name is too long.");

    const files = req.files || {};
    const one = (f) => (Array.isArray(files[f]) ? files[f][0] : files[f]);
    const needBack = b.idType !== "passport";

    // validate + store everything first; clean up if any file is rejected
    const doc = {};
    doc.idFront = await savePrivateDocument(one("idFront"), "ID document (front)");
    saved.push(doc.idFront);
    if (needBack || one("idBack")) {
      doc.idBack = await savePrivateDocument(one("idBack"), "ID document (back)");
      saved.push(doc.idBack);
    }
    doc.proofFile = await savePrivateDocument(one("proofFile"), "Business / ownership document");
    saved.push(doc.proofFile);
    if (one("selfie")) {
      doc.selfie = await savePrivateDocument(one("selfie"), "Selfie with ID");
      saved.push(doc.selfie);
    }

    const existing = await OwnerVerification.findOne({ user: user._id });
    const fields = {
      legalName,
      businessName,
      idType: b.idType,
      idNumberEnc: encrypt(idNumber),
      idNumberLast: idNumber.slice(-3),
      proofType: b.proofType,
      idFront: doc.idFront,
      idBack: doc.idBack,
      proofFile: doc.proofFile,
      selfie: doc.selfie,
      status: "pending",
      submittedAt: new Date(),
      rejectionReason: undefined,
      reviewedAt: undefined,
      reviewedBy: undefined,
    };

    let v;
    if (existing) {
      removeFiles(existing); // replace the files of the earlier (rejected) attempt
      existing.set({ ...fields, attempts: (existing.attempts || 1) + 1 });
      existing.history.push({ action: "submitted", by: user._id });
      v = await existing.save();
    } else {
      v = await OwnerVerification.create({ ...fields, user: user._id, history: [{ action: "submitted", by: user._id }] });
    }
    await User.updateOne({ _id: user._id }, { ownerStatus: "pending" });
    res.status(201).json({ ownerStatus: "pending", verification: ownerView(v) });
  } catch (err) {
    saved.forEach((n) => fs.rmSync(privatePath(n) || "", { force: true }));
    if (err.status === 400) return bad(res, err.message);
    next(err);
  }
};

// ---------------------------------------------------------------- admin

const adminRow = (v) => ({
  _id: v._id,
  status: v.status,
  legalName: v.legalName,
  businessName: v.businessName || "",
  idType: v.idType,
  proofType: v.proofType,
  submittedAt: v.submittedAt,
  attempts: v.attempts,
  owner: v.user && { _id: v.user._id, name: `${v.user.FirstName} ${v.user.LastName}`, email: v.user.Email, phoneNumber: v.user.phoneNumber },
});

// GET /api/admin/verifications?status=pending|approved|rejected|all&q=
const listVerifications = async (req, res, next) => {
  try {
    const status = ["pending", "approved", "rejected"].includes(req.query.status) ? req.query.status : req.query.status === "all" ? null : "pending";
    const query = status ? { status } : {};
    let list = await OwnerVerification.find(query).populate("user", "FirstName LastName Email phoneNumber").sort({ submittedAt: 1 }).lean();
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(String(req.query.q).slice(0, 60)), "i");
      list = list.filter((v) => rx.test(v.legalName) || rx.test(v.user?.Email || "") || rx.test(`${v.user?.FirstName} ${v.user?.LastName}`));
    }
    const counts = await OwnerVerification.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]);
    res.json({ verifications: list.map(adminRow), counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/verifications/:id  – full details incl. the decrypted ID number
const getVerification = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return bad(res, "Not found", 404);
    const v = await OwnerVerification.findById(req.params.id).populate("user", "FirstName LastName Email phoneNumber address").lean();
    if (!v) return bad(res, "Not found", 404);
    res.json({
      ...adminRow(v),
      idNumber: decrypt(v.idNumberEnc),
      address: v.user?.address,
      files: FILE_FIELDS.filter((f) => v[f]),
      rejectionReason: v.rejectionReason,
      reviewedAt: v.reviewedAt,
      history: v.history,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/verifications/:id/file/:kind  – streams one document (admins only)
const getVerificationFile = async (req, res, next) => {
  try {
    const { id, kind } = req.params;
    if (!mongoose.isValidObjectId(id) || !FILE_FIELDS.includes(kind)) return bad(res, "Not found", 404);
    const v = await OwnerVerification.findById(id).select(kind);
    const name = v?.[kind];
    const file = name && privatePath(name);
    if (!file || !fs.existsSync(file)) return bad(res, "Not found", 404);
    res.set({
      "Content-Type": mimeFor(name),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    });
    fs.createReadStream(file).pipe(res);
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/verifications/:id  { action: "approve" | "reject", reason }
const decideVerification = async (req, res, next) => {
  try {
    const { action } = req.body;
    const reason = String(req.body.reason || "").trim();
    if (!["approve", "reject"].includes(action)) return bad(res, 'action must be "approve" or "reject"');
    if (action === "reject" && reason.length < 5) return bad(res, "Please give the owner a short reason (at least 5 characters).");
    if (!mongoose.isValidObjectId(req.params.id)) return bad(res, "Not found", 404);

    const v = await OwnerVerification.findById(req.params.id);
    if (!v) return bad(res, "Not found", 404);
    if (v.status !== "pending") return bad(res, `This request was already ${v.status}.`, 409);

    v.status = action === "approve" ? "approved" : "rejected";
    v.reviewedAt = new Date();
    v.reviewedBy = req.user._id;
    v.rejectionReason = action === "reject" ? reason : undefined;
    v.history.push({ action: v.status, by: req.user._id, note: reason || undefined });
    await v.save();
    await User.updateOne({ _id: v.user }, { ownerStatus: v.status });
    res.json({ message: action === "approve" ? "Owner approved" : "Owner rejected", status: v.status });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getMyVerification,
  submitVerification,
  listVerifications,
  getVerification,
  getVerificationFile,
  decideVerification,
};
