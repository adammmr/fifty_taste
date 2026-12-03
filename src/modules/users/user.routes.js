"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const argon2_1 = __importDefault(require("argon2"));
const authenticate_1 = require("../../core/middleware/authenticate");
const validate_1 = require("../../core/middleware/validate");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const user_model_1 = require("./user.model");
const session_model_1 = require("../auth/session.model");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate);
router.patch("/me", (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ firstName: zod_1.z.string().trim().min(1).max(80).optional(), lastName: zod_1.z.string().trim().min(1).max(80).optional(), phone: zod_1.z.string().trim().min(7).max(24).optional(), avatar: zod_1.z.string().url().optional() }).refine(v => Object.keys(v).length > 0) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const user = await user_model_1.User.findByIdAndUpdate(req.auth.userId, { $set: req.body }, { new: true, runValidators: true }).select("firstName lastName email phone emailVerified status avatar lastLoginAt"); if (!user)
    throw new AppError_1.AppError(404, "User not found", "USER_NOT_FOUND"); res.json({ success: true, message: "Profile updated", data: user, meta: { requestId: res.locals.requestId } }); }));
router.post("/change-password", (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ currentPassword: zod_1.z.string().min(1), newPassword: zod_1.z.string().min(12).max(128).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/) }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const user = await user_model_1.User.findById(req.auth.userId).select("+passwordHash"); if (!user)
    throw new AppError_1.AppError(404, "User not found", "USER_NOT_FOUND"); if (!(await argon2_1.default.verify(user.passwordHash, req.body.currentPassword)))
    throw new AppError_1.AppError(400, "Current password is incorrect", "INVALID_CURRENT_PASSWORD"); user.passwordHash = await argon2_1.default.hash(req.body.newPassword); await user.save(); await session_model_1.Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } }); res.json({ success: true, message: "Password changed. Sign in again on your devices.", data: null, meta: { requestId: res.locals.requestId } }); }));
exports.default = router;
