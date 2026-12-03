"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const reservation_model_1 = require("./reservation.model");
const socket_1 = require("../../infrastructure/realtime/socket");
const r = (0, express_1.Router)();
r.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
const branchFilter = (req) => ["owner", "administrator"].includes(req.auth.membershipType) ? {} : { branchId: { $in: req.auth.branchIds || [] } };
r.get("/", (0, tenantContext_1.requirePermission)("reservations.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = { tenantId: req.auth.tenantId, ...branchFilter(req) }; if (req.query.branchId) {
    if (!["owner", "administrator"].includes(req.auth.membershipType || "") && !(req.auth.branchIds || []).includes(String(req.query.branchId)))
        throw new AppError_1.AppError(403, "You are not assigned to this branch", "BRANCH_ACCESS_DENIED");
    filter.branchId = req.query.branchId;
} if (req.query.status)
    filter.status = req.query.status; if (req.query.date) {
    const d = new Date(String(req.query.date));
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    filter.date = { $gte: d, $lt: next };
} const data = await reservation_model_1.Reservation.find(filter).populate("branchId", "name code").populate("customerId", "customerNumber").sort({ date: 1, time: 1 }).limit(200).lean(); res.json({ success: true, data }); }));
r.patch("/:reservationId/status", (0, tenantContext_1.requirePermission)("reservations.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const b = zod_1.z.object({ status: zod_1.z.enum(["confirmed", "seated", "completed", "cancelled", "rejected"]), tableLabel: zod_1.z.string().max(40).optional(), internalNote: zod_1.z.string().max(500).optional() }).parse(req.body); const item = await reservation_model_1.Reservation.findOne({ _id: req.params.reservationId, tenantId: req.auth.tenantId, ...branchFilter(req) }); if (!item)
    throw new AppError_1.AppError(404, "Reservation not found", "RESERVATION_NOT_FOUND"); const allowed = { requested: ["confirmed", "cancelled", "rejected"], confirmed: ["seated", "cancelled"], seated: ["completed"], completed: [], cancelled: [], rejected: [] }; if (!allowed[item.status].includes(b.status))
    throw new AppError_1.AppError(409, "Invalid reservation status transition", "INVALID_RESERVATION_TRANSITION"); item.status = b.status; if (b.tableLabel !== undefined)
    item.tableLabel = b.tableLabel; if (b.internalNote !== undefined)
    item.internalNote = b.internalNote; await item.save(); const payload = { reservationId: item.id, reservationNumber: item.reservationNumber, branchId: String(item.branchId), status: item.status }; (0, socket_1.emitBranch)(String(item.tenantId), String(item.branchId), "reservation:updated", payload); (0, socket_1.emitTenant)(String(item.tenantId), "reservation:updated", payload); res.json({ success: true, data: item }); }));
exports.default = r;
