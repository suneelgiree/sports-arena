const mongoose = require("mongoose");

const { Schema } = mongoose;

const ID_TYPES = ["citizenship", "national_id", "passport", "driving_license"];
const PROOF_TYPES = ["pan_vat", "company_registration", "lease_or_ownership", "municipality_permit"];

const FileRef = { type: String }; // stored name inside the PRIVATE folder (never served publicly)

// Identity + business documents an arena owner must submit before they can list arenas.
const OwnerVerificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },

    legalName: { type: String, required: true, trim: true, maxlength: 80 }, // as written on the ID
    businessName: { type: String, trim: true, maxlength: 80 },
    idType: { type: String, enum: ID_TYPES, required: true },
    idNumberEnc: { type: String, required: true }, // encrypted at rest
    idNumberLast: { type: String }, // last 3 characters, to show a masked number
    idFront: FileRef,
    idBack: FileRef,
    proofType: { type: String, enum: PROOF_TYPES, required: true },
    proofFile: FileRef,
    selfie: FileRef,

    submittedAt: { type: Date, default: Date.now },
    attempts: { type: Number, default: 1 },
    reviewedAt: Date,
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    rejectionReason: { type: String, trim: true, maxlength: 300 },

    history: [
      {
        action: { type: String, enum: ["submitted", "approved", "rejected"] },
        by: { type: Schema.Types.ObjectId, ref: "User" },
        note: String,
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("OwnerVerification", OwnerVerificationSchema);
module.exports.ID_TYPES = ID_TYPES;
module.exports.PROOF_TYPES = PROOF_TYPES;
