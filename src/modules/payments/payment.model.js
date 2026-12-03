"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Payment = void 0;
const mongoose_1 = require("mongoose");
const schema = new mongoose_1.Schema({ tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true }, branchId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Branch", required: true, index: true }, orderId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Order", required: true, index: true }, customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CustomerProfile" }, reference: { type: String, required: true, unique: true }, provider: { type: String, enum: ["paystack", "cash", "pos", "bank_transfer", "manual"], required: true }, status: { type: String, enum: ["initialized", "pending", "success", "failed", "abandoned", "partially_refunded", "refunded"], default: "initialized", index: true }, amount: { type: Number, required: true, min: 0 }, amountMinor: { type: Number, required: true, min: 0 }, currency: { type: String, required: true, uppercase: true }, channel: String, authorizationUrl: String, accessCode: String, providerTransactionId: String, paidAt: Date, verifiedAt: Date, refundAmount: { type: Number, default: 0 }, metadata: { type: mongoose_1.Schema.Types.Mixed, default: {} }, failureReason: String }, { timestamps: true, versionKey: false });
schema.index({ tenantId: 1, orderId: 1, createdAt: -1 });
schema.index({ tenantId: 1, reference: 1 }, { unique: true });
exports.Payment = (0, mongoose_1.model)("Payment", schema);
