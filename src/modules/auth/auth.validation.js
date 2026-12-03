"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyEmailSchema = exports.resetSchema = exports.forgotSchema = exports.refreshSchema = exports.switchContextSchema = exports.loginSchema = exports.registerSchema = void 0;
const zod_1 = require("zod");
const password = zod_1.z.string().min(12).max(128).regex(/[A-Z]/, "Password must contain an uppercase letter").regex(/[a-z]/, "Password must contain a lowercase letter").regex(/[0-9]/, "Password must contain a number");
exports.registerSchema = zod_1.z.object({ body: zod_1.z.object({
        firstName: zod_1.z.string().trim().min(1).max(80),
        lastName: zod_1.z.string().trim().min(1).max(80),
        email: zod_1.z.string().email().max(254),
        phone: zod_1.z.string().trim().min(7).max(24).optional(),
        password,
        tenantName: zod_1.z.string().trim().min(2).max(120),
        tenantSlug: zod_1.z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(3).max(50)
    }) });
exports.loginSchema = zod_1.z.object({ body: zod_1.z.object({
        email: zod_1.z.string().email(),
        password: zod_1.z.string().min(1).max(128)
    }) });
exports.switchContextSchema = zod_1.z.object({ body: zod_1.z.object({
        tenantId: zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/)
    }) });
exports.refreshSchema = zod_1.z.object({ body: zod_1.z.object({ refreshToken: zod_1.z.string().min(40) }) });
exports.forgotSchema = zod_1.z.object({ body: zod_1.z.object({ email: zod_1.z.string().email() }) });
exports.resetSchema = zod_1.z.object({ body: zod_1.z.object({ token: zod_1.z.string().min(40), password }) });
exports.verifyEmailSchema = zod_1.z.object({ body: zod_1.z.object({ token: zod_1.z.string().min(40) }) });
