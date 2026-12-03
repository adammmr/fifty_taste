"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const controller = __importStar(require("./auth.controller"));
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const validate_1 = require("../../core/middleware/validate");
const authenticate_1 = require("../../core/middleware/authenticate");
const auth_validation_1 = require("./auth.validation");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const router = (0, express_1.Router)();
const authLimiter = (0, express_rate_limit_1.default)({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
router.post("/register", authLimiter, (_req, res) => res.status(403).json({ success: false, code: "REGISTRATION_DISABLED", message: "Fifty Taste is configured as a single restaurant system. Ask an administrator to create your staff account." }));
router.post("/login", authLimiter, (0, validate_1.validate)(auth_validation_1.loginSchema), (0, asyncHandler_1.asyncHandler)(controller.login));
router.post("/refresh", authLimiter, (0, validate_1.validate)(auth_validation_1.refreshSchema), (0, asyncHandler_1.asyncHandler)(controller.refresh));
router.post("/logout", (0, validate_1.validate)(auth_validation_1.refreshSchema), (0, asyncHandler_1.asyncHandler)(controller.logout));

router.post("/forgot-password", authLimiter, (0, validate_1.validate)(auth_validation_1.forgotSchema), (0, asyncHandler_1.asyncHandler)(controller.forgotPassword));
router.post("/reset-password", authLimiter, (0, validate_1.validate)(auth_validation_1.resetSchema), (0, asyncHandler_1.asyncHandler)(controller.resetPassword));
router.post("/verify-email", authLimiter, (0, validate_1.validate)(auth_validation_1.verifyEmailSchema), (0, asyncHandler_1.asyncHandler)(controller.verifyEmail));
router.post("/resend-verification", authenticate_1.authenticate, authLimiter, (0, asyncHandler_1.asyncHandler)(controller.resendVerification));
router.get("/me", authenticate_1.authenticate, (0, asyncHandler_1.asyncHandler)(controller.me));
exports.default = router;
