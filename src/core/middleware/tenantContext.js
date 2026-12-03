"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requirePermission = exports.requireTenantContext = void 0;
const AppError_1 = require("../errors/AppError");
const membership_model_1 = require("../../modules/memberships/membership.model");
const env_1 = require("../../config/env");
/**
 * Re-check membership on every tenant-scoped request. This makes suspension,
 * revocation, tenant closure and permission changes effective immediately,
 * rather than waiting for an access token to expire.
 */
const requireTenantContext = (req, _res, next) => {
    if (!req.auth?.tenantId || !req.auth.membershipId) {
        return next(new AppError_1.AppError(403, "Select an authorised restaurant context first", "TENANT_CONTEXT_REQUIRED"));
    }
    void membership_model_1.Membership.findOne({
        _id: req.auth.membershipId,
        userId: req.auth.userId,
        tenantId: req.auth.tenantId,
        status: "active"
    }).populate("tenantId", "status slug").populate("roleId", "permissions")
        .then((membership) => {
        if (!membership || membership.tenantId?.status !== "active" || membership.tenantId?.slug !== env_1.env.RESTAURANT_SLUG || !membership.roleId) {
            return next(new AppError_1.AppError(403, "Your restaurant membership is no longer active", "TENANT_ACCESS_REVOKED"));
        }
        req.auth.roleId = membership.roleId.id;
        req.auth.permissions = membership.roleId.permissions ?? [];
        req.auth.branchIds = (membership.branchIds ?? []).map((id) => id.toString());
        req.auth.membershipType = membership.membershipType;
        next();
    })
        .catch(next);
};
exports.requireTenantContext = requireTenantContext;
const requirePermission = (...required) => (req, _res, next) => {
    const permissions = req.auth?.permissions ?? [];
    if (permissions.includes("*") || required.some(p => permissions.includes(p)))
        return next();
    next(new AppError_1.AppError(403, "You do not have permission to perform this action", "INSUFFICIENT_PERMISSION"));
};
exports.requirePermission = requirePermission;
