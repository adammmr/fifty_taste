"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomerProfile = void 0;
const mongoose_1 = require("mongoose");
const addressSchema = new mongoose_1.Schema({ label: String, recipientName: String, phone: String, street: { type: String, required: true }, city: { type: String, required: true }, state: { type: String, required: true }, postalCode: String, country: { type: String, default: "Nigeria" }, isDefault: { type: Boolean, default: false } }, { _id: true });
const schema = new mongoose_1.Schema({
    tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true }, userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    customerNumber: { type: String, required: true }, addresses: [addressSchema], loyaltyTier: { type: String, default: "standard" }, loyaltyPoints: { type: Number, default: 0, min: 0 },
    lifetimeSpend: { type: Number, default: 0, min: 0 }, totalOrders: { type: Number, default: 0, min: 0 }, marketingConsent: { type: Boolean, default: false }, status: { type: String, enum: ["active", "blocked"], default: "active" }, notes: { type: String, maxlength: 2000 }
}, { timestamps: true, versionKey: false });
schema.index({ tenantId: 1, userId: 1 }, { unique: true });
schema.index({ tenantId: 1, customerNumber: 1 }, { unique: true });
exports.CustomerProfile = (0, mongoose_1.model)("CustomerProfile", schema);
