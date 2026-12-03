"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const validate_1 = require("../../core/middleware/validate");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const order_model_1 = require("../orders/order.model");
const deduction_service_1 = require("../inventory/deduction.service");
const socket_1 = require("../../infrastructure/realtime/socket");
const r = (0, express_1.Router)();
r.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
const scope = (req) => { const elevated = req.auth.membershipType === "owner" || req.auth.membershipType === "administrator"; if (req.query.branchId && !elevated && !req.auth.branchIds?.includes(String(req.query.branchId)))
    throw new AppError_1.AppError(403, "You are not assigned to this branch", "BRANCH_ACCESS_DENIED"); return req.query.branchId ? { branchId: String(req.query.branchId) } : elevated ? {} : { branchId: { $in: req.auth.branchIds ?? [] } }; };
r.get("/queue", (0, tenantContext_1.requirePermission)("kitchen.view", "orders.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = { tenantId: req.auth.tenantId, ...scope(req), status: { $in: ["confirmed", "preparing", "ready"] } }; const data = await order_model_1.Order.find(filter).populate("branchId", "name code").sort({ createdAt: 1 }).limit(200).lean(); res.json({ success: true, data, serverTime: new Date().toISOString() }); }));
r.patch("/orders/:orderId/status", (0, tenantContext_1.requirePermission)("kitchen.manage", "orders.manage", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ status: zod_1.z.enum(["preparing", "ready"]), note: zod_1.z.string().max(500).optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const order = await order_model_1.Order.findOne({ _id: req.params.orderId, tenantId: req.auth.tenantId, ...scope(req) }); if (!order)
    throw new AppError_1.AppError(404, "Order not found", "ORDER_NOT_FOUND"); const transitions = { confirmed: ["preparing"], preparing: ["ready"], ready: [] }; if (!transitions[order.status]?.includes(req.body.status))
    throw new AppError_1.AppError(409, "Invalid kitchen status transition", "INVALID_ORDER_TRANSITION"); const previous = order.status; if (req.body.status === "preparing")
    await (0, deduction_service_1.deductOrderIngredients)(String(order._id), String(req.auth.tenantId), String(req.auth.userId)); order.status = req.body.status; order.events.push({ from: previous, to: req.body.status, note: req.body.note || "Kitchen status update", changedBy: req.auth.userId, at: new Date() }); await order.save(); const payload = { orderId: String(order._id), orderNumber: order.orderNumber, branchId: String(order.branchId), from: previous, status: order.status, updatedAt: order.updatedAt }; (0, socket_1.emitBranch)(String(order.tenantId), String(order.branchId), "kitchen:order-updated", payload); (0, socket_1.emitTenant)(String(order.tenantId), "order:updated", payload); res.json({ success: true, data: order }); }));
r.get("/metrics", (0, tenantContext_1.requirePermission)("kitchen.view", "orders.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const match = { tenantId: req.auth.tenantId, ...scope(req), status: { $in: ["confirmed", "preparing", "ready"] } }; const [counts, oldest] = await Promise.all([order_model_1.Order.aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]), order_model_1.Order.findOne({ ...match, status: { $in: ["confirmed", "preparing"] } }).sort({ createdAt: 1 }).select("createdAt orderNumber")]); res.json({ success: true, data: { counts: Object.fromEntries(counts.map((x) => [x._id, x.count])), oldestActiveOrder: oldest, asOf: new Date() } }); }));
exports.default = r;
