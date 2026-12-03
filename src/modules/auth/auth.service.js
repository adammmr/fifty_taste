"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.register = register;
exports.login = login;
exports.switchContext = switchContext;
exports.refresh = refresh;
exports.logout = logout;
exports.forgotPassword = forgotPassword;
exports.resetPassword = resetPassword;
exports.verifyEmail = verifyEmail;
exports.resendVerification = resendVerification;
const argon2_1 = __importDefault(require("argon2"));
const mongoose_1 = __importDefault(require("mongoose"));
const user_model_1 = require("../users/user.model");
const tenant_model_1 = require("../tenants/tenant.model");
const membership_model_1 = require("../memberships/membership.model");
const role_model_1 = require("../roles/role.model");
const session_model_1 = require("./session.model");
const passwordReset_model_1 = require("./passwordReset.model");
const emailVerification_model_1 = require("./emailVerification.model");
const email_service_1 = require("../../infrastructure/email/email.service");
const AppError_1 = require("../../core/errors/AppError");
const env_1 = require("../../config/env");
const default_subscriptions_1 = require("../../jobs/default-subscriptions");
const tokens_1 = require("../../core/utils/tokens");
const ownerPermissions = ["*"];
const sessionExpiry = () => new Date(Date.now() + env_1.env.JWT_REFRESH_TTL_DAYS * 86400000);
async function issueSession(userId, reqMeta, tenant) {
    const refreshToken = (0, tokens_1.randomToken)();
    await session_model_1.Session.create({
        userId, tokenHash: (0, tokens_1.hashToken)(refreshToken), expiresAt: sessionExpiry(),
        userAgent: reqMeta.userAgent, ipAddress: reqMeta.ipAddress, tenantId: tenant?.tenantId
    });
    const accessToken = (0, tokens_1.signAccessToken)({
        sub: userId, tenantId: tenant?.tenantId, membershipId: tenant?.membershipId,
        roleId: tenant?.roleId, permissions: tenant?.permissions, branchIds: tenant?.branchIds, membershipType: tenant?.membershipType
    });
    return { accessToken, refreshToken, expiresIn: env_1.env.JWT_ACCESS_TTL };
}
async function register(input, meta) {
    const existing = await user_model_1.User.findOne({ email: input.email.toLowerCase() });
    if (existing)
        throw new AppError_1.AppError(409, "An account with this email already exists", "EMAIL_EXISTS");
    const session = await mongoose_1.default.startSession();
    let result;
    try {
        await session.withTransaction(async () => {
            const [user] = await user_model_1.User.create([{
                    firstName: input.firstName, lastName: input.lastName, email: input.email.toLowerCase(),
                    phone: input.phone, passwordHash: await argon2_1.default.hash(input.password)
                }], { session });
            const [tenant] = await tenant_model_1.Tenant.create([{
                    name: input.tenantName, slug: input.tenantSlug, contactEmail: input.email.toLowerCase()
                }], { session });
            const [role] = await role_model_1.Role.create([{
                    tenantId: tenant._id, name: "Owner", key: "owner", description: "Full tenant administration",
                    permissions: ownerPermissions, isSystem: true
                }], { session });
            const [membership] = await membership_model_1.Membership.create([{
                    userId: user._id, tenantId: tenant._id, roleId: role._id,
                    membershipType: "owner", status: "active", joinedAt: new Date()
                }], { session });
            result = {
                user: { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, emailVerified: user.emailVerified },
                tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug },
                membershipId: membership.id, roleId: role.id
            };
        });
    }
    finally {
        await session.endSession();
    }
    await (0, default_subscriptions_1.ensureTenantSubscription)(result.tenant.id);
    const verificationToken = (0, tokens_1.randomToken)();
    await emailVerification_model_1.EmailVerification.create({ userId: result.user.id, tokenHash: (0, tokens_1.hashToken)(verificationToken), expiresAt: new Date(Date.now() + env_1.env.EMAIL_VERIFICATION_TTL_HOURS * 3600000) });
    const verificationEmailSent = await (0, email_service_1.sendVerificationEmail)(input.email.toLowerCase(), input.firstName, verificationToken);
    const tokens = await issueSession(result.user.id, meta, {
        tenantId: result.tenant.id, membershipId: result.membershipId, roleId: result.roleId, permissions: ownerPermissions, branchIds: [], membershipType: "owner"
    });
    return { ...result, verificationEmailSent, ...tokens };
}
async function login(email, password, meta) {
    const user = await user_model_1.User.findOne({ email: email.toLowerCase() }).select("+passwordHash");
    if (!user || !(await argon2_1.default.verify(user.passwordHash, password)))
        throw new AppError_1.AppError(401, "Email or password is incorrect", "INVALID_CREDENTIALS");
    if (user.status !== "active")
        throw new AppError_1.AppError(403, "This account is not active", "ACCOUNT_INACTIVE");
    user.lastLoginAt = new Date();
    await user.save();
    const memberships = await membership_model_1.Membership.find({ userId: user._id, status: "active" }).populate("tenantId", "name slug status").populate("roleId", "name key permissions");
    const membership = memberships.find((m) => m.tenantId?.status === "active" && m.tenantId?.slug === env_1.env.RESTAURANT_SLUG);
    if (!membership || !membership.roleId)
        throw new AppError_1.AppError(403, "This account does not have access to Fifty Taste. Contact the restaurant administrator.", "RESTAURANT_ACCESS_REQUIRED");
    const context = {
        tenantId: membership.tenantId.id, tenantName: membership.tenantId.name, tenantSlug: membership.tenantId.slug,
        membershipId: membership.id, membershipType: membership.membershipType,
        branchIds: (membership.branchIds ?? []).map((id) => id.toString()),
        role: membership.roleId.key, permissions: membership.roleId.permissions ?? []
    };
    const tokens = await issueSession(user.id, meta, {
        tenantId: context.tenantId, membershipId: context.membershipId, roleId: membership.roleId.id,
        permissions: context.permissions, branchIds: context.branchIds, membershipType: context.membershipType
    });
    return {
        user: { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, emailVerified: user.emailVerified },
        context, contexts: [context], ...tokens
    };
}
async function switchContext(userId, tenantId, meta) {
    const membership = await membership_model_1.Membership.findOne({ userId, tenantId, status: "active" })
        .populate("tenantId", "status").populate("roleId", "permissions");
    if (!membership || membership.tenantId?.status !== "active")
        throw new AppError_1.AppError(403, "No active membership for this restaurant", "TENANT_ACCESS_DENIED");
    const permissions = membership.roleId?.permissions ?? [];
    return issueSession(userId, meta, {
        tenantId, membershipId: membership.id, roleId: membership.roleId.id, permissions, branchIds: membership.branchIds.map((id) => id.toString()), membershipType: membership.membershipType
    });
}
async function refresh(refreshToken, meta) {
    const tokenHash = (0, tokens_1.hashToken)(refreshToken);
    const old = await session_model_1.Session.findOne({ tokenHash, revokedAt: null });
    if (!old || old.expiresAt <= new Date())
        throw new AppError_1.AppError(401, "Refresh token is invalid or expired", "INVALID_REFRESH_TOKEN");
    old.revokedAt = new Date();
    await old.save();
    const membership = old.tenantId
        ? await membership_model_1.Membership.findOne({ userId: old.userId, tenantId: old.tenantId, status: "active" }).populate("roleId", "permissions").populate("tenantId", "status slug")
        : null;
    if (old.tenantId && (!membership || membership.tenantId?.status !== "active" || membership.tenantId?.slug !== env_1.env.RESTAURANT_SLUG)) {
        throw new AppError_1.AppError(403, "Tenant membership is no longer active", "TENANT_ACCESS_DENIED");
    }
    return issueSession(old.userId.toString(), meta, membership ? {
        tenantId: old.tenantId.toString(), membershipId: membership.id,
        roleId: membership.roleId.id, permissions: membership.roleId.permissions ?? [], branchIds: membership.branchIds.map((id) => id.toString()), membershipType: membership.membershipType
    } : undefined);
}
async function logout(refreshToken) {
    await session_model_1.Session.updateOne({ tokenHash: (0, tokens_1.hashToken)(refreshToken), revokedAt: null }, { $set: { revokedAt: new Date() } });
}
async function forgotPassword(email) {
    const user = await user_model_1.User.findOne({ email: email.toLowerCase() });
    // Always return the same outward response to avoid account enumeration.
    if (!user)
        return;
    const token = (0, tokens_1.randomToken)();
    await passwordReset_model_1.PasswordReset.create({
        userId: user._id, tokenHash: (0, tokens_1.hashToken)(token),
        expiresAt: new Date(Date.now() + env_1.env.PASSWORD_RESET_TTL_MINUTES * 60000)
    });
    await (0, email_service_1.sendPasswordResetEmail)(user.email, user.firstName, token);
}
async function resetPassword(token, password) {
    const reset = await passwordReset_model_1.PasswordReset.findOne({ tokenHash: (0, tokens_1.hashToken)(token), usedAt: null, expiresAt: { $gt: new Date() } });
    if (!reset)
        throw new AppError_1.AppError(400, "Password reset link is invalid or expired", "INVALID_RESET_TOKEN");
    const user = await user_model_1.User.findById(reset.userId);
    if (!user)
        throw new AppError_1.AppError(400, "Password reset link is invalid or expired", "INVALID_RESET_TOKEN");
    user.passwordHash = await argon2_1.default.hash(password);
    await user.save();
    reset.usedAt = new Date();
    await reset.save();
    await session_model_1.Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
}
async function verifyEmail(token) {
    const verification = await emailVerification_model_1.EmailVerification.findOne({ tokenHash: (0, tokens_1.hashToken)(token), usedAt: null, expiresAt: { $gt: new Date() } });
    if (!verification)
        throw new AppError_1.AppError(400, "Verification link is invalid or expired", "INVALID_VERIFICATION_TOKEN");
    const user = await user_model_1.User.findById(verification.userId);
    if (!user)
        throw new AppError_1.AppError(400, "Verification link is invalid or expired", "INVALID_VERIFICATION_TOKEN");
    user.emailVerified = true;
    await user.save();
    verification.usedAt = new Date();
    await verification.save();
    return { emailVerified: true };
}
async function resendVerification(userId) {
    const user = await user_model_1.User.findById(userId);
    if (!user)
        throw new AppError_1.AppError(404, "User not found", "USER_NOT_FOUND");
    if (user.emailVerified)
        throw new AppError_1.AppError(409, "Email is already verified", "EMAIL_ALREADY_VERIFIED");
    const token = (0, tokens_1.randomToken)();
    await emailVerification_model_1.EmailVerification.create({ userId, tokenHash: (0, tokens_1.hashToken)(token), expiresAt: new Date(Date.now() + env_1.env.EMAIL_VERIFICATION_TTL_HOURS * 3600000) });
    await (0, email_service_1.sendVerificationEmail)(user.email, user.firstName, token);
}
