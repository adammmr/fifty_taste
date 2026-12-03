"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Membership = void 0;
const mongoose_1 = require("mongoose");
const membershipSchema = new mongoose_1.Schema({
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    roleId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Role", required: true },
    branchIds: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Branch" }],
    membershipType: { type: String, enum: ["owner", "administrator", "manager", "staff"], required: true },
    status: { type: String, enum: ["pending", "active", "suspended", "revoked"], default: "active", index: true },
    invitedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    joinedAt: Date
}, { timestamps: true, versionKey: false });
membershipSchema.index({ userId: 1, tenantId: 1 }, { unique: true });
exports.Membership = (0, mongoose_1.model)("Membership", membershipSchema);
