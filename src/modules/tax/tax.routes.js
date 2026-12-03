"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const tax_model_1 = require("./tax.model");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
router.get("/", (0, tenantContext_1.requirePermission)("tax.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => res.json({ success: true, data: await tax_model_1.TaxRule.find({ tenantId: req.auth.tenantId }).sort({ name: 1 }).lean() })));
router.post("/", (0, tenantContext_1.requirePermission)("tax.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = zod_1.z.object({ name: zod_1.z.string().min(2).max(80), code: zod_1.z.string().min(2).max(20), rate: zod_1.z.number().min(0).max(100), calculation: zod_1.z.enum(["exclusive", "inclusive"]).optional(), appliesTo: zod_1.z.enum(["all", "delivery", "products"]).optional(), branchIds: zod_1.z.array(zod_1.z.string()).optional() }).parse(req.body); const item = await tax_model_1.TaxRule.create({ ...input, tenantId: req.auth.tenantId }); res.status(201).json({ success: true, data: item }); }));
router.patch("/:id", (0, tenantContext_1.requirePermission)("tax.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = zod_1.z.object({ name: zod_1.z.string().min(2).max(80).optional(), code: zod_1.z.string().min(2).max(20).optional(), rate: zod_1.z.number().min(0).max(100).optional(), calculation: zod_1.z.enum(["exclusive", "inclusive"]).optional(), appliesTo: zod_1.z.enum(["all", "delivery", "products"]).optional(), isActive: zod_1.z.boolean().optional(), branchIds: zod_1.z.array(zod_1.z.string()).optional() }).strict().parse(req.body); const item = await tax_model_1.TaxRule.findOneAndUpdate({ _id: req.params.id, tenantId: req.auth.tenantId }, { $set: input }, { new: true, runValidators: true }); if (!item)
    throw new AppError_1.AppError(404, "Tax rule not found", "TAX_NOT_FOUND"); res.json({ success: true, data: item }); }));
router.delete("/:id", (0, tenantContext_1.requirePermission)("tax.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const item = await tax_model_1.TaxRule.findOneAndDelete({ _id: req.params.id, tenantId: req.auth.tenantId }); if (!item)
    throw new AppError_1.AppError(404, "Tax rule not found", "TAX_NOT_FOUND"); res.json({ success: true, message: "Tax rule deleted" }); }));
exports.default = router;
