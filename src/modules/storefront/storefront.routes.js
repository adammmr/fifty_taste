"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const node_crypto_1 = require("node:crypto");
const zod_1 = require("zod");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const tenant_model_1 = require("../tenants/tenant.model");
const branch_model_1 = require("../branches/branch.model");
const menu_model_1 = require("../menu/menu.model");
const order_model_1 = require("../orders/order.model");
const socket_1 = require("../../infrastructure/realtime/socket");
const env_1 = require("../../config/env");
const r = (0, express_1.Router)();
r.use((0, express_rate_limit_1.default)({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false, message: { success: false, message: "Too many storefront requests. Please try again shortly." } }));
const hash = (v) => (0, node_crypto_1.createHash)("sha256").update(v).digest("hex");
const slugParam = zod_1.z.string().regex(/^[a-z0-9-]{2,80}$/);
r.get("/:slug", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const slug = slugParam.parse(req.params.slug); if (slug !== env_1.env.RESTAURANT_SLUG) throw new AppError_1.AppError(404, "Restaurant not found", "STOREFRONT_NOT_FOUND"); const tenant = await tenant_model_1.Tenant.findOne({ slug, status: "active" }).select("name slug logoUrl phone currency timezone settings").lean(); if (!tenant)
    throw new AppError_1.AppError(404, "Restaurant not found", "STOREFRONT_NOT_FOUND"); const branches = await branch_model_1.Branch.find({ tenantId: tenant._id, status: "active" }).select("name code address phone openingHours").lean(); res.json({ success: true, data: { restaurant: tenant, branches } }); }));
r.get("/:slug/branches/:branchCode/menu", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const requestedSlug = slugParam.parse(req.params.slug); if (requestedSlug !== env_1.env.RESTAURANT_SLUG) throw new AppError_1.AppError(404, "Restaurant not found", "STOREFRONT_NOT_FOUND"); const tenant = await tenant_model_1.Tenant.findOne({ slug: requestedSlug, status: "active" }).select("_id name slug currency settings").lean(); if (!tenant || tenant.settings?.allowOnlineOrdering === false)
    throw new AppError_1.AppError(404, "Online ordering is unavailable", "STOREFRONT_UNAVAILABLE"); const branch = await branch_model_1.Branch.findOne({ tenantId: tenant._id, code: String(req.params.branchCode).toUpperCase(), status: "active" }).select("_id name code address openingHours").lean(); if (!branch)
    throw new AppError_1.AppError(404, "Branch not found", "BRANCH_NOT_FOUND"); const [categories, products] = await Promise.all([menu_model_1.MenuCategory.find({ tenantId: tenant._id, status: "active" }).sort({ sortOrder: 1, name: 1 }).lean(), menu_model_1.MenuProduct.find({ tenantId: tenant._id, status: "active", isAvailable: true }).sort({ isFeatured: -1, name: 1 }).lean()]); res.json({ success: true, data: { restaurant: tenant, branch, categories, products } }); }));
