"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const argon2_1 = __importDefault(require("argon2"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const env_1 = require("../../config/env");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const tenant_model_1 = require("../tenants/tenant.model");
const platform_model_1 = require("./platform.model");
const platform_middleware_1 = require("./platform.middleware");
const subscription_model_1 = require("../subscriptions/subscription.model");
const payment_model_1 = require("../payments/payment.model");
const order_model_1 = require("../orders/order.model");
const router = (0, express_1.Router)();
const platformLoginLimit = (0, express_rate_limit_1.default)({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
router.post("/auth/login", platformLoginLimit, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const input = zod_1.z.object({ email: zod_1.z.string().email(), password: zod_1.z.string().min(1) }).parse(req.body);
    const admin = await platform_model_1.PlatformAdmin.findOne({ email: input.email.toLowerCase(), status: "active" }).select("+passwordHash email name status");
    if (!admin || !(await argon2_1.default.verify(admin.passwordHash, input.password)))
        throw new AppError_1.AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
    admin.lastLoginAt = new Date();
    admin.lastLoginIp = req.ip;
    await admin.save();
    const accessToken = jsonwebtoken_1.default.sign({ sub: admin.id, kind: "platform_admin" }, env_1.env.PLATFORM_JWT_SECRET ?? env_1.env.JWT_ACCESS_SECRET, { expiresIn: "30m" });
    await (0, platform_middleware_1.writePlatformAudit)({ actorId: admin.id, action: "platform.login", resourceType: "platform_admin", resourceId: admin.id, ip: req.ip, userAgent: req.get("user-agent") });
    res.json({ success: true, data: { accessToken, expiresIn: 1800, administrator: { id: admin.id, email: admin.email, name: admin.name } } });
}));
router.use(platform_middleware_1.platformAuth);
router.get("/plans", (0, asyncHandler_1.asyncHandler)(async (_req, res) => res.json({ success: true, data: await subscription_model_1.SubscriptionPlan.find().sort({ price: 1 }).lean() })));
router.post("/plans", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const input = zod_1.z.object({ name: zod_1.z.string().min(2).max(100), code: zod_1.z.string().min(2).max(40).regex(/^[a-z0-9-]+$/), description: zod_1.z.string().max(500).optional(), price: zod_1.z.number().min(0), currency: zod_1.z.string().length(3).default("NGN"), interval: zod_1.z.enum(["monthly", "yearly"]).default("monthly"), trialDays: zod_1.z.number().int().min(0).max(90).default(0), limits: zod_1.z.object({ branches: zod_1.z.number().int().positive(), staff: zod_1.z.number().int().positive(), monthlyOrders: zod_1.z.number().int().positive() }), features: zod_1.z.array(zod_1.z.string().max(80)).default([]), isPublic: zod_1.z.boolean().default(true) }).parse(req.body);
    const plan = await subscription_model_1.SubscriptionPlan.create(input);
    await (0, platform_middleware_1.writePlatformAudit)({ actorId: req.platformAdmin.id, action: "subscription_plan.created", resourceType: "subscription_plan", resourceId: plan.id, ip: req.ip });
    res.status(201).json({ success: true, data: plan });
}));
router.patch("/plans/:planId", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const allowed = zod_1.z.object({ name: zod_1.z.string().min(2).max(100).optional(), description: zod_1.z.string().max(500).optional(), price: zod_1.z.number().min(0).optional(), trialDays: zod_1.z.number().int().min(0).max(90).optional(), limits: zod_1.z.object({ branches: zod_1.z.number().int().positive(), staff: zod_1.z.number().int().positive(), monthlyOrders: zod_1.z.number().int().positive() }).optional(), features: zod_1.z.array(zod_1.z.string()).optional(), isActive: zod_1.z.boolean().optional(), isPublic: zod_1.z.boolean().optional() }).parse(req.body);
    const plan = await subscription_model_1.SubscriptionPlan.findByIdAndUpdate(req.params.planId, { $set: allowed }, { new: true, runValidators: true });
    if (!plan)
        throw new AppError_1.AppError(404, "Plan not found", "PLAN_NOT_FOUND");
    await (0, platform_middleware_1.writePlatformAudit)({ actorId: req.platformAdmin.id, action: "subscription_plan.updated", resourceType: "subscription_plan", resourceId: plan.id, ip: req.ip });
    res.json({ success: true, data: plan });
}));
router.post("/subscriptions/:subscriptionId/status", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const input = zod_1.z.object({ status: zod_1.z.enum(["trialing", "active", "past_due", "cancelled", "expired", "suspended"]), reason: zod_1.z.string().max(500).optional() }).parse(req.body);
    const subscription = await subscription_model_1.Subscription.findByIdAndUpdate(req.params.subscriptionId, { $set: { status: input.status, ...(input.status === "cancelled" ? { cancelledAt: new Date() } : {}) } }, { new: true });
    if (!subscription)
        throw new AppError_1.AppError(404, "Subscription not found", "SUBSCRIPTION_NOT_FOUND");
    await (0, platform_middleware_1.writePlatformAudit)({ actorId: req.platformAdmin.id, action: "subscription.status_changed", resourceType: "subscription", resourceId: subscription.id, tenantId: subscription.tenantId.toString(), ip: req.ip, metadata: { status: input.status, reason: input.reason } });
    res.json({ success: true, data: subscription });
}));
router.post("/tenants/:tenantId/invoices", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const input = zod_1.z.object({ description: zod_1.z.string().min(3).max(300), amount: zod_1.z.number().positive(), currency: zod_1.z.string().length(3).default("NGN"), tax: zod_1.z.number().min(0).default(0), dueAt: zod_1.z.coerce.date().optional() }).parse(req.body);
    const tenant = await tenant_model_1.Tenant.findById(req.params.tenantId);
    if (!tenant)
        throw new AppError_1.AppError(404, "Restaurant not found", "TENANT_NOT_FOUND");
    const invoiceNumber = `FT-${new Date().getFullYear()}-${Date.now().toString().slice(-8)}`;
    const invoice = await subscription_model_1.Invoice.create({ tenantId: tenant._id, invoiceNumber, status: "issued", currency: input.currency.toUpperCase(), subtotal: input.amount, tax: input.tax, total: input.amount + input.tax, description: input.description, lineItems: [{ description: input.description, quantity: 1, unitPrice: input.amount, total: input.amount }], dueAt: input.dueAt });
    await (0, platform_middleware_1.writePlatformAudit)({ actorId: req.platformAdmin.id, action: "invoice.issued", resourceType: "invoice", resourceId: invoice.id, tenantId: tenant.id, ip: req.ip });
    res.status(201).json({ success: true, data: invoice });
}));
router.get("/me", (0, asyncHandler_1.asyncHandler)(async (req, res) => res.json({ success: true, data: req.platformAdmin })));
router.get("/overview", (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const [tenants, activeTenants, suspendedTenants, admins, activeSubscriptions, orders, payments] = await Promise.all([
        tenant_model_1.Tenant.countDocuments(), tenant_model_1.Tenant.countDocuments({ status: "active" }), tenant_model_1.Tenant.countDocuments({ status: "suspended" }), platform_model_1.PlatformAdmin.countDocuments({ status: "active" }),
        subscription_model_1.Subscription.countDocuments({ status: "active" }), order_model_1.Order.countDocuments({}), payment_model_1.Payment.aggregate([{ $match: { status: "success" } }, { $group: { _id: null, amount: { $sum: "$amount" }, count: { $sum: 1 } } }])
    ]);
    res.json({ success: true, data: { tenants: { total: tenants, active: activeTenants, suspended: suspendedTenants }, platformAdministrators: admins, activeSubscriptions, orders, successfulPayments: payments[0] ?? { amount: 0, count: 0 } } });
}));
router.get("/tenants", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1), limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const filter = {};
    if (req.query.status)
        filter.status = req.query.status;
    if (req.query.search)
        filter.$or = [{ name: { $regex: String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }, { contactEmail: { $regex: String(req.query.search), $options: "i" } }];
    const [items, total] = await Promise.all([tenant_model_1.Tenant.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), tenant_model_1.Tenant.countDocuments(filter)]);
    res.json({ success: true, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
router.get("/tenants/:tenantId", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const tenant = await tenant_model_1.Tenant.findById(req.params.tenantId).lean();
    if (!tenant)
        throw new AppError_1.AppError(404, "Restaurant not found", "TENANT_NOT_FOUND");
    const subscription = await subscription_model_1.Subscription.findOne({ tenantId: tenant._id }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: { tenant, subscription } });
}));
router.patch("/tenants/:tenantId/status", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const input = zod_1.z.object({ status: zod_1.z.enum(["active", "suspended", "closed"]), reason: zod_1.z.string().max(500).optional() }).parse(req.body);
    const tenant = await tenant_model_1.Tenant.findByIdAndUpdate(req.params.tenantId, { $set: { status: input.status } }, { new: true, runValidators: true });
    if (!tenant)
        throw new AppError_1.AppError(404, "Restaurant not found", "TENANT_NOT_FOUND");
    await (0, platform_middleware_1.writePlatformAudit)({ actorId: req.platformAdmin.id, action: "tenant.status_changed", resourceType: "tenant", resourceId: tenant.id, tenantId: tenant.id, ip: req.ip, userAgent: req.get("user-agent"), metadata: { status: input.status, reason: input.reason } });
    res.json({ success: true, message: "Restaurant status updated", data: tenant });
}));
router.get("/audit-logs", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1), limit = Math.min(100, Number(req.query.limit) || 30);
    const filter = {};
    if (req.query.action)
        filter.action = req.query.action;
    if (req.query.tenantId)
        filter.tenantId = req.query.tenantId;
    const [items, total] = await Promise.all([platform_model_1.PlatformAudit.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate("actorId", "name email").lean(), platform_model_1.PlatformAudit.countDocuments(filter)]);
    res.json({ success: true, data: items, meta: { page, limit, total } });
}));
exports.default = router;
