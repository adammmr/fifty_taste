"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const node_crypto_1 = require("node:crypto");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const validate_1 = require("../../core/middleware/validate");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const branch_model_1 = require("../branches/branch.model");
const customerProfile_model_1 = require("../customers/customerProfile.model");
const menu_model_1 = require("../menu/menu.model");
const order_model_1 = require("./order.model");
const socket_1 = require("../../infrastructure/realtime/socket");
const email_service_1 = require("../../infrastructure/email/email.service");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
const oid = zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/);
const createSchema = zod_1.z.object({ body: zod_1.z.object({ branchId: oid, customerId: oid.optional(), customerSnapshot: zod_1.z.object({ name: zod_1.z.string().max(120).optional(), phone: zod_1.z.string().max(30).optional(), email: zod_1.z.string().email().optional() }).optional(), source: zod_1.z.enum(["pos", "online", "phone", "walk_in", "admin"]).optional(), type: zod_1.z.enum(["dine_in", "takeaway", "delivery"]), tableLabel: zod_1.z.string().max(40).optional(), deliveryAddress: zod_1.z.object({ street: zod_1.z.string(), city: zod_1.z.string(), state: zod_1.z.string(), phone: zod_1.z.string(), instructions: zod_1.z.string().optional() }).optional(), items: zod_1.z.array(zod_1.z.object({ productId: oid, quantity: zod_1.z.number().int().min(1).max(100), modifierOptionIds: zod_1.z.array(oid).optional(), notes: zod_1.z.string().max(500).optional() })).min(1).max(50), discountAmount: zod_1.z.number().min(0).optional(), taxAmount: zod_1.z.number().min(0).optional(), deliveryFee: zod_1.z.number().min(0).optional(), paymentMethod: zod_1.z.enum(["cash", "card", "transfer", "online", "other"]).optional(), notes: zod_1.z.string().max(2000).optional(), estimatedReadyAt: zod_1.z.coerce.date().optional() }).refine(v => v.type !== "delivery" || !!v.deliveryAddress, { message: "Delivery address is required for delivery orders", path: ["deliveryAddress"] }) });
const branchFilter = (req) => req.auth.membershipType === "owner" || req.auth.membershipType === "administrator" ? {} : { branchId: { $in: req.auth.branchIds ?? [] } };
router.get("/", (0, tenantContext_1.requirePermission)("orders.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const page = Math.max(1, Number(req.query.page) || 1), limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20)); const filter = { tenantId: req.auth.tenantId, ...branchFilter(req) }; if (req.query.branchId) {
    if (req.auth.membershipType !== "owner" && req.auth.membershipType !== "administrator" && !req.auth.branchIds?.includes(String(req.query.branchId)))
        throw new AppError_1.AppError(403, "You are not assigned to this branch", "BRANCH_ACCESS_DENIED");
    filter.branchId = req.query.branchId;
} if (req.query.status)
    filter.status = req.query.status; if (req.query.paymentStatus)
    filter.paymentStatus = req.query.paymentStatus; if (req.query.from || req.query.to)
    filter.createdAt = { ...(req.query.from ? { $gte: new Date(String(req.query.from)) } : {}), ...(req.query.to ? { $lte: new Date(String(req.query.to)) } : {}) }; if (req.query.q)
    filter.orderNumber = { $regex: String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" }; const [data, total] = await Promise.all([order_model_1.Order.find(filter).populate("branchId", "name code").populate("customerId", "customerNumber").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), order_model_1.Order.countDocuments(filter)]); res.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }); }));
router.post("/", (0, tenantContext_1.requirePermission)("orders.create", "*"), (0, validate_1.validate)(createSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const b = req.body;
    const branch = await branch_model_1.Branch.findOne({ _id: b.branchId, tenantId: req.auth.tenantId, status: "active" });
    if (!branch)
        throw new AppError_1.AppError(400, "Select an active branch", "INVALID_BRANCH");
    if (req.auth.membershipType !== "owner" && req.auth.membershipType !== "administrator" && !req.auth.branchIds?.includes(String(branch._id)))
        throw new AppError_1.AppError(403, "You are not assigned to this branch", "BRANCH_ACCESS_DENIED");
    let customer = null;
    if (b.customerId) {
        customer = await customerProfile_model_1.CustomerProfile.findOne({ _id: b.customerId, tenantId: req.auth.tenantId, status: "active" }).populate("userId", "firstName lastName email phone");
        if (!customer)
            throw new AppError_1.AppError(400, "Customer profile not found or inactive", "INVALID_CUSTOMER");
    }
    const ids = [...new Set(b.items.map((x) => x.productId))];
    const products = await menu_model_1.MenuProduct.find({ tenantId: req.auth.tenantId, _id: { $in: ids }, status: "active", isAvailable: true }).lean();
    if (products.length !== ids.length)
        throw new AppError_1.AppError(400, "One or more products are unavailable", "PRODUCT_UNAVAILABLE");
    let subtotal = 0;
    const items = b.items.map((line) => {
        const p = products.find((x) => String(x._id) === line.productId);
        const selected = [];
        for (const group of p.modifierGroups ?? []) {
            const chosen = (line.modifierOptionIds ?? []).filter((oid) => group.options.some((o) => String(o._id) === oid));
            const minRequired = group.required ? Math.max(1, group.minSelect ?? 0) : (group.minSelect ?? 0);
            if (chosen.length < minRequired || chosen.length > group.maxSelect)
                throw new AppError_1.AppError(400, `Choose ${group.minSelect} to ${group.maxSelect} option(s) for ${group.name}`, "INVALID_MODIFIERS");
            for (const optionId of chosen) {
                const option = group.options.find((o) => String(o._id) === optionId);
                if (!option.available)
                    throw new AppError_1.AppError(400, `${option.name} is unavailable`, "MODIFIER_UNAVAILABLE");
                selected.push({ groupName: group.name, optionName: option.name, price: option.price ?? 0 });
            }
        }
        const requestedOptions = line.modifierOptionIds ?? [];
        const validOptions = (p.modifierGroups ?? []).flatMap((g) => g.options.map((o) => String(o._id)));
        if (requestedOptions.some((oid) => !validOptions.includes(oid)) || new Set(requestedOptions).size !== requestedOptions.length)
            throw new AppError_1.AppError(400, "One or more modifier options are invalid", "INVALID_MODIFIERS");
        const modifierPrice = selected.reduce((s, x) => s + x.price, 0), unitPrice = p.price + modifierPrice, lineTotal = unitPrice * line.quantity;
        subtotal += lineTotal;
        return { productId: p._id, name: p.name, sku: p.sku, quantity: line.quantity, unitPrice, modifiers: selected, lineTotal, notes: line.notes };
    });
    const discount = b.discountAmount ?? 0, tax = b.taxAmount ?? 0, delivery = b.deliveryFee ?? 0;
    if (discount > subtotal)
        throw new AppError_1.AppError(400, "Discount cannot exceed the subtotal", "INVALID_DISCOUNT");
    const total = Math.max(0, subtotal - discount + tax + delivery);
    const user = customer?.userId;
    const customerSnapshot = b.customerSnapshot ?? (user ? { name: [user.firstName, user.lastName].filter(Boolean).join(" "), phone: user.phone, email: user.email } : undefined);
    const orderNumber = `FT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${(0, node_crypto_1.randomBytes)(3).toString("hex").toUpperCase()}`;
    const order = await order_model_1.Order.create({ tenantId: req.auth.tenantId, branchId: branch._id, orderNumber, customerId: customer?._id, customerSnapshot, source: b.source ?? "pos", type: b.type, tableLabel: b.tableLabel, deliveryAddress: b.deliveryAddress, items, subtotal, discountAmount: discount, taxAmount: tax, deliveryFee: delivery, total, currency: products[0]?.currency ?? "NGN", paymentMethod: b.paymentMethod, notes: b.notes, estimatedReadyAt: b.estimatedReadyAt, placedBy: req.auth.userId, events: [{ to: "pending", note: "Order created", changedBy: req.auth.userId }] });
    (0, socket_1.emitBranch)(String(order.tenantId), String(order.branchId), "order:new", { orderId: String(order._id), orderNumber: order.orderNumber, status: order.status, source: order.source, createdAt: order.createdAt });
    (0, socket_1.emitTenant)(String(order.tenantId), "order:new", { orderId: String(order._id), orderNumber: order.orderNumber, branchId: String(order.branchId), status: order.status });
    res.status(201).json({ success: true, message: "Order created", data: order });
}));
router.get("/:orderId", (0, tenantContext_1.requirePermission)("orders.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const order = await order_model_1.Order.findOne({ _id: req.params.orderId, tenantId: req.auth.tenantId, ...branchFilter(req) }).populate("branchId", "name code").populate("customerId", "customerNumber userId").populate("placedBy", "firstName lastName"); if (!order)
    throw new AppError_1.AppError(404, "Order not found", "ORDER_NOT_FOUND"); res.json({ success: true, data: order }); }));
