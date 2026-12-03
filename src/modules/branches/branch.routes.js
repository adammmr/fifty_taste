"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const branch_model_1 = require("./branch.model");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const validate_1 = require("../../core/middleware/validate");
const AppError_1 = require("../../core/errors/AppError");
const router = (0, express_1.Router)();
const scopedBranchFilter = (req, branchId) => {
    const filter = { tenantId: req.auth.tenantId };
    if (branchId)
        filter._id = branchId;
    if (req.auth.membershipType === "manager" || req.auth.membershipType === "staff") {
        filter._id = branchId
            ? { $eq: branchId, $in: req.auth.branchIds ?? [] }
            : { $in: req.auth.branchIds ?? [] };
    }
    return filter;
};
const createSchema = zod_1.z.object({ body: zod_1.z.object({
        name: zod_1.z.string().trim().min(2).max(120),
        code: zod_1.z.string().trim().min(2).max(20),
        phone: zod_1.z.string().optional(), email: zod_1.z.string().email().optional(),
        address: zod_1.z.object({ street: zod_1.z.string().optional(), city: zod_1.z.string().optional(), state: zod_1.z.string().optional(), postalCode: zod_1.z.string().optional(), country: zod_1.z.string().optional() }).optional()
    }) });
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
router.post("/", (0, tenantContext_1.requirePermission)("branches.create", "*"), (0, validate_1.validate)(createSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const branch = await branch_model_1.Branch.create({ ...req.body, tenantId: req.auth.tenantId });
    res.status(201).json({ success: true, message: "Branch created", data: branch, meta: { requestId: res.locals.requestId } });
}));
router.get("/", (0, tenantContext_1.requirePermission)("branches.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const filter = { tenantId: req.auth.tenantId };
    if (req.auth.membershipType === "manager" || req.auth.membershipType === "staff") {
        filter._id = { $in: req.auth.branchIds ?? [] };
    }
    if (req.query.status)
        filter.status = req.query.status;
    const [items, total] = await Promise.all([
        branch_model_1.Branch.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
        branch_model_1.Branch.countDocuments(filter)
    ]);
    res.json({ success: true, message: "Branches retrieved", data: items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }, meta: { requestId: res.locals.requestId } });
}));
router.get("/:branchId", (0, tenantContext_1.requirePermission)("branches.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const branch = await branch_model_1.Branch.findOne(scopedBranchFilter(req, req.params.branchId));
    if (!branch)
        throw new AppError_1.AppError(404, "Branch not found", "BRANCH_NOT_FOUND");
    res.json({ success: true, message: "Branch retrieved", data: branch, meta: { requestId: res.locals.requestId } });
}));
router.patch("/:branchId", (0, tenantContext_1.requirePermission)("branches.update", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const allowed = ["name", "code", "phone", "email", "address", "coordinates", "timezone", "status", "openingHours"];
    const update = {};
    for (const key of allowed)
        if (req.body[key] !== undefined)
            update[key] = req.body[key];
    const branch = await branch_model_1.Branch.findOneAndUpdate(scopedBranchFilter(req, req.params.branchId), { $set: update }, { new: true, runValidators: true });
    if (!branch)
        throw new AppError_1.AppError(404, "Branch not found", "BRANCH_NOT_FOUND");
    res.json({ success: true, message: "Branch updated", data: branch, meta: { requestId: res.locals.requestId } });
}));
router.delete("/:branchId", (0, tenantContext_1.requirePermission)("branches.delete", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const branch = await branch_model_1.Branch.findOneAndUpdate({ ...scopedBranchFilter(req, req.params.branchId), status: "active" }, { $set: { status: "inactive" } }, { new: true });
    if (!branch)
        throw new AppError_1.AppError(404, "Active branch not found", "BRANCH_NOT_FOUND");
    res.json({ success: true, message: "Branch deactivated", data: branch, meta: { requestId: res.locals.requestId } });
}));
exports.default = router;
