"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const node_crypto_1 = require("node:crypto");
const argon2_1 = __importDefault(require("argon2"));
const zod_1 = require("zod");
const user_model_1 = require("../users/user.model");
const tenant_model_1 = require("../tenants/tenant.model");
const branch_model_1 = require("../branches/branch.model");
const customerProfile_model_1 = require("../customers/customerProfile.model");
const portal_model_1 = require("./portal.model");
const menu_model_1 = require("../menu/menu.model");
const order_model_1 = require("../orders/order.model");
const promotion_model_1 = require("../promotions/promotion.model");
const reservation_model_1 = require("../reservations/reservation.model");
const payment_model_1 = require("../payments/payment.model");
const loyalty_model_1 = require("./loyalty.model");
const email_service_1 = require("../../infrastructure/email/email.service");
const emailVerification_model_1 = require("../auth/emailVerification.model");
const session_model_1 = require("../auth/session.model");
const email_service_2 = require("../../infrastructure/email/email.service");
const tokens_1 = require("../../core/utils/tokens");
const env_1 = require("../../config/env");
const customerAuth_1 = require("../../core/middleware/customerAuth");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const socket_1 = require("../../infrastructure/realtime/socket");
const r = (0, express_1.Router)();
function configuredSlug(value) { const parsed = slug.parse(value); if (parsed !== env_1.env.RESTAURANT_SLUG) throw new AppError_1.AppError(404, "Restaurant not found", "STOREFRONT_NOT_FOUND"); return parsed; }
const customerAuthLimiter = (0, express_rate_limit_1.default)({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { success: false, message: "Too many authentication attempts. Please try again later." } });
const slug = zod_1.z.string().regex(/^[a-z0-9-]{2,80}$/);
const oid = zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/);
async function issueCustomerSession(userId, tenantId, customerId, meta = {}) {
    const refreshToken = (0, tokens_1.randomToken)();
    await session_model_1.Session.create({ userId, tenantId, tokenHash: (0, tokens_1.hashToken)(refreshToken), expiresAt: new Date(Date.now() + env_1.env.JWT_REFRESH_TTL_DAYS * 86400000), userAgent: meta.userAgent, ipAddress: meta.ipAddress });
    return { accessToken: (0, tokens_1.signAccessToken)({ sub: userId, tenantId, customerId, membershipType: "customer", permissions: [] }), refreshToken, expiresIn: env_1.env.JWT_ACCESS_TTL };
}
r.post("/:slug/register", customerAuthLimiter, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const b = zod_1.z.object({ firstName: zod_1.z.string().min(1).max(80), lastName: zod_1.z.string().min(1).max(80), email: zod_1.z.string().email(), phone: zod_1.z.string().min(7).max(30).optional(), password: zod_1.z.string().min(10).max(128) }).parse(req.body);
    const tenant = await tenant_model_1.Tenant.findOne({ slug: configuredSlug(req.params.slug), status: "active" }).lean();
    if (!tenant)
        throw new AppError_1.AppError(404, "Restaurant not found", "STOREFRONT_NOT_FOUND");
    let user = await user_model_1.User.findOne({ email: b.email.toLowerCase() }).select("+passwordHash");
    if (user) {
        if (!(await argon2_1.default.verify(user.passwordHash, b.password)))
            throw new AppError_1.AppError(409, "An account with this email already exists. Sign in with its existing password.", "EMAIL_EXISTS");
        if (user.status !== "active")
            throw new AppError_1.AppError(403, "This account is not active", "ACCOUNT_INACTIVE");
        const existingProfile = await customerProfile_model_1.CustomerProfile.findOne({ tenantId: tenant._id, userId: user._id });
        if (existingProfile)
            throw new AppError_1.AppError(409, "You already have a customer account with this restaurant", "CUSTOMER_PROFILE_EXISTS");
    }
    else {
        user = await user_model_1.User.create({ firstName: b.firstName, lastName: b.lastName, email: b.email.toLowerCase(), phone: b.phone, passwordHash: await argon2_1.default.hash(b.password) });
    }
    const customerNumber = `C-${Date.now().toString(36).toUpperCase()}-${(0, node_crypto_1.randomBytes)(3).toString("hex").toUpperCase()}`;
    const profile = await customerProfile_model_1.CustomerProfile.create({ tenantId: tenant._id, userId: user._id, customerNumber });
    let verificationEmailSent = false;
    if (!user.emailVerified) {
        const verificationToken = (0, tokens_1.randomToken)();
        await emailVerification_model_1.EmailVerification.create({ userId: user._id, tokenHash: (0, tokens_1.hashToken)(verificationToken), expiresAt: new Date(Date.now() + 24 * 3600000) });
        verificationEmailSent = await (0, email_service_2.sendVerificationEmail)(user.email, user.firstName, verificationToken);
    }
    res.status(201).json({ success: true, message: "Customer account created", data: { user: { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, emailVerified: user.emailVerified }, customer: profile, ...(await issueCustomerSession(user.id, String(tenant._id), profile.id, { userAgent: req.get("user-agent"), ipAddress: req.ip })), verificationEmailSent } });
}));
r.post("/:slug/login", customerAuthLimiter, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const b = zod_1.z.object({ email: zod_1.z.string().email(), password: zod_1.z.string().min(1) }).parse(req.body);
    const tenant = await tenant_model_1.Tenant.findOne({ slug: configuredSlug(req.params.slug), status: "active" }).select("_id").lean();
    if (!tenant)
        throw new AppError_1.AppError(404, "Restaurant not found", "STOREFRONT_NOT_FOUND");
    const user = await user_model_1.User.findOne({ email: b.email.toLowerCase() }).select("+passwordHash");
    if (!user || !(await argon2_1.default.verify(user.passwordHash, b.password)) || user.status !== "active")
        throw new AppError_1.AppError(401, "Email or password is incorrect", "INVALID_CREDENTIALS");
    const profile = await customerProfile_model_1.CustomerProfile.findOne({ tenantId: tenant._id, userId: user._id, status: "active" });
    if (!profile)
        throw new AppError_1.AppError(403, "You do not have a customer account with this restaurant", "CUSTOMER_PROFILE_NOT_FOUND");
    res.json({ success: true, data: { user: { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, emailVerified: user.emailVerified }, customer: profile, ...(await issueCustomerSession(user.id, String(tenant._id), profile.id, { userAgent: req.get("user-agent"), ipAddress: req.ip })) } });
}));
r.post("/:slug/refresh", customerAuthLimiter, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const b = zod_1.z.object({ refreshToken: zod_1.z.string().min(20) }).parse(req.body);
    const tenant = await tenant_model_1.Tenant.findOne({ slug: configuredSlug(req.params.slug), status: "active" }).select("_id").lean();
    if (!tenant)
        throw new AppError_1.AppError(401, "Invalid refresh token", "INVALID_REFRESH_TOKEN");
    const old = await session_model_1.Session.findOne({ userId: { $exists: true }, tenantId: tenant._id, tokenHash: (0, tokens_1.hashToken)(b.refreshToken), revokedAt: null, expiresAt: { $gt: new Date() } });
    if (!old)
        throw new AppError_1.AppError(401, "Invalid refresh token", "INVALID_REFRESH_TOKEN");
    const profile = await customerProfile_model_1.CustomerProfile.findOne({ tenantId: tenant._id, userId: old.userId, status: "active" });
    if (!profile)
        throw new AppError_1.AppError(401, "Customer account is unavailable", "CUSTOMER_PROFILE_INACTIVE");
    old.revokedAt = new Date();
    await old.save();
    const tokens = await issueCustomerSession(String(old.userId), String(tenant._id), profile.id, { userAgent: req.get("user-agent"), ipAddress: req.ip });
    res.json({ success: true, data: tokens });
}));
r.post("/:slug/logout", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const b = zod_1.z.object({ refreshToken: zod_1.z.string().min(20) }).parse(req.body); await session_model_1.Session.updateOne({ tokenHash: (0, tokens_1.hashToken)(b.refreshToken), tenantId: await tenant_model_1.Tenant.findOne({ slug: configuredSlug(req.params.slug) }).select("_id").then((t) => t?._id), revokedAt: null }, { $set: { revokedAt: new Date() } }); res.json({ success: true, message: "Signed out" }); }));
r.use(customerAuth_1.requireCustomer);
r.get("/me", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const profile = await customerProfile_model_1.CustomerProfile.findOne({ _id: req.auth.customerId, tenantId: req.auth.tenantId }).populate("userId", "firstName lastName email phone avatar");
    res.json({ success: true, data: profile });
}));
r.patch("/me", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const b = zod_1.z.object({ firstName: zod_1.z.string().min(1).max(80).optional(), lastName: zod_1.z.string().min(1).max(80).optional(), phone: zod_1.z.string().min(7).max(30).optional(), marketingConsent: zod_1.z.boolean().optional() }).refine(x => Object.keys(x).length > 0).parse(req.body);
    const profile = await customerProfile_model_1.CustomerProfile.findOne({ _id: req.auth.customerId, tenantId: req.auth.tenantId });
    const user = await user_model_1.User.findById(req.auth.userId);
    if (b.firstName)
        user.firstName = b.firstName;
    if (b.lastName)
        user.lastName = b.lastName;
    if (b.phone)
        user.phone = b.phone;
    await user.save();
    if (b.marketingConsent !== undefined)
        profile.marketingConsent = b.marketingConsent;
    await profile.save();
    res.json({ success: true, data: { user: { firstName: user.firstName, lastName: user.lastName, email: user.email, phone: user.phone }, customer: profile } });
}));
r.get("/addresses", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const p = await customerProfile_model_1.CustomerProfile.findOne({ _id: req.auth.customerId, tenantId: req.auth.tenantId }).select("addresses").lean(); res.json({ success: true, data: p.addresses }); }));
r.post("/addresses", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const b = zod_1.z.object({ label: zod_1.z.string().max(40).optional(), recipientName: zod_1.z.string().max(120).optional(), phone: zod_1.z.string().min(7).max(30), street: zod_1.z.string().min(3).max(200), city: zod_1.z.string().min(2).max(100), state: zod_1.z.string().min(2).max(100), postalCode: zod_1.z.string().max(20).optional(), country: zod_1.z.string().max(80).optional(), isDefault: zod_1.z.boolean().optional() }).parse(req.body);
    const p = await customerProfile_model_1.CustomerProfile.findOne({ _id: req.auth.customerId, tenantId: req.auth.tenantId });
    if (b.isDefault)
        p.addresses.forEach((a) => a.isDefault = false);
    if (!p.addresses.length)
        b.isDefault = true;
    p.addresses.push(b);
    await p.save();
    res.status(201).json({ success: true, data: p.addresses });
}));
r.patch("/addresses/:addressId", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const b = zod_1.z.object({ label: zod_1.z.string().max(40).optional(), recipientName: zod_1.z.string().max(120).optional(), phone: zod_1.z.string().min(7).max(30).optional(), street: zod_1.z.string().min(3).max(200).optional(), city: zod_1.z.string().min(2).max(100).optional(), state: zod_1.z.string().min(2).max(100).optional(), postalCode: zod_1.z.string().max(20).optional(), country: zod_1.z.string().max(80).optional(), isDefault: zod_1.z.boolean().optional() }).parse(req.body);
    const p = await customerProfile_model_1.CustomerProfile.findOne({ _id: req.auth.customerId, tenantId: req.auth.tenantId });
    const address = p.addresses.id(req.params.addressId);
    if (!address)
        throw new AppError_1.AppError(404, "Address not found", "ADDRESS_NOT_FOUND");
    if (b.isDefault)
        p.addresses.forEach((a) => a.isDefault = false);
    Object.assign(address, b);
    await p.save();
    res.json({ success: true, data: p.addresses });
}));
r.delete("/addresses/:addressId", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const p = await customerProfile_model_1.CustomerProfile.findOne({ _id: req.auth.customerId, tenantId: req.auth.tenantId }); const a = p.addresses.id(req.params.addressId); if (!a)
    throw new AppError_1.AppError(404, "Address not found", "ADDRESS_NOT_FOUND"); a.deleteOne(); if (p.addresses.length && !p.addresses.some((x) => x.isDefault))
    p.addresses[0].isDefault = true; await p.save(); res.json({ success: true, data: p.addresses }); }));
