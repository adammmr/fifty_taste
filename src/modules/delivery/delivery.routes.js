"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const delivery_model_1 = require("./delivery.model");
const branch_model_1 = require("../branches/branch.model");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
router.get("/zones", (0, tenantContext_1.requirePermission)("delivery.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = { tenantId: req.auth.tenantId }; if (req.query.branchId)
    filter.branchId = req.query.branchId; if (req.auth.membershipType !== "owner" && !req.auth.permissions.includes("*"))
    filter.branchId = { $in: req.auth.branchIds }; res.json({ success: true, data: await delivery_model_1.DeliveryZone.find(filter).sort({ name: 1 }).lean() }); }));
router.post("/zones", (0, tenantContext_1.requirePermission)("delivery.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = zod_1.z.object({ branchId: zod_1.z.string(), name: zod_1.z.string().min(2).max(80), areas: zod_1.z.array(zod_1.z.string().min(1)).default([]), fee: zod_1.z.number().min(0), minimumOrder: zod_1.z.number().min(0).optional(), estimatedMinutes: zod_1.z.number().int().min(1).max(300).optional() }).parse(req.body); const branch = await branch_model_1.Branch.findOne({ _id: input.branchId, tenantId: req.auth.tenantId }); if (!branch)
    throw new AppError_1.AppError(404, "Branch not found", "BRANCH_NOT_FOUND"); if (req.auth.membershipType !== "owner" && !req.auth.permissions.includes("*") && !(req.auth.branchIds ?? []).includes(input.branchId))
    throw new AppError_1.AppError(403, "Branch access denied", "BRANCH_ACCESS_DENIED"); const zone = await delivery_model_1.DeliveryZone.create({ ...input, tenantId: req.auth.tenantId }); res.status(201).json({ success: true, data: zone }); }));
router.patch("/zones/:id", (0, tenantContext_1.requirePermission)("delivery.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = zod_1.z.object({ name: zod_1.z.string().min(2).max(80).optional(), areas: zod_1.z.array(zod_1.z.string().min(1)).optional(), fee: zod_1.z.number().min(0).optional(), minimumOrder: zod_1.z.number().min(0).optional(), estimatedMinutes: zod_1.z.number().int().min(1).max(300).optional(), isActive: zod_1.z.boolean().optional() }).strict().parse(req.body); const zone = await delivery_model_1.DeliveryZone.findOneAndUpdate({ _id: req.params.id, tenantId: req.auth.tenantId, ...(req.auth.membershipType !== "owner" && !req.auth.permissions.includes("*") ? { branchId: { $in: req.auth.branchIds ?? [] } } : {}) }, { $set: input }, { new: true, runValidators: true }); if (!zone)
    throw new AppError_1.AppError(404, "Delivery zone not found", "DELIVERY_ZONE_NOT_FOUND"); res.json({ success: true, data: zone }); }));
router.delete("/zones/:id", (0, tenantContext_1.requirePermission)("delivery.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const zone = await delivery_model_1.DeliveryZone.findOneAndDelete({ _id: req.params.id, tenantId: req.auth.tenantId, ...(req.auth.membershipType !== "owner" && !req.auth.permissions.includes("*") ? { branchId: { $in: req.auth.branchIds ?? [] } } : {}) }); if (!zone)
    throw new AppError_1.AppError(404, "Delivery zone not found", "DELIVERY_ZONE_NOT_FOUND"); res.json({ success: true, message: "Delivery zone deleted" }); }));
exports.default = router;
