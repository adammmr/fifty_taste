"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = void 0;
const AppError_1 = require("../errors/AppError");
const tokens_1 = require("../utils/tokens");
const authenticate = (req, _res, next) => {
    const header = req.header("authorization");
    if (!header?.startsWith("Bearer "))
        return next(new AppError_1.AppError(401, "Authentication required", "UNAUTHENTICATED"));
    try {
        const payload = (0, tokens_1.verifyAccessToken)(header.slice(7));
        req.auth = {
            userId: payload.sub,
            customerId: payload.customerId,
            tenantId: payload.tenantId,
            membershipId: payload.membershipId,
            roleId: payload.roleId,
            permissions: payload.permissions ?? [],
            branchIds: payload.branchIds ?? [],
            membershipType: payload.membershipType
        };
        next();
    }
    catch {
        next(new AppError_1.AppError(401, "Invalid or expired access token", "INVALID_TOKEN"));
    }
};
exports.authenticate = authenticate;
