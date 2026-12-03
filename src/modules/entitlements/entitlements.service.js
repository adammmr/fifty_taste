"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireUsageCapacity = exports.requireFeature = void 0;
exports.getTenantEntitlements = getTenantEntitlements;
const AppError_1 = require("../../core/errors/AppError");
const subscription_model_1 = require("../subscriptions/subscription.model");
const branch_model_1 = require("../branches/branch.model");
const membership_model_1 = require("../memberships/membership.model");
const order_model_1 = require("../orders/order.model");
async function getTenantEntitlements(tenantId) {
    const subscription = await subscription_model_1.Subscription.findOne({ tenantId, status: { $in: ["active", "trialing"] }, currentPeriodEnd: { $gt: new Date() } }).sort({ createdAt: -1 }).populate("planId").lean();
    if (!subscription)
        return { active: false, plan: null, features: [], limits: { branches: 0, staff: 0, monthlyOrders: 0 }, usage: { branches: 0, staff: 0, monthlyOrders: 0 } };
    const plan = subscription.planId;
    const start = new Date();
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    const [branches, staff, monthlyOrders] = await Promise.all([branch_model_1.Branch.countDocuments({ tenantId, status: { $ne: "deleted" } }), membership_model_1.Membership.countDocuments({ tenantId, status: "active" }), order_model_1.Order.countDocuments({ tenantId, createdAt: { $gte: start } })]);
    return { active: true, plan: { id: plan?._id, name: plan?.name, code: plan?.code }, features: plan?.features ?? [], limits: plan?.limits ?? {}, usage: { branches, staff, monthlyOrders }, periodEnd: subscription.currentPeriodEnd };
}
const requireFeature = (feature) => async (req, _res, next) => { try {
    const e = await getTenantEntitlements(req.auth.tenantId);
    if (!e.active || !e.features.includes(feature))
        throw new AppError_1.AppError(403, `Your current subscription does not include ${feature}`, "FEATURE_NOT_ENTITLED");
    next();
}
catch (err) {
    next(err);
} };
exports.requireFeature = requireFeature;
const requireUsageCapacity = (resource) => async (req, _res, next) => { try {
    const e = await getTenantEntitlements(req.auth.tenantId);
    if (!e.active)
        throw new AppError_1.AppError(403, "An active subscription is required for this operation", "SUBSCRIPTION_REQUIRED");
    const limit = Number(e.limits[resource] ?? 0);
    const used = Number(e.usage[resource] ?? 0);
    if (limit >= 0 && used >= limit)
        throw new AppError_1.AppError(409, `${resource} plan limit reached. Upgrade your subscription to continue.`, "PLAN_LIMIT_REACHED");
    next();
}
catch (err) {
    next(err);
} };
exports.requireUsageCapacity = requireUsageCapacity;
