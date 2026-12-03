"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const tenant_model_1 = require("./tenant.model");
const AppError_1 = require("../../core/errors/AppError");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
router.get("/current", (0, tenantContext_1.requirePermission)("tenant.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const tenant = await tenant_model_1.Tenant.findOne({ _id: req.auth.tenantId, status: "active" });
    if (!tenant)
        throw new AppError_1.AppError(404, "Restaurant not found", "TENANT_NOT_FOUND");
    res.json({ success: true, message: "Restaurant retrieved", data: tenant, meta: { requestId: res.locals.requestId } });
}));
router.patch("/current", (0, tenantContext_1.requirePermission)("tenant.update", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const allowed = ["name", "contactEmail", "phone", "logoUrl", "timezone", "currency"];
    const update = {};
    for (const key of allowed)
        if (req.body[key] !== undefined)
            update[key] = req.body[key];
    const tenant = await tenant_model_1.Tenant.findOneAndUpdate({ _id: req.auth.tenantId }, { $set: update }, { new: true, runValidators: true });
    if (!tenant)
        throw new AppError_1.AppError(404, "Restaurant not found", "TENANT_NOT_FOUND");
    res.json({ success: true, message: "Restaurant updated", data: tenant, meta: { requestId: res.locals.requestId } });
}));
exports.default = router;
