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
Object.defineProperty(exports, "__esModule", { value: true });
exports.register = register;
exports.login = login;
exports.switchContext = switchContext;
exports.refresh = refresh;
exports.logout = logout;
exports.forgotPassword = forgotPassword;
exports.resetPassword = resetPassword;
exports.me = me;
exports.verifyEmail = verifyEmail;
exports.resendVerification = resendVerification;
const service = __importStar(require("./auth.service"));
const meta = (req) => ({ userAgent: req.get("user-agent"), ipAddress: req.ip });
const ok = (res, message, data, status = 200) => res.status(status).json({ success: true, message, data, meta: { requestId: res.locals.requestId } });
async function register(req, res) {
    return ok(res, "Restaurant account created", await service.register(req.body, meta(req)), 201);
}
async function login(req, res) {
    return ok(res, "Signed in successfully", await service.login(req.body.email, req.body.password, meta(req)));
}
async function switchContext(req, res) {
    return ok(res, "Restaurant context switched", await service.switchContext(req.auth.userId, req.body.tenantId, meta(req)));
}
async function refresh(req, res) {
    return ok(res, "Session refreshed", await service.refresh(req.body.refreshToken, meta(req)));
}
async function logout(req, res) {
    await service.logout(req.body.refreshToken);
    return ok(res, "Signed out successfully", null);
}
async function forgotPassword(req, res) {
    await service.forgotPassword(req.body.email);
    return ok(res, "If an account exists, password recovery instructions will be sent", null);
}
async function resetPassword(req, res) {
    await service.resetPassword(req.body.token, req.body.password);
    return ok(res, "Password updated. Please sign in again.", null);
}
async function me(req, res) {
    const { User } = await Promise.resolve().then(() => __importStar(require("../users/user.model")));
    const user = await User.findById(req.auth.userId).select("firstName lastName email phone emailVerified status avatar lastLoginAt");
    return ok(res, "Current user retrieved", { user, context: req.auth });
}
async function verifyEmail(req, res) {
    return ok(res, "Email address verified", await service.verifyEmail(req.body.token));
}
async function resendVerification(req, res) {
    await service.resendVerification(req.auth.userId);
    return ok(res, "If verification is still required, a new email has been sent", null);
}
