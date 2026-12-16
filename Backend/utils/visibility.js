const User = require("../model/User");

// An arena is public only while its owner's identity documents are approved.
const approvedOwnerIds = () => User.find({ role: "owner", ownerStatus: "approved" }).distinct("_id");
const isOwnerApproved = async (ownerId) => !!(await User.exists({ _id: ownerId, role: "owner", ownerStatus: "approved" }));

module.exports = { approvedOwnerIds, isOwnerApproved };