r.post("/:slug/branches/:branchCode/orders", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const schema = zod_1.z.object({ customer: zod_1.z.object({ name: zod_1.z.string().min(2).max(120), phone: zod_1.z.string().min(7).max(30), email: zod_1.z.string().email().optional() }), type: zod_1.z.enum(["takeaway", "delivery"]), deliveryAddress: zod_1.z.object({ street: zod_1.z.string().min(3), city: zod_1.z.string().min(2), state: zod_1.z.string().min(2), phone: zod_1.z.string().min(7), instructions: zod_1.z.string().max(500).optional() }).optional(), items: zod_1.z.array(zod_1.z.object({ productId: zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/), quantity: zod_1.z.number().int().min(1).max(30), modifierOptionIds: zod_1.z.array(zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/)).optional(), notes: zod_1.z.string().max(500).optional() })).min(1).max(30), notes: zod_1.z.string().max(1000).optional() }).refine(x => x.type !== "delivery" || !!x.deliveryAddress, { message: "Delivery address is required", path: ["deliveryAddress"] }); const b = schema.parse(req.body); const requestedSlug = slugParam.parse(req.params.slug); if (requestedSlug !== env_1.env.RESTAURANT_SLUG) throw new AppError_1.AppError(404, "Restaurant not found", "STOREFRONT_NOT_FOUND"); const tenant = await tenant_model_1.Tenant.findOne({ slug: requestedSlug, status: "active" }).lean(); if (!tenant || tenant.settings?.allowOnlineOrdering === false)
    throw new AppError_1.AppError(404, "Online ordering is unavailable", "STOREFRONT_UNAVAILABLE"); const branch = await branch_model_1.Branch.findOne({ tenantId: tenant._id, code: String(req.params.branchCode).toUpperCase(), status: "active" }).lean(); if (!branch)
    throw new AppError_1.AppError(404, "Branch not found", "BRANCH_NOT_FOUND"); const ids = [...new Set(b.items.map(x => x.productId))]; const products = await menu_model_1.MenuProduct.find({ tenantId: tenant._id, _id: { $in: ids }, status: "active", isAvailable: true }).lean(); if (products.length !== ids.length)
    throw new AppError_1.AppError(400, "One or more menu items are unavailable", "PRODUCT_UNAVAILABLE"); let subtotal = 0; const items = b.items.map(line => { const p = products.find(x => String(x._id) === line.productId); const selected = []; for (const group of p.modifierGroups || []) {
    const chosen = (line.modifierOptionIds || []).filter(id => group.options.some((o) => String(o._id) === id));
    const min = group.required ? Math.max(1, group.minSelect || 0) : (group.minSelect || 0);
    if (chosen.length < min || chosen.length > group.maxSelect)
        throw new AppError_1.AppError(400, `Invalid selections for ${group.name}`, "INVALID_MODIFIERS");
    for (const id of chosen) {
        const option = group.options.find((o) => String(o._id) === id);
        if (!option.available)
            throw new AppError_1.AppError(400, `${option.name} is unavailable`, "MODIFIER_UNAVAILABLE");
        selected.push({ groupName: group.name, optionName: option.name, price: option.price || 0 });
    }
} const valid = (p.modifierGroups || []).flatMap((g) => g.options.map((o) => String(o._id))); if ((line.modifierOptionIds || []).some(id => !valid.includes(id)) || new Set(line.modifierOptionIds || []).size !== (line.modifierOptionIds || []).length)
    throw new AppError_1.AppError(400, "Invalid modifier selection", "INVALID_MODIFIERS"); const unitPrice = p.price + selected.reduce((s, x) => s + x.price, 0); const lineTotal = unitPrice * line.quantity; subtotal += lineTotal; return { productId: p._id, name: p.name, sku: p.sku, quantity: line.quantity, unitPrice, modifiers: selected, lineTotal, notes: line.notes }; }); const orderNumber = `FT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${(0, node_crypto_1.randomBytes)(3).toString("hex").toUpperCase()}`; const trackingToken = (0, node_crypto_1.randomBytes)(32).toString("hex"); const order = await order_model_1.Order.create({ tenantId: tenant._id, branchId: branch._id, orderNumber, source: "online", type: b.type, deliveryAddress: b.deliveryAddress, customerSnapshot: b.customer, items, subtotal, discountAmount: 0, taxAmount: 0, deliveryFee: 0, total: subtotal, currency: tenant.currency || "NGN", status: "pending", paymentStatus: "unpaid", notes: b.notes, publicTrackingTokenHash: hash(trackingToken), events: [{ to: "pending", note: "Customer placed online order" }] }); (0, socket_1.emitBranch)(String(tenant._id), String(branch._id), "order:new", { orderId: String(order._id), orderNumber: order.orderNumber, status: order.status, source: "online", createdAt: order.createdAt }); (0, socket_1.emitTenant)(String(tenant._id), "order:new", { orderId: String(order._id), orderNumber: order.orderNumber, branchId: String(branch._id), status: order.status, source: "online" }); res.status(201).json({ success: true, message: "Order placed. Save your tracking token to check its progress.", data: { orderNumber: order.orderNumber, total: order.total, currency: order.currency, status: order.status, trackingToken } }); }));
r.get("/orders/track/:token", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const token = String(req.params.token); if (!/^[a-f0-9]{64}$/.test(token))
    throw new AppError_1.AppError(404, "Order not found", "ORDER_NOT_FOUND"); const order = await order_model_1.Order.findOne({ publicTrackingTokenHash: hash(token) }).select("orderNumber status paymentStatus type items total currency createdAt updatedAt estimatedReadyAt branchId").populate("branchId", "name address phone").lean(); if (!order)
    throw new AppError_1.AppError(404, "Order not found", "ORDER_NOT_FOUND"); res.json({ success: true, data: order }); }));
exports.default = r;
