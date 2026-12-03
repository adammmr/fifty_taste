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
const express_1 = require("express");
const zod_1 = require("zod");
const role_model_1 = require("./role.model");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const validate_1 = require("../../core/middleware/validate");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const router = (0, express_1.Router)();
const roleSchema = zod_1.z.object({ body: zod_1.z.object({
        name: zod_1.z.string().trim().min(2).max(80), key: zod_1.z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_-]*$/).max(50),
        description: zod_1.z.string().max(300).optional(), permissions: zod_1.z.array(zod_1.z.string().min(2).max(100)).max(100).default([]).refine(items => !items.includes("*"), "Wildcard permission is reserved for the tenant owner")
    }) });
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
router.get("/", (0, tenantContext_1.requirePermission)("roles.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const roles = await role_model_1.Role.find({ tenantId: req.auth.tenantId }).sort({ isSystem: -1, name: 1 });
    res.json({ success: true, message: "Roles retrieved", data: roles, meta: { requestId: res.locals.requestId } });
}));
router.post("/", (0, tenantContext_1.requirePermission)("roles.create", "*"), (0, validate_1.validate)(roleSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const role = await role_model_1.Role.create({ ...req.body, tenantId: req.auth.tenantId, isSystem: false });
    res.status(201).json({ success: true, message: "Role created", data: role, meta: { requestId: res.locals.requestId } });
}));
router.patch("/:roleId", (0, tenantContext_1.requirePermission)("roles.update", "*"), (0, validate_1.validate)(roleSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const role = await role_model_1.Role.findOne({ _id: req.params.roleId, tenantId: req.auth.tenantId });
    if (!role)
        throw new AppError_1.AppError(404, "Role not found", "ROLE_NOT_FOUND");
    if (role.isSystem && role.key === "owner")
        throw new AppError_1.AppError(403, "The owner role cannot be modified", "SYSTEM_ROLE_PROTECTED");
    role.name = req.body.name;
    role.description = req.body.description;
    role.permissions = req.body.permissions;
    await role.save();
    res.json({ success: true, message: "Role updated", data: role, meta: { requestId: res.locals.requestId } });
}));
router.delete("/:roleId", (0, tenantContext_1.requirePermission)("roles.delete", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const role = await role_model_1.Role.findOne({ _id: req.params.roleId, tenantId: req.auth.tenantId });
    if (!role)
        throw new AppError_1.AppError(404, "Role not found", "ROLE_NOT_FOUND");
    if (role.isSystem)
        throw new AppError_1.AppError(403, "System roles cannot be deleted", "SYSTEM_ROLE_PROTECTED");
    const { Membership } = await Promise.resolve().then(() => __importStar(require("../memberships/membership.model")));
    if (await Membership.exists({ tenantId: req.auth.tenantId, roleId: role._id, status: { $in: ["active", "pending"] } }))
        throw new AppError_1.AppError(409, "Role is assigned to active or pending staff", "ROLE_IN_USE");
    await role.deleteOne();
    res.json({ success: true, message: "Role deleted", data: null, meta: { requestId: res.locals.requestId } });
}));
exports.default = router;