router.patch("/:orderId/status", (0, tenantContext_1.requirePermission)("orders.manage", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ status: zod_1.z.enum(["confirmed", "preparing", "ready", "completed", "cancelled"]), note: zod_1.z.string().max(500).optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const order = await order_model_1.Order.findOne({ _id: req.params.orderId, tenantId: req.auth.tenantId, ...branchFilter(req) }); if (!order)
    throw new AppError_1.AppError(404, "Order not found", "ORDER_NOT_FOUND"); const transitions = { pending: ["confirmed", "cancelled"], confirmed: ["preparing", "cancelled"], preparing: ["ready", "cancelled"], ready: ["completed", "cancelled"], completed: [], cancelled: [] }; if (!transitions[order.status].includes(req.body.status))
    throw new AppError_1.AppError(409, `Cannot move an order from ${order.status} to ${req.body.status}`, "INVALID_ORDER_TRANSITION"); if (req.body.status === "completed" && order.paymentStatus !== "paid")
    throw new AppError_1.AppError(409, "Mark the order as paid before completing it", "ORDER_NOT_PAID"); const previous = order.status; order.status = req.body.status; if (req.body.status === "completed" && order.customerId) {
    await customerProfile_model_1.CustomerProfile.updateOne({ _id: order.customerId, tenantId: req.auth.tenantId }, { $inc: { totalOrders: 1, lifetimeSpend: order.total, ...(!order.loyaltyCredited ? { loyaltyPoints: Math.floor(order.total / 100) } : {}) } });
    if (!order.loyaltyCredited)
        order.loyaltyCredited = true;
} order.events.push({ from: previous, to: req.body.status, note: req.body.note, changedBy: req.auth.userId, at: new Date() }); await order.save(); const payload = { orderId: String(order._id), orderNumber: order.orderNumber, branchId: String(order.branchId), from: previous, status: order.status, updatedAt: order.updatedAt }; (0, socket_1.emitBranch)(String(order.tenantId), String(order.branchId), "order:updated", payload); (0, socket_1.emitTenant)(String(order.tenantId), "order:updated", payload); if (order.customerId)
    (0, socket_1.emitCustomer)(String(order.tenantId), String(order.customerId), "order:updated", payload); if (order.customerSnapshot?.email)
    void (0, email_service_1.sendEmail)(order.customerSnapshot.email, `Order ${order.orderNumber} update`, `<p>Your order <strong>${order.orderNumber}</strong> is now <strong>${order.status}</strong>.</p>`, `Your order ${order.orderNumber} is now ${order.status}.`); res.json({ success: true, message: "Order status updated", data: order }); }));
router.patch("/:orderId/payment-status", (0, tenantContext_1.requirePermission)("orders.payment", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ paymentStatus: zod_1.z.enum(["pending", "paid", "failed", "refunded", "partially_refunded"]), paymentMethod: zod_1.z.enum(["cash", "card", "transfer", "online", "other"]).optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const order = await order_model_1.Order.findOne({ _id: req.params.orderId, tenantId: req.auth.tenantId, ...branchFilter(req) }); if (!order)
    throw new AppError_1.AppError(404, "Order not found", "ORDER_NOT_FOUND"); if (order.paymentStatus === "refunded" || order.paymentStatus === "partially_refunded")
    throw new AppError_1.AppError(409, "Refunded payments cannot be changed through this endpoint", "PAYMENT_FINAL"); if (req.body.paymentStatus === "refunded" || req.body.paymentStatus === "partially_refunded")
    throw new AppError_1.AppError(409, "Refund processing is reserved for the payments module", "REFUND_REQUIRES_PAYMENT_MODULE"); order.paymentStatus = req.body.paymentStatus; if (req.body.paymentMethod)
    order.paymentMethod = req.body.paymentMethod; await order.save(); res.json({ success: true, message: "Payment status updated", data: order }); }));
exports.default = router;