r.get("/cart", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const cart = await portal_model_1.CustomerCart.findOne({ tenantId: req.auth.tenantId, customerId: req.auth.customerId }).populate("branchId", "name code").lean(); res.json({ success: true, data: cart }); }));
r.put("/cart", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const b = zod_1.z.object({ branchId: oid, items: zod_1.z.array(zod_1.z.object({ productId: oid, quantity: zod_1.z.number().int().min(1).max(30), modifierOptionIds: zod_1.z.array(oid).optional(), notes: zod_1.z.string().max(500).optional() })).max(50), promoCode: zod_1.z.string().max(40).optional() }).parse(req.body);
    const branch = await branch_model_1.Branch.findOne({ _id: b.branchId, tenantId: req.auth.tenantId, status: "active" });
    if (!branch)
        throw new AppError_1.AppError(400, "Invalid branch", "INVALID_BRANCH");
    const cart = await portal_model_1.CustomerCart.findOneAndUpdate({ tenantId: req.auth.tenantId, customerId: req.auth.customerId }, { $set: { branchId: b.branchId, items: b.items, promoCode: b.promoCode?.toUpperCase() } }, { upsert: true, new: true, setDefaultsOnInsert: true });
    res.json({ success: true, data: cart });
}));
r.post("/cart/promo", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const b = zod_1.z.object({ code: zod_1.z.string().min(2).max(40) }).parse(req.body);
    const cart = await portal_model_1.CustomerCart.findOne({ tenantId: req.auth.tenantId, customerId: req.auth.customerId });
    if (!cart)
        throw new AppError_1.AppError(404, "Cart not found", "CART_NOT_FOUND");
    const promo = await promotion_model_1.Promotion.findOne({ tenantId: req.auth.tenantId, code: b.code.toUpperCase(), status: "active", $or: [{ customerId: null }, { customerId: req.auth.customerId }] }).lean();
    if (!promo)
        throw new AppError_1.AppError(404, "Promotion code is invalid", "PROMOTION_INVALID");
    const now = new Date();
    if ((promo.startsAt && promo.startsAt > now) || (promo.endsAt && promo.endsAt < now) || (promo.usageLimit && promo.usageCount >= promo.usageLimit) || (promo.branchIds?.length && !promo.branchIds.some((id) => String(id) === String(cart.branchId))))
        throw new AppError_1.AppError(409, "This promotion is not currently available", "PROMOTION_UNAVAILABLE");
    cart.promoCode = promo.code;
    await cart.save();
    res.json({ success: true, data: { code: promo.code, name: promo.name, type: promo.type, value: promo.value, minimumOrder: promo.minimumOrder } });
}));
r.delete("/cart", (0, asyncHandler_1.asyncHandler)(async (req, res) => { await portal_model_1.CustomerCart.deleteOne({ tenantId: req.auth.tenantId, customerId: req.auth.customerId }); res.json({ success: true, message: "Cart cleared" }); }));
r.post("/checkout", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const b = zod_1.z.object({ type: zod_1.z.enum(["takeaway", "delivery"]), deliveryAddressId: oid.optional(), deliveryAddress: zod_1.z.object({ street: zod_1.z.string().min(3), city: zod_1.z.string().min(2), state: zod_1.z.string().min(2), phone: zod_1.z.string().min(7), instructions: zod_1.z.string().max(500).optional() }).optional(), notes: zod_1.z.string().max(1000).optional() }).refine(x => x.type !== "delivery" || !!x.deliveryAddressId || !!x.deliveryAddress).parse(req.body);
    const [cart, profile, user, tenant] = await Promise.all([portal_model_1.CustomerCart.findOne({ tenantId: req.auth.tenantId, customerId: req.auth.customerId }), customerProfile_model_1.CustomerProfile.findOne({ _id: req.auth.customerId, tenantId: req.auth.tenantId }), user_model_1.User.findById(req.auth.userId), tenant_model_1.Tenant.findById(req.auth.tenantId)]);
    if (!cart || !cart.items.length)
        throw new AppError_1.AppError(400, "Your cart is empty", "CART_EMPTY");
    if (tenant.settings?.requireEmailVerification !== false && !user.emailVerified)
        throw new AppError_1.AppError(403, "Please verify your email before placing an order", "EMAIL_VERIFICATION_REQUIRED");
    const branch = await branch_model_1.Branch.findOne({ _id: cart.branchId, tenantId: req.auth.tenantId, status: "active" });
    if (!branch)
        throw new AppError_1.AppError(400, "The selected branch is unavailable", "BRANCH_UNAVAILABLE");
    let deliveryAddress = b.deliveryAddress;
    if (b.type === "delivery" && b.deliveryAddressId) {
        const a = profile.addresses.id(b.deliveryAddressId);
        if (!a)
            throw new AppError_1.AppError(400, "Saved delivery address not found", "ADDRESS_NOT_FOUND");
        deliveryAddress = { street: a.street, city: a.city, state: a.state, phone: a.phone, instructions: b.deliveryAddress?.instructions };
    }
    const ids = [...new Set(cart.items.map((x) => String(x.productId)))];
    const products = await menu_model_1.MenuProduct.find({ tenantId: req.auth.tenantId, _id: { $in: ids }, status: "active", isAvailable: true }).lean();
    if (products.length !== ids.length)
        throw new AppError_1.AppError(409, "One or more cart items are unavailable", "PRODUCT_UNAVAILABLE");
    let subtotal = 0;
    const items = cart.items.map((line) => {
        const p = products.find(x => String(x._id) === String(line.productId));
        const selected = [];
        const requested = (line.modifierOptionIds || []).map((x) => String(x));
        for (const group of p.modifierGroups || []) {
            const chosen = requested.filter((id) => group.options.some((o) => String(o._id) === id));
            const min = group.required ? Math.max(1, group.minSelect || 0) : group.minSelect || 0;
            if (chosen.length < min || chosen.length > group.maxSelect)
                throw new AppError_1.AppError(400, `Invalid selections for ${group.name}`, "INVALID_MODIFIERS");
            for (const id of chosen) {
                const option = group.options.find((o) => String(o._id) === id);
                if (!option.available)
                    throw new AppError_1.AppError(409, `${option.name} is unavailable`, "MODIFIER_UNAVAILABLE");
                selected.push({ groupName: group.name, optionName: option.name, price: option.price || 0 });
            }
        }
        const valid = (p.modifierGroups || []).flatMap((g) => g.options.map((o) => String(o._id)));
        if (requested.some((id) => !valid.includes(id)) || new Set(requested).size !== requested.length)
            throw new AppError_1.AppError(400, "Invalid modifier selection", "INVALID_MODIFIERS");
        const unitPrice = p.price + selected.reduce((s, x) => s + x.price, 0);
        const lineTotal = unitPrice * line.quantity;
        subtotal += lineTotal;
        return { productId: p._id, name: p.name, sku: p.sku, quantity: line.quantity, unitPrice, modifiers: selected, lineTotal, notes: line.notes };
    });
    let discount = 0;
    let promo = null;
    if (cart.promoCode) {
        promo = await promotion_model_1.Promotion.findOne({ tenantId: req.auth.tenantId, code: cart.promoCode, status: "active", $or: [{ customerId: null }, { customerId: profile._id }] });
        const now = new Date();
        if (!promo || (promo.startsAt && promo.startsAt > now) || (promo.endsAt && promo.endsAt < now) || (promo.usageLimit && promo.usageCount >= promo.usageLimit) || subtotal < promo.minimumOrder || (promo.branchIds.length && !promo.branchIds.some((id) => String(id) === String(branch._id))))
            throw new AppError_1.AppError(409, "Your promotion is no longer valid", "PROMOTION_UNAVAILABLE");
        const used = await order_model_1.Order.countDocuments({ tenantId: req.auth.tenantId, customerId: profile._id, promoCode: promo.code });
        if (used >= promo.perCustomerLimit)
            throw new AppError_1.AppError(409, "You have already used this promotion", "PROMOTION_LIMIT_REACHED");
        discount = promo.type === "percentage" ? subtotal * promo.value / 100 : promo.value;
        if (promo.maximumDiscount)
            discount = Math.min(discount, promo.maximumDiscount);
        discount = Math.min(subtotal, Math.round(discount * 100) / 100);
    }
    let promoUsageReserved = false;
    if (promo) {
        const guard = { _id: promo._id, tenantId: req.auth.tenantId, status: "active" };
        if (promo.usageLimit !== undefined && promo.usageLimit !== null)
            guard.$expr = { $lt: ["$usageCount", promo.usageLimit] };
        const reserved = await promotion_model_1.Promotion.findOneAndUpdate(guard, { $inc: { usageCount: 1 } }, { new: true });
        if (!reserved)
            throw new AppError_1.AppError(409, "This promotion has reached its usage limit", "PROMOTION_LIMIT_REACHED");
        promoUsageReserved = true;
    }
    const orderNumber = `FT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${(0, node_crypto_1.randomBytes)(3).toString("hex").toUpperCase()}`;
    const trackingToken = (0, node_crypto_1.randomBytes)(32).toString("hex");
    let order;
    try {
        order = await order_model_1.Order.create({ tenantId: req.auth.tenantId, branchId: branch._id, customerId: profile._id, customerSnapshot: { name: `${String(user.firstName).replace(/[&<>"']/g, "")} ${user.lastName}`, phone: user.phone, email: user.email }, source: "online", type: b.type, deliveryAddress, items, subtotal, discountAmount: discount, taxAmount: 0, deliveryFee: 0, total: Math.max(0, subtotal - discount), currency: tenant.currency || "NGN", status: "pending", paymentStatus: "unpaid", promoCode: promo?.code, notes: b.notes, publicTrackingTokenHash: (0, node_crypto_1.createHash)("sha256").update(trackingToken).digest("hex"), events: [{ to: "pending", note: "Customer checkout submitted" }] });
    }
    catch (error) {
        if (promoUsageReserved && promo)
            await promotion_model_1.Promotion.updateOne({ _id: promo._id }, { $inc: { usageCount: -1 } });
        throw error;
    }
    if (promo?.loyaltyRedemptionId)
        await loyalty_model_1.LoyaltyRedemption.updateOne({ _id: promo.loyaltyRedemptionId, tenantId: req.auth.tenantId, customerId: profile._id, status: "issued" }, { $set: { status: "redeemed", orderId: order._id } });
    await portal_model_1.CustomerCart.deleteOne({ _id: cart._id });
    if (user.email)
        void (0, email_service_1.sendEmail)(user.email, `Order ${order.orderNumber} received`, `<p>Hello ${String(user.firstName).replace(/[&<>"']/g, "")},</p><p>We received your order <strong>${order.orderNumber}</strong>.</p><p>Total: ${order.currency} ${order.total.toFixed(2)}. Your order is currently pending confirmation.</p>`, `We received your order ${order.orderNumber}. Total: ${order.currency} ${order.total.toFixed(2)}.`);
    (0, socket_1.emitBranch)(String(order.tenantId), String(order.branchId), "order:new", { orderId: String(order._id), orderNumber: order.orderNumber, status: order.status, source: "online", createdAt: order.createdAt });
    (0, socket_1.emitTenant)(String(order.tenantId), "order:new", { orderId: String(order._id), orderNumber: order.orderNumber, branchId: String(order.branchId), status: order.status, source: "online" });
    res.status(201).json({ success: true, message: "Order placed successfully. Continue to payment when ready.", data: { orderId: order.id, orderNumber: order.orderNumber, subtotal, discountAmount: discount, total: order.total, currency: order.currency, paymentStatus: order.paymentStatus, trackingToken } });
}));
r.get("/orders", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const page = Math.max(1, Number(req.query.page) || 1), limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10)); const filter = { tenantId: req.auth.tenantId, customerId: req.auth.customerId }; if (req.query.status)
    filter.status = req.query.status; const [data, total] = await Promise.all([order_model_1.Order.find(filter).select("orderNumber type items subtotal discountAmount total currency status paymentStatus createdAt updatedAt branchId").populate("branchId", "name code").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), order_model_1.Order.countDocuments(filter)]); res.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }); }));
