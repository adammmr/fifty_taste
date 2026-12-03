"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const promotion_model_1 = require("./promotion.model");
const r = (0, express_1.Router)();
r.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
const schema = zod_1.z.object({ code: zod_1.z.string().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/), name: zod_1.z.string().min(2).max(100), description: zod_1.z.string().max(500).optional(), type: zod_1.z.enum(["percentage", "fixed"]), value: zod_1.z.number().positive(), minimumOrder: zod_1.z.number().min(0).optional(), maximumDiscount: zod_1.z.number().positive().optional(), usageLimit: zod_1.z.number().int().positive().optional(), perCustomerLimit: zod_1.z.number().int().positive().optional(), startsAt: zod_1.z.coerce.date().optional(), endsAt: zod_1.z.coerce.date().optional(), branchIds: zod_1.z.array(zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/)).optional(), status: zod_1.z.enum(["active", "inactive"]).optional() });
r.get("/", (0, tenantContext_1.requirePermission)("promotions.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = { tenantId: req.auth.tenantId }; if (req.query.status)
    filter.status = req.query.status; const data = await promotion_model_1.Promotion.find(filter).sort({ createdAt: -1 }).lean(); res.json({ success: true, data }); }));
r.post("/", (0, tenantContext_1.requirePermission)("promotions.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const b = schema.parse(req.body); if (b.type === "percentage" && b.value > 100)
    throw new AppError_1.AppError(400, "Percentage discounts cannot exceed 100", "INVALID_PROMOTION_VALUE"); if (b.endsAt && b.startsAt && b.endsAt <= b.startsAt)
    throw new AppError_1.AppError(400, "Promotion end must be after its start", "INVALID_PROMOTION_DATES"); const data = await promotion_model_1.Promotion.create({ ...b, code: b.code.toUpperCase(), tenantId: req.auth.tenantId }); res.status(201).json({ success: true, data }); }));
r.patch("/:promotionId", (0, tenantContext_1.requirePermission)("promotions.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const b = schema.partial().parse(req.body); if (b.type === "percentage" && b.value && b.value > 100)
    throw new AppError_1.AppError(400, "Percentage discounts cannot exceed 100", "INVALID_PROMOTION_VALUE"); const data = await promotion_model_1.Promotion.findOneAndUpdate({ _id: req.params.promotionId, tenantId: req.auth.tenantId }, { $set: { ...b, ...(b.code ? { code: b.code.toUpperCase() } : {}) } }, { new: true, runValidators: true }); if (!data)
    throw new AppError_1.AppError(404, "Promotion not found", "PROMOTION_NOT_FOUND"); res.json({ success: true, data }); }));
r.delete("/:promotionId", (0, tenantContext_1.requirePermission)("promotions.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await promotion_model_1.Promotion.findOneAndUpdate({ _id: req.params.promotionId, tenantId: req.auth.tenantId }, { $set: { status: "inactive" } }, { new: true }); if (!data)
    throw new AppError_1.AppError(404, "Promotion not found", "PROMOTION_NOT_FOUND"); res.json({ success: true, message: "Promotion deactivated", data }); }));
exports.default = r;
