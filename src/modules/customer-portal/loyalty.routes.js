"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const loyalty_model_1 = require("./loyalty.model");
const r = (0, express_1.Router)();
r.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
const schema = zod_1.z.object({ name: zod_1.z.string().min(2).max(100), description: zod_1.z.string().max(500).optional(), pointsCost: zod_1.z.number().int().positive(), discountType: zod_1.z.enum(["percentage", "fixed"]), discountValue: zod_1.z.number().positive(), maximumDiscount: zod_1.z.number().positive().optional(), quantityAvailable: zod_1.z.number().int().min(0).optional(), status: zod_1.z.enum(["active", "inactive"]).optional() });
r.get("/rewards", (0, tenantContext_1.requirePermission)("loyalty.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await loyalty_model_1.LoyaltyReward.find({ tenantId: req.auth.tenantId }).sort({ createdAt: -1 }).lean(); res.json({ success: true, data }); }));
r.post("/rewards", (0, tenantContext_1.requirePermission)("loyalty.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const b = schema.parse(req.body); if (b.discountType === "percentage" && b.discountValue > 100)
    throw new AppError_1.AppError(400, "Percentage rewards cannot exceed 100", "INVALID_REWARD_VALUE"); const data = await loyalty_model_1.LoyaltyReward.create({ ...b, tenantId: req.auth.tenantId }); res.status(201).json({ success: true, data }); }));
r.patch("/rewards/:rewardId", (0, tenantContext_1.requirePermission)("loyalty.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const b = schema.partial().parse(req.body); if (b.discountType === "percentage" && b.discountValue && b.discountValue > 100)
    throw new AppError_1.AppError(400, "Percentage rewards cannot exceed 100", "INVALID_REWARD_VALUE"); const data = await loyalty_model_1.LoyaltyReward.findOneAndUpdate({ _id: req.params.rewardId, tenantId: req.auth.tenantId }, { $set: b }, { new: true, runValidators: true }); if (!data)
    throw new AppError_1.AppError(404, "Reward not found", "REWARD_NOT_FOUND"); res.json({ success: true, data }); }));
r.get("/redemptions", (0, tenantContext_1.requirePermission)("loyalty.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = { tenantId: req.auth.tenantId }; if (req.query.status)
    filter.status = req.query.status; const data = await loyalty_model_1.LoyaltyRedemption.find(filter).populate("customerId", "customerNumber userId").populate("rewardId", "name pointsCost").sort({ createdAt: -1 }).limit(200).lean(); res.json({ success: true, data }); }));
exports.default = r;
