"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PlatformAudit = exports.PlatformAdmin = void 0;
const mongoose_1 = require("mongoose");
const platformAdminSchema = new mongoose_1.Schema({
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    status: { type: String, enum: ["active", "suspended"], default: "active", index: true },
    lastLoginAt: Date,
    lastLoginIp: String
}, { timestamps: true, versionKey: false });
exports.PlatformAdmin = (0, mongoose_1.model)("PlatformAdmin", platformAdminSchema);
const platformAuditSchema = new mongoose_1.Schema({
    actorId: { type: mongoose_1.Schema.Types.ObjectId, ref: "PlatformAdmin", required: true, index: true },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true, index: true },
    resourceId: { type: String, index: true },
    tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", index: true },
    ip: String,
    userAgent: String,
    metadata: { type: mongoose_1.Schema.Types.Mixed, default: {} }
}, { timestamps: true, versionKey: false });
platformAuditSchema.index({ createdAt: -1, action: 1 });
exports.PlatformAudit = (0, mongoose_1.model)("PlatformAudit", platformAuditSchema);
