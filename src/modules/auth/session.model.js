"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Session = void 0;
const mongoose_1 = require("mongoose");
const sessionSchema = new mongoose_1.Schema({
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    revokedAt: Date,
    userAgent: String,
    ipAddress: String,
    tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant" }
}, { timestamps: true, versionKey: false });
exports.Session = (0, mongoose_1.model)("Session", sessionSchema);
