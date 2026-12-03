"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const finance_model_1 = require("./finance.model");
const order_model_1 = require("../orders/order.model");
const payment_model_1 = require("../payments/payment.model");
const branch_model_1 = require("../branches/branch.model");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
router.get("/summary", (0, tenantContext_1.requirePermission)("finance.view", "reports.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const to = req.query.to ? new Date(String(req.query.to)) : new Date();
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to)
        throw new AppError_1.AppError(400, "Invalid reporting date range", "INVALID_DATE_RANGE");
    const branchFilter = {};
    if (req.query.branchId)
        branchFilter.branchId = req.query.branchId;
    else if (req.auth.membershipType !== "owner" && !req.auth.permissions.includes("*"))
        branchFilter.branchId = { $in: req.auth.branchIds };
    const match = { tenantId: req.auth.tenantId, createdAt: { $gte: from, $lte: to }, ...branchFilter };
    const [sales, payments, expenses] = await Promise.all([
        order_model_1.Order.aggregate([{ $match: { ...match, status: "completed" } }, { $group: { _id: null, grossSales: { $sum: "$total" }, orders: { $sum: 1 }, discounts: { $sum: "$discountAmount" }, tax: { $sum: "$taxAmount" } } }]),
        payment_model_1.Payment.aggregate([{ $match: { tenantId: req.auth.tenantId, status: "success", createdAt: { $gte: from, $lte: to }, ...branchFilter } }, { $group: { _id: "$currency", collected: { $sum: "$amount" }, transactions: { $sum: 1 } } }]),
        finance_model_1.FinancialEntry.aggregate([{ $match: { tenantId: req.auth.tenantId, type: "expense", occurredAt: { $gte: from, $lte: to }, ...branchFilter } }, { $group: { _id: "$currency", expenses: { $sum: "$amount" } } }])
    ]);
    res.json({ success: true, data: { period: { from, to }, sales: sales[0] ?? { grossSales: 0, orders: 0, discounts: 0, tax: 0 }, collections: payments, expenses } });
}));
router.get("/entries", (0, tenantContext_1.requirePermission)("finance.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = { tenantId: req.auth.tenantId }; if (req.query.type)
    filter.type = req.query.type; if (req.query.branchId)
    filter.branchId = req.query.branchId; const items = await finance_model_1.FinancialEntry.find(filter).sort({ occurredAt: -1 }).limit(Math.min(200, Number(req.query.limit) || 50)).lean(); res.json({ success: true, data: items }); }));
router.post("/entries", (0, tenantContext_1.requirePermission)("finance.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = zod_1.z.object({ branchId: zod_1.z.string().optional(), type: zod_1.z.enum(["expense", "income", "adjustment", "refund"]), category: zod_1.z.string().min(2).max(80), description: zod_1.z.string().min(3).max(500), amount: zod_1.z.number().positive(), currency: zod_1.z.string().length(3).default("NGN"), reference: zod_1.z.string().max(120).optional(), occurredAt: zod_1.z.coerce.date().optional() }).parse(req.body); if (input.branchId) {
    const branch = await branch_model_1.Branch.findOne({ _id: input.branchId, tenantId: req.auth.tenantId });
    if (!branch)
        throw new AppError_1.AppError(404, "Branch not found", "BRANCH_NOT_FOUND");
    if (req.auth.membershipType !== "owner" && !req.auth.permissions.includes("*") && !(req.auth.branchIds ?? []).includes(input.branchId))
        throw new AppError_1.AppError(403, "Branch access denied", "BRANCH_ACCESS_DENIED");
} const item = await finance_model_1.FinancialEntry.create({ ...input, tenantId: req.auth.tenantId, createdBy: req.auth.userId }); await finance_model_1.TenantAudit.create({ tenantId: req.auth.tenantId, actorId: req.auth.userId, action: "finance.entry_created", resourceType: "financial_entry", resourceId: item.id, branchId: input.branchId, ip: req.ip, userAgent: req.get("user-agent") }); res.status(201).json({ success: true, data: item }); }));
router.get("/audit-logs", (0, tenantContext_1.requirePermission)("audit.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = { tenantId: req.auth.tenantId }; if (req.query.action)
    filter.action = req.query.action; const items = await finance_model_1.TenantAudit.find(filter).sort({ createdAt: -1 }).limit(Math.min(200, Number(req.query.limit) || 50)).populate("actorId", "firstName lastName email").lean(); res.json({ success: true, data: items }); }));
exports.default = router;
