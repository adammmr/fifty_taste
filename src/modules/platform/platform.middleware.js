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
exports.platformAuth = void 0;
exports.writePlatformAudit = writePlatformAudit;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../../config/env");
const AppError_1 = require("../../core/errors/AppError");
const platform_model_1 = require("./platform.model");
const platformAuth = async (req, _res, next) => {
    try {
        const header = req.header("authorization");
        if (!header?.startsWith("Bearer "))
            throw new AppError_1.AppError(401, "Platform administrator authentication required", "PLATFORM_UNAUTHENTICATED");
        const payload = jsonwebtoken_1.default.verify(header.slice(7), (env_1.env.PLATFORM_JWT_SECRET ?? env_1.env.JWT_ACCESS_SECRET));
        if (payload.kind !== "platform_admin" || !payload.sub)
            throw new AppError_1.AppError(401, "Invalid platform administrator token", "INVALID_PLATFORM_TOKEN");
        const admin = await platform_model_1.PlatformAdmin.findOne({ _id: payload.sub, status: "active" }).select("_id email name status");
        if (!admin)
            throw new AppError_1.AppError(403, "Platform administrator access is disabled", "PLATFORM_ACCESS_DISABLED");
        req.platformAdmin = { id: admin.id, email: admin.email, name: admin.name };
        next();
    }
    catch (error) {
        next(error instanceof AppError_1.AppError ? error : new AppError_1.AppError(401, "Invalid or expired platform token", "INVALID_PLATFORM_TOKEN"));
    }
};
exports.platformAuth = platformAuth;
async function writePlatformAudit(input) {
    const { PlatformAudit } = await Promise.resolve().then(() => __importStar(require("./platform.model")));
    await PlatformAudit.create(input);
}
