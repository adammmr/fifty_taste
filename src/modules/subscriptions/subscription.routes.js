"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const subscription_model_1 = require("./subscription.model");
const router = (0, express_1.Router)();
router.get("/plans", (0, asyncHandler_1.asyncHandler)(async (_req, res) => res.json({ success: true, data: await subscription_model_1.SubscriptionPlan.find({ isActive: true, isPublic: true }).sort({ price: 1 }).lean() })));
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
router.get("/current", (0, tenantContext_1.requirePermission)("subscription.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const subscription = await subscription_model_1.Subscription.findOne({ tenantId: req.auth.tenantId }).sort({ createdAt: -1 }).populate("planId").lean();
    res.json({ success: true, data: subscription });
}));
router.post("/request", (0, tenantContext_1.requirePermission)("subscription.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const input = zod_1.z.object({ planId: zod_1.z.string(), interval: zod_1.z.enum(["monthly", "yearly"]).optional() }).parse(req.body);
    const plan = await subscription_model_1.SubscriptionPlan.findOne({ _id: input.planId, isActive: true });
    if (!plan)
        throw new AppError_1.AppError(404, "Subscription plan not found", "PLAN_NOT_FOUND");
    const interval = input.interval ?? plan.interval;
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + (interval === "yearly" ? 12 : 1));
    const active = await subscription_model_1.Subscription.findOne({ tenantId: req.auth.tenantId, status: { $in: ["active", "trialing", "past_due"] } });
    if (active)
        throw new AppError_1.AppError(409, "An active subscription already exists. Contact support to change plans.", "SUBSCRIPTION_EXISTS");
    const subscription = await subscription_model_1.Subscription.create({ tenantId: req.auth.tenantId, planId: plan._id, status: plan.trialDays ? "trialing" : "past_due", billingInterval: interval, currency: plan.currency, amount: plan.price * (interval === "yearly" ? 12 : 1), startsAt: now, currentPeriodStart: now, currentPeriodEnd: periodEnd, trialEndsAt: plan.trialDays ? new Date(now.getTime() + plan.trialDays * 86400000) : undefined });
    res.status(201).json({ success: true, message: "Subscription request created. Payment activation is pending.", data: subscription });
}));
router.get("/invoices", (0, tenantContext_1.requirePermission)("subscription.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const invoices = await subscription_model_1.Invoice.find({ tenantId: req.auth.tenantId }).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, data: invoices });
}));
router.get("/invoices/:invoiceId", (0, tenantContext_1.requirePermission)("subscription.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const invoice = await subscription_model_1.Invoice.findOne({ _id: req.params.invoiceId, tenantId: req.auth.tenantId }).lean();
    if (!invoice)
        throw new AppError_1.AppError(404, "Invoice not found", "INVOICE_NOT_FOUND");
    res.json({ success: true, data: invoice });
}));
exports.default = router;
