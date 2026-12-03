"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Tenant = void 0;
const mongoose_1 = require("mongoose");
const tenantSchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, lowercase: true, trim: true, unique: true },
    status: { type: String, enum: ["pending", "active", "suspended", "closed"], default: "active", index: true },
    contactEmail: { type: String, lowercase: true, trim: true },
    phone: String,
    logoUrl: String,
    timezone: { type: String, default: "Africa/Lagos" },
    currency: { type: String, default: "NGN" },
    settings: {
        allowOnlineOrdering: { type: Boolean, default: true },
        requireEmailVerification: { type: Boolean, default: true }
    }
}, { timestamps: true, versionKey: false });
exports.Tenant = (0, mongoose_1.model)("Tenant", tenantSchema);
