"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const validate_1 = require("../../core/middleware/validate");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const membership_model_1 = require("./membership.model");
const invitation_model_1 = require("./invitation.model");
const role_model_1 = require("../roles/role.model");
const tenant_model_1 = require("../tenants/tenant.model");
const user_model_1 = require("../users/user.model");
const branch_model_1 = require("../branches/branch.model");
const tokens_1 = require("../../core/utils/tokens");
const email_service_1 = require("../../infrastructure/email/email.service");
const router = (0, express_1.Router)();
const inviteSchema = zod_1.z.object({ body: zod_1.z.object({ email: zod_1.z.string().email(), roleId: zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/), branchIds: zod_1.z.array(zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/)).default([]) }) });
const updateSchema = zod_1.z.object({ body: zod_1.z.object({ roleId: zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/).optional(), branchIds: zod_1.z.array(zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/)).optional(), status: zod_1.z.enum(["active", "suspended", "revoked"]).optional() }).refine(v => Object.keys(v).length > 0) });
router.use(authenticate_1.authenticate);
router.post("/invitations", tenantContext_1.requireTenantContext, (0, tenantContext_1.requirePermission)("staff.invite", "*"), (0, validate_1.validate)(inviteSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const email = req.body.email.toLowerCase();
    const role = await role_model_1.Role.findOne({ _id: req.body.roleId, tenantId: req.auth.tenantId });
    if (!role)
        throw new AppError_1.AppError(404, "Role not found for this restaurant", "ROLE_NOT_FOUND");
    if (role.key === "owner")
        throw new AppError_1.AppError(403, "The owner role cannot be assigned through staff invitations", "OWNER_ROLE_PROTECTED");
    if (req.body.branchIds.length && await branch_model_1.Branch.countDocuments({ _id: { $in: req.body.branchIds }, tenantId: req.auth.tenantId }) !== req.body.branchIds.length)
        throw new AppError_1.AppError(400, "One or more branches are invalid", "INVALID_BRANCH_ASSIGNMENT");
    const existingUser = await user_model_1.User.findOne({ email });
    if (existingUser && await membership_model_1.Membership.exists({ userId: existingUser._id, tenantId: req.auth.tenantId, status: { $in: ["active", "pending"] } }))
        throw new AppError_1.AppError(409, "This user already has a membership", "MEMBERSHIP_EXISTS");
    await invitation_model_1.Invitation.updateMany({ tenantId: req.auth.tenantId, email, acceptedAt: null, revokedAt: null }, { $set: { revokedAt: new Date() } });
    const token = (0, tokens_1.randomToken)();
    const invitation = await invitation_model_1.Invitation.create({ tenantId: req.auth.tenantId, email, roleId: role._id, branchIds: req.body.branchIds, invitedBy: req.auth.userId, tokenHash: (0, tokens_1.hashToken)(token), expiresAt: new Date(Date.now() + 7 * 86400000) });
    const tenant = await tenant_model_1.Tenant.findById(req.auth.tenantId).select("name");
    const inviter = await user_model_1.User.findById(req.auth.userId).select("firstName lastName");
    const delivered = await (0, email_service_1.sendStaffInvitationEmail)(email, tenant?.name ?? "a restaurant", `${inviter?.firstName ?? "A team member"} ${inviter?.lastName ?? ""}`.trim(), token);
    res.status(201).json({ success: true, message: delivered ? "Invitation sent" : "Invitation created; SMTP delivery is not configured", data: { id: invitation.id, email, expiresAt: invitation.expiresAt, emailDelivered: delivered }, meta: { requestId: res.locals.requestId } });
}));
router.post("/invitations/accept", (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ token: zod_1.z.string().min(40) }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const invite = await invitation_model_1.Invitation.findOne({ tokenHash: (0, tokens_1.hashToken)(req.body.token), acceptedAt: null, revokedAt: null, expiresAt: { $gt: new Date() } });
    if (!invite)
        throw new AppError_1.AppError(400, "Invitation is invalid, expired or already used", "INVALID_INVITATION");
    const user = await user_model_1.User.findById(req.auth.userId);
    if (!user || user.email.toLowerCase() !== invite.email)
        throw new AppError_1.AppError(403, "Sign in with the email address that received this invitation", "INVITATION_EMAIL_MISMATCH");
    const role = await role_model_1.Role.findOne({ _id: invite.roleId, tenantId: invite.tenantId });
    if (!role)
        throw new AppError_1.AppError(400, "The invited role is no longer available", "INVITATION_ROLE_UNAVAILABLE");
    const membership = await membership_model_1.Membership.findOneAndUpdate({ userId: user._id, tenantId: invite.tenantId }, { $set: { roleId: role._id, branchIds: invite.branchIds, membershipType: "staff", status: "active", joinedAt: new Date() } }, { new: true, upsert: true, setDefaultsOnInsert: true });
    invite.acceptedAt = new Date();
    await invite.save();
    res.json({ success: true, message: "Invitation accepted", data: membership, meta: { requestId: res.locals.requestId } });
}));
router.get("/", tenantContext_1.requireTenantContext, (0, tenantContext_1.requirePermission)("staff.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1), limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const filter = { tenantId: req.auth.tenantId };
    if (req.query.status)
        filter.status = req.query.status;
    const [items, total] = await Promise.all([membership_model_1.Membership.find(filter).populate("userId", "firstName lastName email phone avatar").populate("roleId", "name key permissions").populate("branchIds", "name code").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), membership_model_1.Membership.countDocuments(filter)]);
    res.json({ success: true, message: "Staff memberships retrieved", data: items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }, meta: { requestId: res.locals.requestId } });
}));
router.patch("/:membershipId", tenantContext_1.requireTenantContext, (0, tenantContext_1.requirePermission)("staff.update", "*"), (0, validate_1.validate)(updateSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const membership = await membership_model_1.Membership.findOne({ _id: req.params.membershipId, tenantId: req.auth.tenantId });
    if (!membership)
        throw new AppError_1.AppError(404, "Membership not found", "MEMBERSHIP_NOT_FOUND");
    if (membership.membershipType === "owner" && req.body.status && req.body.status !== "active")
        throw new AppError_1.AppError(403, "Owner membership cannot be suspended or revoked here", "OWNER_PROTECTED");
    if (req.body.roleId) {
        const role = await role_model_1.Role.findOne({ _id: req.body.roleId, tenantId: req.auth.tenantId });
        if (!role)
            throw new AppError_1.AppError(404, "Role not found", "ROLE_NOT_FOUND");
        if (role.key === "owner")
            throw new AppError_1.AppError(403, "The owner role cannot be assigned to staff memberships", "OWNER_ROLE_PROTECTED");
        membership.roleId = role._id;
    }
    if (req.body.branchIds) {
        if (req.body.branchIds.length && await branch_model_1.Branch.countDocuments({ _id: { $in: req.body.branchIds }, tenantId: req.auth.tenantId }) !== req.body.branchIds.length)
            throw new AppError_1.AppError(400, "Invalid branch assignment", "INVALID_BRANCH_ASSIGNMENT");
        membership.branchIds = req.body.branchIds;
    }
    if (req.body.status)
        membership.status = req.body.status;
    await membership.save();
    res.json({ success: true, message: "Membership updated", data: membership, meta: { requestId: res.locals.requestId } });
}));
exports.default = router;
