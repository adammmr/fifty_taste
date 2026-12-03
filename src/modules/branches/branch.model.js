"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Branch = void 0;
const mongoose_1 = require("mongoose");
const branchSchema = new mongoose_1.Schema({
    tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    phone: String,
    email: String,
    address: {
        street: String, city: String, state: String, postalCode: String, country: { type: String, default: "Nigeria" }
    },
    coordinates: { latitude: Number, longitude: Number },
    timezone: { type: String, default: "Africa/Lagos" },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    openingHours: [{ day: String, open: String, close: String, closed: Boolean }]
}, { timestamps: true, versionKey: false });
branchSchema.index({ tenantId: 1, code: 1 }, { unique: true });
branchSchema.index({ tenantId: 1, name: 1 });
exports.Branch = (0, mongoose_1.model)("Branch", branchSchema);
