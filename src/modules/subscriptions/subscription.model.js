"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Invoice = exports.Subscription = exports.SubscriptionPlan = void 0;
const mongoose_1 = require("mongoose");
const planSchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true, unique: true }, code: { type: String, required: true, unique: true, lowercase: true },
    description: String, price: { type: Number, required: true, min: 0 }, currency: { type: String, default: "NGN", uppercase: true }, interval: { type: String, enum: ["monthly", "yearly"], default: "monthly" },
    trialDays: { type: Number, default: 0, min: 0 }, limits: { branches: { type: Number, default: 1 }, staff: { type: Number, default: 5 }, monthlyOrders: { type: Number, default: 500 } },
    features: [{ type: String }], isActive: { type: Boolean, default: true, index: true }, isPublic: { type: Boolean, default: true }
}, { timestamps: true, versionKey: false });
exports.SubscriptionPlan = (0, mongoose_1.model)("SubscriptionPlan", planSchema);
const subscriptionSchema = new mongoose_1.Schema({
    tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true }, planId: { type: mongoose_1.Schema.Types.ObjectId, ref: "SubscriptionPlan", required: true },
    status: { type: String, enum: ["trialing", "active", "past_due", "cancelled", "expired", "suspended"], default: "trialing", index: true },
    billingInterval: { type: String, enum: ["monthly", "yearly"], required: true }, currency: { type: String, required: true }, amount: { type: Number, required: true, min: 0 },
    startsAt: { type: Date, required: true }, currentPeriodStart: { type: Date, required: true }, currentPeriodEnd: { type: Date, required: true, index: true }, trialEndsAt: Date, cancelledAt: Date,
    provider: { type: String, enum: ["manual", "paystack"], default: "manual" }, providerCustomerCode: String, providerSubscriptionCode: String, metadata: { type: mongoose_1.Schema.Types.Mixed, default: {} }
}, { timestamps: true, versionKey: false });
subscriptionSchema.index({ tenantId: 1, createdAt: -1 });
exports.Subscription = (0, mongoose_1.model)("Subscription", subscriptionSchema);
const invoiceSchema = new mongoose_1.Schema({
    tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true }, subscriptionId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Subscription", index: true },
    invoiceNumber: { type: String, required: true, unique: true }, status: { type: String, enum: ["draft", "issued", "paid", "overdue", "void", "refunded"], default: "issued", index: true },
    currency: { type: String, required: true }, subtotal: { type: Number, required: true }, tax: { type: Number, default: 0 }, total: { type: Number, required: true },
    description: String, lineItems: [{ description: String, quantity: Number, unitPrice: Number, total: Number }], issuedAt: { type: Date, default: Date.now }, dueAt: Date, paidAt: Date, paymentReference: String, notes: String
}, { timestamps: true, versionKey: false });
invoiceSchema.index({ tenantId: 1, createdAt: -1 });
exports.Invoice = (0, mongoose_1.model)("Invoice", invoiceSchema);
