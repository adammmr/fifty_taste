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
const env_1 = require("../../config/env");
const order_model_1 = require("../orders/order.model");
const payment_model_1 = require("./payment.model");
const socket_1 = require("../../infrastructure/realtime/socket");
const router = (0, express_1.Router)();
const branchFilter = (req) => req.auth.membershipType === "owner" || req.auth.membershipType === "administrator" ? {} : { branchId: { $in: req.auth.branchIds ?? [] } };
async function paystack(path, method = "GET", body) { if (!env_1.env.PAYSTACK_SECRET_KEY)
    throw new AppError_1.AppError(503, "Paystack is not configured", "PAYSTACK_NOT_CONFIGURED"); const response = await fetch(`${env_1.env.PAYSTACK_BASE_URL}${path}`, { method, headers: { Authorization: `Bearer ${env_1.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.status)
    throw new AppError_1.AppError(502, data.message || "Payment provider request failed", "PAYSTACK_ERROR"); return data.data; }
router.post("/initialize", authenticate_1.authenticate, tenantContext_1.requireTenantContext, (0, tenantContext_1.requirePermission)("orders.payment", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ orderId: zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/), email: zod_1.z.string().email().optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const order = await order_model_1.Order.findOne({ _id: req.body.orderId, tenantId: req.auth.tenantId, ...branchFilter(req) }); if (!order)
    throw new AppError_1.AppError(404, "Order not found", "ORDER_NOT_FOUND"); if (["paid", "refunded", "partially_refunded"].includes(order.paymentStatus))
    throw new AppError_1.AppError(409, "This order does not require a new payment", "ORDER_ALREADY_PAID"); if (order.total <= 0)
    throw new AppError_1.AppError(400, "A zero-value order cannot be paid through Paystack", "INVALID_PAYMENT_AMOUNT"); const email = req.body.email || order.customerSnapshot?.email; if (!email)
    throw new AppError_1.AppError(400, "A customer email is required to initialize Paystack checkout", "CUSTOMER_EMAIL_REQUIRED"); const reference = `FT-${Date.now()}-${(0, node_crypto_1.randomBytes)(6).toString("hex")}`; const amountMinor = Math.round(order.total * 100); const payment = await payment_model_1.Payment.create({ tenantId: order.tenantId, branchId: order.branchId, orderId: order._id, customerId: order.customerId, reference, provider: "paystack", status: "initialized", amount: order.total, amountMinor, currency: order.currency || "NGN" }); try {
    const result = await paystack("/transaction/initialize", "POST", { email, amount: amountMinor, currency: payment.currency, reference, callback_url: env_1.env.PAYSTACK_CALLBACK_URL, metadata: { tenantId: String(order.tenantId), orderId: String(order._id), paymentId: String(payment._id), orderNumber: order.orderNumber } });
    payment.authorizationUrl = result.authorization_url;
    payment.accessCode = result.access_code;
    payment.status = "pending";
    await payment.save();
    order.paymentStatus = "pending";
    order.paymentMethod = "online";
    await order.save();
    res.status(201).json({ success: true, message: "Payment initialized", data: { payment, authorizationUrl: result.authorization_url, accessCode: result.access_code, reference } });
}
catch (error) {
    payment.status = "failed";
    payment.failureReason = error instanceof Error ? error.message : "Provider initialization failed";
    await payment.save();
    throw error;
} }));
async function verifyReference(reference, tenantId, branchScope = {}) { const payment = await payment_model_1.Payment.findOne({ reference, tenantId, ...branchScope }); if (!payment)
    throw new AppError_1.AppError(404, "Payment not found", "PAYMENT_NOT_FOUND"); const result = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`); if (result.status !== "success" || String(result.reference) !== payment.reference) {
    payment.status = result.status === "abandoned" ? "abandoned" : "failed";
    payment.failureReason = result.gateway_response || result.status;
    await payment.save();
    throw new AppError_1.AppError(409, "Payment has not been completed", "PAYMENT_NOT_SUCCESSFUL");
} if (Number(result.amount) !== payment.amountMinor || String(result.currency).toUpperCase() !== payment.currency)
    throw new AppError_1.AppError(409, "Verified payment amount or currency does not match the order", "PAYMENT_MISMATCH"); payment.status = "success"; payment.channel = result.channel; payment.providerTransactionId = String(result.id); payment.paidAt = result.paid_at ? new Date(result.paid_at) : new Date(); payment.verifiedAt = new Date(); await payment.save(); await order_model_1.Order.updateOne({ _id: payment.orderId, tenantId, paymentStatus: { $in: ["unpaid", "pending", "failed"] } }, { $set: { paymentStatus: "paid", paymentMethod: "online" } }); (0, socket_1.emitBranch)(String(tenantId), String(payment.branchId), "payment:updated", { orderId: String(payment.orderId), paymentId: String(payment._id), status: "success", amount: payment.amount, currency: payment.currency }); (0, socket_1.emitTenant)(String(tenantId), "payment:updated", { orderId: String(payment.orderId), paymentId: String(payment._id), branchId: String(payment.branchId), status: "success", amount: payment.amount, currency: payment.currency }); if (payment.customerId)
    (0, socket_1.emitCustomer)(String(tenantId), String(payment.customerId), "payment:updated", { orderId: String(payment.orderId), paymentId: String(payment._id), status: "success", amount: payment.amount, currency: payment.currency }); return payment; }
router.get("/verify/:reference", authenticate_1.authenticate, tenantContext_1.requireTenantContext, (0, tenantContext_1.requirePermission)("orders.payment", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const payment = await verifyReference(req.params.reference, req.auth.tenantId, branchFilter(req)); res.json({ success: true, message: "Payment verified", data: payment }); }));
router.post("/webhook", (0, asyncHandler_1.asyncHandler)(async (req, res) => { const signature = String(req.headers["x-paystack-signature"] || ""); if (!env_1.env.PAYSTACK_SECRET_KEY || !signature)
    throw new AppError_1.AppError(401, "Invalid webhook signature", "INVALID_WEBHOOK_SIGNATURE"); const digest = (0, node_crypto_1.createHmac)("sha512", env_1.env.PAYSTACK_SECRET_KEY).update(req.rawBody ?? JSON.stringify(req.body)).digest("hex"); const a = Buffer.from(signature), b = Buffer.from(digest); if (a.length !== b.length || !(0, node_crypto_1.timingSafeEqual)(a, b))
    throw new AppError_1.AppError(401, "Invalid webhook signature", "INVALID_WEBHOOK_SIGNATURE"); const event = req.body; if (event?.event === "charge.success" && event?.data?.reference) {
    const payment = await payment_model_1.Payment.findOne({ reference: event.data.reference });
    if (payment && payment.status !== "success" && Number(event.data.amount) === payment.amountMinor && String(event.data.currency).toUpperCase() === payment.currency) {
        payment.status = "success";
        payment.channel = event.data.channel;
        payment.providerTransactionId = String(event.data.id);
        payment.paidAt = event.data.paid_at ? new Date(event.data.paid_at) : new Date();
        payment.verifiedAt = new Date();
        await payment.save();
        await order_model_1.Order.updateOne({ _id: payment.orderId, tenantId: payment.tenantId, paymentStatus: { $in: ["unpaid", "pending", "failed"] } }, { $set: { paymentStatus: "paid", paymentMethod: "online" } });
        (0, socket_1.emitBranch)(String(payment.tenantId), String(payment.branchId), "payment:updated", { orderId: String(payment.orderId), paymentId: String(payment._id), status: "success", amount: payment.amount, currency: payment.currency });
        (0, socket_1.emitTenant)(String(payment.tenantId), "payment:updated", { orderId: String(payment.orderId), paymentId: String(payment._id), branchId: String(payment.branchId), status: "success", amount: payment.amount, currency: payment.currency });
        if (payment.customerId)
            (0, socket_1.emitCustomer)(String(payment.tenantId), String(payment.customerId), "payment:updated", { orderId: String(payment.orderId), paymentId: String(payment._id), status: "success", amount: payment.amount, currency: payment.currency });
    }
} res.json({ received: true }); }));
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
router.post("/:paymentId/refund", (0, tenantContext_1.requirePermission)("orders.refund", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ amount: zod_1.z.number().positive().optional(), reason: zod_1.z.string().max(500).optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const payment = await payment_model_1.Payment.findOne({ _id: req.params.paymentId, tenantId: req.auth.tenantId, ...branchFilter(req) }); if (!payment)
    throw new AppError_1.AppError(404, "Payment not found", "PAYMENT_NOT_FOUND"); if (payment.provider !== "paystack" || payment.status !== "success")
    throw new AppError_1.AppError(409, "Only successful Paystack payments can be refunded", "PAYMENT_NOT_REFUNDABLE"); const remaining = payment.amount - payment.refundAmount; const amount = req.body.amount ?? remaining; if (amount > remaining)
    throw new AppError_1.AppError(400, "Refund exceeds the remaining paid amount", "REFUND_EXCEEDS_PAYMENT"); const result = await paystack("/refund", "POST", { transaction: payment.providerTransactionId, amount: Math.round(amount * 100), customer_note: req.body.reason }); payment.refundAmount += amount; payment.status = payment.refundAmount >= payment.amount ? "refunded" : "partially_refunded"; await payment.save(); await order_model_1.Order.updateOne({ _id: payment.orderId, tenantId: payment.tenantId }, { $set: { paymentStatus: payment.status } }); (0, socket_1.emitBranch)(String(payment.tenantId), String(payment.branchId), "payment:updated", { orderId: String(payment.orderId), paymentId: String(payment._id), status: payment.status, amount: payment.amount, currency: payment.currency }); res.json({ success: true, message: "Refund submitted to Paystack", data: { payment, provider: result } }); }));
router.get("/", (0, tenantContext_1.requirePermission)("orders.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const page = Math.max(1, Number(req.query.page) || 1), limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20)); const filter = { tenantId: req.auth.tenantId, ...branchFilter(req) }; if (req.query.orderId)
    filter.orderId = req.query.orderId; if (req.query.status)
    filter.status = req.query.status; const [data, total] = await Promise.all([payment_model_1.Payment.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), payment_model_1.Payment.countDocuments(filter)]); res.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }); }));
exports.default = router;
