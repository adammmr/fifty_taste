"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const validate_1 = require("../../core/middleware/validate");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const customerProfile_model_1 = require("./customerProfile.model");
const node_crypto_1 = require("node:crypto");
const user_model_1 = require("../users/user.model");
const router = (0, express_1.Router)();
const createSchema = zod_1.z.object({ body: zod_1.z.object({ userId: zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/), marketingConsent: zod_1.z.boolean().optional() }) });
const updateSchema = zod_1.z.object({ body: zod_1.z.object({ marketingConsent: zod_1.z.boolean().optional(), status: zod_1.z.enum(["active", "blocked"]).optional(), notes: zod_1.z.string().max(2000).optional(), loyaltyTier: zod_1.z.enum(["standard", "silver", "gold", "platinum"]).optional() }).refine(v => Object.keys(v).length > 0) });
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
router.get("/", (0, tenantContext_1.requirePermission)("customers.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const page = Math.max(1, Number(req.query.page) || 1), limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20)); const filter = { tenantId: req.auth.tenantId }; if (req.query.status)
    filter.status = req.query.status; if (req.query.q) {
    const term = String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const users = await user_model_1.User.find({ $or: [{ firstName: new RegExp(term, "i") }, { lastName: new RegExp(term, "i") }, { email: new RegExp(term, "i") }] }).select("_id");
    filter.userId = { $in: users.map(u => u._id) };
} const [items, total] = await Promise.all([customerProfile_model_1.CustomerProfile.find(filter).populate("userId", "firstName lastName email phone avatar").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), customerProfile_model_1.CustomerProfile.countDocuments(filter)]); res.json({ success: true, message: "Customers retrieved", data: items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }, meta: { requestId: res.locals.requestId } }); }));
router.post("/", (0, tenantContext_1.requirePermission)("customers.create", "*"), (0, validate_1.validate)(createSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const user = await user_model_1.User.findById(req.body.userId); if (!user)
    throw new AppError_1.AppError(404, "User not found", "USER_NOT_FOUND"); const customerNumber = `FT-${Date.now().toString(36).toUpperCase()}-${(0, node_crypto_1.randomBytes)(3).toString("hex").toUpperCase()}`; const profile = await customerProfile_model_1.CustomerProfile.create({ tenantId: req.auth.tenantId, userId: user._id, customerNumber, marketingConsent: req.body.marketingConsent ?? false }); res.status(201).json({ success: true, message: "Customer profile created", data: profile, meta: { requestId: res.locals.requestId } }); }));
router.get("/:customerId", (0, tenantContext_1.requirePermission)("customers.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const profile = await customerProfile_model_1.CustomerProfile.findOne({ _id: req.params.customerId, tenantId: req.auth.tenantId }).populate("userId", "firstName lastName email phone avatar"); if (!profile)
    throw new AppError_1.AppError(404, "Customer not found", "CUSTOMER_NOT_FOUND"); res.json({ success: true, message: "Customer retrieved", data: profile, meta: { requestId: res.locals.requestId } }); }));
router.patch("/:customerId", (0, tenantContext_1.requirePermission)("customers.update", "*"), (0, validate_1.validate)(updateSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const profile = await customerProfile_model_1.CustomerProfile.findOneAndUpdate({ _id: req.params.customerId, tenantId: req.auth.tenantId }, { $set: req.body }, { new: true, runValidators: true }).populate("userId", "firstName lastName email phone avatar"); if (!profile)
    throw new AppError_1.AppError(404, "Customer not found", "CUSTOMER_NOT_FOUND"); res.json({ success: true, message: "Customer updated", data: profile, meta: { requestId: res.locals.requestId } }); }));
exports.default = router;
