"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Invitation = void 0;
const mongoose_1 = require("mongoose");
const schema = new mongoose_1.Schema({
    tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    roleId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Role", required: true },
    branchIds: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Branch" }],
    invitedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    acceptedAt: Date, revokedAt: Date
}, { timestamps: true, versionKey: false });
schema.index({ tenantId: 1, email: 1, acceptedAt: 1, revokedAt: 1 });
exports.Invitation = (0, mongoose_1.model)("Invitation", schema);
