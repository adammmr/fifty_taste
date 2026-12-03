"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireCustomer = void 0;
const AppError_1 = require("../errors/AppError");
const authenticate_1 = require("./authenticate");
const customerProfile_model_1 = require("../../modules/customers/customerProfile.model");
const tenant_model_1 = require("../../modules/tenants/tenant.model");
const env_1 = require("../../config/env");
const requireCustomer = (req, res, next) => {
    (0, authenticate_1.authenticate)(req, res, (error) => {
        if (error)
            return next(error);
        if (!req.auth?.customerId || req.auth.membershipType !== "customer" || !req.auth.tenantId) {
            return next(new AppError_1.AppError(403, "A customer account is required", "CUSTOMER_ACCOUNT_REQUIRED"));
        }
        tenant_model_1.Tenant.findOne({ _id: req.auth.tenantId, slug: env_1.env.RESTAURANT_SLUG, status: "active" }).select("_id").lean()
            .then(tenant => tenant ? customerProfile_model_1.CustomerProfile.findOne({ _id: req.auth.customerId, tenantId: req.auth.tenantId, userId: req.auth.userId, status: "active" }) : null)
            .then(profile => profile ? next() : next(new AppError_1.AppError(403, "Customer profile is unavailable", "CUSTOMER_PROFILE_INACTIVE")))
            .catch(next);
    });
};
exports.requireCustomer = requireCustomer;