r.get("/orders/:orderId", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const order = await order_model_1.Order.findOne({ _id: req.params.orderId, tenantId: req.auth.tenantId, customerId: req.auth.customerId }).populate("branchId", "name code phone address").lean(); if (!order)
    throw new AppError_1.AppError(404, "Order not found", "ORDER_NOT_FOUND"); res.json({ success: true, data: order }); }));
r.post("/orders/:orderId/payments/initialize", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const order = await order_model_1.Order.findOne({ _id: req.params.orderId, tenantId: req.auth.tenantId, customerId: req.auth.customerId });
    if (!order)
        throw new AppError_1.AppError(404, "Order not found", "ORDER_NOT_FOUND");
    if (["paid", "refunded", "partially_refunded"].includes(order.paymentStatus))
        throw new AppError_1.AppError(409, "This order does not require payment", "ORDER_ALREADY_PAID");
    if (order.total <= 0)
        throw new AppError_1.AppError(400, "A zero-value order cannot be paid through Paystack", "INVALID_PAYMENT_AMOUNT");
    if (!env_1.env.PAYSTACK_SECRET_KEY)
        throw new AppError_1.AppError(503, "Online payment is temporarily unavailable", "PAYSTACK_NOT_CONFIGURED");
    const reference = `FT-${Date.now()}-${(0, node_crypto_1.randomBytes)(6).toString("hex")}`;
    const amountMinor = Math.round(order.total * 100);
    const payment = await payment_model_1.Payment.create({ tenantId: order.tenantId, branchId: order.branchId, orderId: order._id, customerId: order.customerId, reference, provider: "paystack", status: "initialized", amount: order.total, amountMinor, currency: order.currency || "NGN" });
    try {
        const response = await fetch(`${env_1.env.PAYSTACK_BASE_URL}/transaction/initialize`, { method: "POST", headers: { Authorization: `Bearer ${env_1.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ email: order.customerSnapshot?.email, amount: amountMinor, currency: payment.currency, reference, callback_url: env_1.env.PAYSTACK_CALLBACK_URL, metadata: { tenantId: String(order.tenantId), orderId: String(order._id), paymentId: String(payment._id), orderNumber: order.orderNumber } }) });
        const payload = await response.json();
        if (!response.ok || !payload.status)
            throw new Error(payload.message || "Paystack initialization failed");
        payment.authorizationUrl = payload.data.authorization_url;
        payment.accessCode = payload.data.access_code;
        payment.status = "pending";
        await payment.save();
        order.paymentStatus = "pending";
        order.paymentMethod = "online";
        await order.save();
        res.status(201).json({ success: true, data: { reference, authorizationUrl: payment.authorizationUrl, accessCode: payment.accessCode, amount: payment.amount, currency: payment.currency } });
    }
    catch (error) {
        payment.status = "failed";
        payment.failureReason = error instanceof Error ? error.message : "Payment initialization failed";
        await payment.save();
        throw new AppError_1.AppError(502, "Unable to initialize payment. Please try again.", "PAYMENT_INITIALIZATION_FAILED");
    }
}));
r.post("/payments/verify/:reference", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const payment = await payment_model_1.Payment.findOne({ reference: req.params.reference, tenantId: req.auth.tenantId, customerId: req.auth.customerId });
    if (!payment)
        throw new AppError_1.AppError(404, "Payment not found", "PAYMENT_NOT_FOUND");
    if (payment.status === "success")
        return res.json({ success: true, data: payment });
    if (!env_1.env.PAYSTACK_SECRET_KEY)
        throw new AppError_1.AppError(503, "Payment verification is unavailable", "PAYSTACK_NOT_CONFIGURED");
    const response = await fetch(`${env_1.env.PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(payment.reference)}`, { headers: { Authorization: `Bearer ${env_1.env.PAYSTACK_SECRET_KEY}` } });
    const payload = await response.json();
    if (!response.ok || !payload.status || payload.data?.status !== "success" || String(payload.data?.reference) !== payment.reference)
        throw new AppError_1.AppError(409, "Payment has not been completed or reference did not match", "PAYMENT_NOT_SUCCESSFUL");
    if (Number(payload.data.amount) !== payment.amountMinor || String(payload.data.currency).toUpperCase() !== payment.currency)
        throw new AppError_1.AppError(409, "Verified payment amount or currency does not match", "PAYMENT_MISMATCH");
    payment.status = "success";
    payment.channel = payload.data.channel;
    payment.providerTransactionId = String(payload.data.id);
    payment.paidAt = payload.data.paid_at ? new Date(payload.data.paid_at) : new Date();
    payment.verifiedAt = new Date();
    await payment.save();
    await order_model_1.Order.updateOne({ _id: payment.orderId, tenantId: payment.tenantId, customerId: req.auth.customerId, paymentStatus: { $in: ["unpaid", "pending", "failed"] } }, { $set: { paymentStatus: "paid", paymentMethod: "online" } });
    (0, socket_1.emitBranch)(String(payment.tenantId), String(payment.branchId), "payment:updated", { orderId: String(payment.orderId), paymentId: payment.id, status: "success", amount: payment.amount, currency: payment.currency });
    (0, socket_1.emitCustomer)(String(payment.tenantId), String(req.auth.customerId), "payment:updated", { orderId: String(payment.orderId), paymentId: payment.id, status: "success", amount: payment.amount, currency: payment.currency });
    res.json({ success: true, message: "Payment verified", data: payment });
}));
r.get("/loyalty", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const p = await customerProfile_model_1.CustomerProfile.findOne({ _id: req.auth.customerId, tenantId: req.auth.tenantId }).select("loyaltyTier loyaltyPoints lifetimeSpend totalOrders").lean(); res.json({ success: true, data: { ...p, pointsRule: "Points are credited when eligible orders are completed; default earning rate is 1 point per NGN 100 spent." } }); }));
r.get("/loyalty/rewards", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await loyalty_model_1.LoyaltyReward.find({ tenantId: req.auth.tenantId, status: "active", $or: [{ quantityAvailable: null }, { quantityAvailable: { $gt: 0 } }] }).sort({ pointsCost: 1 }).lean(); res.json({ success: true, data }); }));
r.post("/loyalty/rewards/:rewardId/redeem", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const reward = await loyalty_model_1.LoyaltyReward.findOne({ _id: req.params.rewardId, tenantId: req.auth.tenantId, status: "active" });
    if (!reward)
        throw new AppError_1.AppError(404, "Reward not found", "REWARD_NOT_FOUND");
    const profile = await customerProfile_model_1.CustomerProfile.findOneAndUpdate({ _id: req.auth.customerId, tenantId: req.auth.tenantId, status: "active", loyaltyPoints: { $gte: reward.pointsCost } }, { $inc: { loyaltyPoints: -reward.pointsCost } }, { new: true });
    if (!profile)
        throw new AppError_1.AppError(409, "You do not have enough loyalty points", "INSUFFICIENT_LOYALTY_POINTS");
    let reserved = false;
    let createdPromotionId = null;
    try {
        if (reward.quantityAvailable !== undefined && reward.quantityAvailable !== null) {
            const stock = await loyalty_model_1.LoyaltyReward.updateOne({ _id: reward._id, tenantId: req.auth.tenantId, quantityAvailable: { $gt: 0 } }, { $inc: { quantityAvailable: -1 } });
            if (!stock.modifiedCount)
                throw new AppError_1.AppError(409, "This reward is out of stock", "REWARD_UNAVAILABLE");
            reserved = true;
        }
        const code = `FTREWARD-${(0, node_crypto_1.randomBytes)(5).toString("hex").toUpperCase()}`;
        const promotion = await promotion_model_1.Promotion.create({ tenantId: req.auth.tenantId, customerId: profile._id, code, name: reward.name, description: reward.description, type: reward.discountType, value: reward.discountValue, maximumDiscount: reward.maximumDiscount, minimumOrder: 0, usageLimit: 1, perCustomerLimit: 1, startsAt: new Date(), endsAt: new Date(Date.now() + 30 * 86400000), status: "active" });
        createdPromotionId = promotion._id;
        const redemption = await loyalty_model_1.LoyaltyRedemption.create({ tenantId: req.auth.tenantId, customerId: profile._id, rewardId: reward._id, promotionId: promotion._id, code, pointsSpent: reward.pointsCost, expiresAt: new Date(Date.now() + 30 * 86400000) });
        promotion.loyaltyRedemptionId = redemption._id;
        await promotion.save();
        res.status(201).json({ success: true, message: "Reward redeemed. Apply this code to an eligible order within 30 days.", data: { redemption, promotionCode: code, pointsRemaining: profile.loyaltyPoints } });
    }
    catch (error) {
        await customerProfile_model_1.CustomerProfile.updateOne({ _id: profile._id, tenantId: req.auth.tenantId }, { $inc: { loyaltyPoints: reward.pointsCost } });
        if (createdPromotionId)
            await promotion_model_1.Promotion.deleteOne({ _id: createdPromotionId, tenantId: req.auth.tenantId });
        if (reserved)
            await loyalty_model_1.LoyaltyReward.updateOne({ _id: reward._id }, { $inc: { quantityAvailable: 1 } });
        throw error;
    }
}));
r.get("/loyalty/redemptions", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await loyalty_model_1.LoyaltyRedemption.find({ tenantId: req.auth.tenantId, customerId: req.auth.customerId }).populate("rewardId", "name description pointsCost").sort({ createdAt: -1 }).lean(); res.json({ success: true, data }); }));
r.post("/reservations", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const b = zod_1.z.object({ branchId: oid, date: zod_1.z.coerce.date(), time: zod_1.z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), partySize: zod_1.z.number().int().min(1).max(30), occasion: zod_1.z.string().max(80).optional(), notes: zod_1.z.string().max(1000).optional() }).parse(req.body); if (b.date < new Date(new Date().toDateString()))
    throw new AppError_1.AppError(400, "Reservation date must be today or later", "INVALID_RESERVATION_DATE"); const branch = await branch_model_1.Branch.findOne({ _id: b.branchId, tenantId: req.auth.tenantId, status: "active" }); if (!branch)
    throw new AppError_1.AppError(400, "Invalid branch", "INVALID_BRANCH"); const user = await user_model_1.User.findById(req.auth.userId); const reservation = await reservation_model_1.Reservation.create({ tenantId: req.auth.tenantId, branchId: branch._id, customerId: req.auth.customerId, reservationNumber: `RS-${Date.now()}-${(0, node_crypto_1.randomBytes)(2).toString("hex").toUpperCase()}`, date: b.date, time: b.time, partySize: b.partySize, customerName: `${String(user.firstName).replace(/[&<>"']/g, "")} ${user.lastName}`, customerPhone: user.phone || "Not provided", customerEmail: user.email, occasion: b.occasion, notes: b.notes }); (0, socket_1.emitBranch)(String(req.auth.tenantId), String(branch._id), "reservation:new", { reservationId: reservation.id, reservationNumber: reservation.reservationNumber, date: reservation.date, time: reservation.time }); res.status(201).json({ success: true, data: reservation }); }));
r.get("/reservations", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await reservation_model_1.Reservation.find({ tenantId: req.auth.tenantId, customerId: req.auth.customerId }).populate("branchId", "name code").sort({ date: -1 }).lean(); res.json({ success: true, data }); }));
r.patch("/reservations/:reservationId/cancel", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const reservation = await reservation_model_1.Reservation.findOne({ _id: req.params.reservationId, tenantId: req.auth.tenantId, customerId: req.auth.customerId }); if (!reservation)
    throw new AppError_1.AppError(404, "Reservation not found", "RESERVATION_NOT_FOUND"); if (!["requested", "confirmed"].includes(reservation.status))
    throw new AppError_1.AppError(409, "This reservation can no longer be cancelled online", "RESERVATION_NOT_CANCELLABLE"); reservation.status = "cancelled"; await reservation.save(); res.json({ success: true, data: reservation }); }));
exports.default = r;
