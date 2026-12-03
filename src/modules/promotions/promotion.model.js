"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Promotion = void 0;
const mongoose_1 = require("mongoose");
const schema = new mongoose_1.Schema({ tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true }, customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CustomerProfile" }, loyaltyRedemptionId: { type: mongoose_1.Schema.Types.ObjectId, ref: "LoyaltyRedemption" }, code: { type: String, required: true, uppercase: true, trim: true }, name: { type: String, required: true, trim: true }, description: String, type: { type: String, enum: ["percentage", "fixed"], required: true }, value: { type: Number, required: true, min: 0 }, minimumOrder: { type: Number, default: 0, min: 0 }, maximumDiscount: { type: Number, min: 0 }, usageLimit: { type: Number, min: 1 }, usageCount: { type: Number, default: 0, min: 0 }, perCustomerLimit: { type: Number, default: 1, min: 1 }, startsAt: Date, endsAt: Date, branchIds: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Branch" }], status: { type: String, enum: ["active", "inactive"], default: "active" } }, { timestamps: true, versionKey: false });
schema.index({ tenantId: 1, code: 1 }, { unique: true });
exports.Promotion = (0, mongoose_1.model)("Promotion", schema);
