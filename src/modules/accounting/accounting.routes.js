"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const accounting_model_1 = require("./accounting.model");
const finance_model_1 = require("../finance/finance.model");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
const accountInput = zod_1.z.object({ code: zod_1.z.string().min(2).max(20), name: zod_1.z.string().min(2).max(100), type: zod_1.z.enum(["asset", "liability", "equity", "revenue", "expense"]), normalBalance: zod_1.z.enum(["debit", "credit"]) });
router.get("/accounts", (0, tenantContext_1.requirePermission)("finance.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => res.json({ success: true, data: await accounting_model_1.LedgerAccount.find({ tenantId: req.auth.tenantId }).sort({ code: 1 }).lean() })));
router.post("/accounts", (0, tenantContext_1.requirePermission)("finance.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = accountInput.parse(req.body); const item = await accounting_model_1.LedgerAccount.create({ ...input, tenantId: req.auth.tenantId }); res.status(201).json({ success: true, data: item }); }));
router.post("/accounts/seed", (0, tenantContext_1.requirePermission)("finance.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const defaults = [["1000", "Cash and bank", "asset", "debit"], ["1100", "Accounts receivable", "asset", "debit"], ["2000", "Accounts payable", "liability", "credit"], ["2100", "Tax payable", "liability", "credit"], ["3000", "Owner equity", "equity", "credit"], ["4000", "Food sales revenue", "revenue", "credit"], ["5000", "Cost of goods sold", "expense", "debit"], ["6000", "Operating expenses", "expense", "debit"], ["6100", "Payment processing fees", "expense", "debit"]]; for (const [code, name, type, normalBalance] of defaults)
    await accounting_model_1.LedgerAccount.updateOne({ tenantId: req.auth.tenantId, code }, { $setOnInsert: { tenantId: req.auth.tenantId, code, name, type, normalBalance, isSystem: true } }, { upsert: true }); res.json({ success: true, message: "Default chart of accounts is ready", data: await accounting_model_1.LedgerAccount.find({ tenantId: req.auth.tenantId }).sort({ code: 1 }).lean() }); }));
router.post("/journals", (0, tenantContext_1.requirePermission)("finance.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = zod_1.z.object({ description: zod_1.z.string().min(3).max(500), currency: zod_1.z.string().length(3).default("NGN"), source: zod_1.z.enum(["manual", "order", "payment", "refund", "inventory", "procurement", "subscription", "adjustment"]).default("manual"), sourceReference: zod_1.z.string().optional(), idempotencyKey: zod_1.z.string().min(8).max(120).optional(), lines: zod_1.z.array(zod_1.z.object({ accountId: zod_1.z.string(), description: zod_1.z.string().optional(), debit: zod_1.z.number().min(0).default(0), credit: zod_1.z.number().min(0).default(0), branchId: zod_1.z.string().optional() })).min(2) }).parse(req.body); const debit = input.lines.reduce((s, l) => s + l.debit, 0), credit = input.lines.reduce((s, l) => s + l.credit, 0); if (Math.abs(debit - credit) > 0.0001 || debit <= 0)
    throw new AppError_1.AppError(400, "Journal debits and credits must balance and be greater than zero", "UNBALANCED_JOURNAL"); if (input.lines.some(l => (l.debit > 0 && l.credit > 0) || (l.debit === 0 && l.credit === 0)))
    throw new AppError_1.AppError(400, "Each journal line must contain either a debit or a credit", "INVALID_JOURNAL_LINE"); if (input.idempotencyKey) {
    const existing = await accounting_model_1.JournalEntry.findOne({ tenantId: req.auth.tenantId, idempotencyKey: input.idempotencyKey });
    if (existing)
        return res.json({ success: true, data: existing, replayed: true });
} const ids = [...new Set(input.lines.map(l => l.accountId))]; const accounts = await accounting_model_1.LedgerAccount.find({ tenantId: req.auth.tenantId, _id: { $in: ids }, isActive: true }).select("_id").lean(); if (accounts.length !== ids.length)
    throw new AppError_1.AppError(400, "One or more ledger accounts are invalid", "INVALID_LEDGER_ACCOUNT"); const now = new Date(); const period = await accounting_model_1.AccountingPeriod.findOne({ tenantId: req.auth.tenantId, startsAt: { $lte: now }, endsAt: { $gte: now }, status: "closed" }); if (period)
    throw new AppError_1.AppError(423, "The current accounting period is closed", "ACCOUNTING_PERIOD_CLOSED"); const journal = await accounting_model_1.JournalEntry.create({ tenantId: req.auth.tenantId, journalNumber: `JE-${Date.now()}-${Math.floor(Math.random() * 1000)}`, ...input, totalDebit: debit, totalCredit: credit, postedBy: req.auth.userId }); await finance_model_1.TenantAudit.create({ tenantId: req.auth.tenantId, actorId: req.auth.userId, action: "accounting.journal_posted", resourceType: "journal_entry", resourceId: journal.id, ip: req.ip, userAgent: req.get("user-agent") }); res.status(201).json({ success: true, data: journal }); }));
router.get("/journals", (0, tenantContext_1.requirePermission)("finance.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = { tenantId: req.auth.tenantId }; if (req.query.from || req.query.to)
    filter.postedAt = { $gte: req.query.from ? new Date(String(req.query.from)) : new Date(0), $lte: req.query.to ? new Date(String(req.query.to)) : new Date() }; res.json({ success: true, data: await accounting_model_1.JournalEntry.find(filter).sort({ postedAt: -1 }).limit(Math.min(200, Number(req.query.limit) || 50)).populate("lines.accountId", "code name type").lean() }); }));
router.get("/trial-balance", (0, tenantContext_1.requirePermission)("finance.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const rows = await accounting_model_1.JournalEntry.aggregate([{ $match: { tenantId: new (await Promise.resolve().then(() => __importStar(require("mongoose")))).Types.ObjectId(req.auth.tenantId), status: "posted" } }, { $unwind: "$lines" }, { $group: { _id: "$lines.accountId", debit: { $sum: "$lines.debit" }, credit: { $sum: "$lines.credit" } } }, { $lookup: { from: "ledgeraccounts", localField: "_id", foreignField: "_id", as: "account" } }, { $unwind: "$account" }, { $project: { code: "$account.code", name: "$account.name", type: "$account.type", debit: 1, credit: 1, net: { $subtract: ["$debit", "$credit"] } } }, { $sort: { code: 1 } }]); res.json({ success: true, data: { accounts: rows, totalDebit: rows.reduce((s, r) => s + r.debit, 0), totalCredit: rows.reduce((s, r) => s + r.credit, 0) } }); }));
router.get("/periods", (0, tenantContext_1.requirePermission)("finance.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => res.json({ success: true, data: await accounting_model_1.AccountingPeriod.find({ tenantId: req.auth.tenantId }).sort({ startsAt: -1 }).lean() })));
router.post("/periods", (0, tenantContext_1.requirePermission)("finance.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = zod_1.z.object({ name: zod_1.z.string().min(3).max(80), startsAt: zod_1.z.coerce.date(), endsAt: zod_1.z.coerce.date() }).parse(req.body); if (input.startsAt >= input.endsAt)
    throw new AppError_1.AppError(400, "Period end must be after start", "INVALID_PERIOD"); const overlap = await accounting_model_1.AccountingPeriod.findOne({ tenantId: req.auth.tenantId, startsAt: { $lte: input.endsAt }, endsAt: { $gte: input.startsAt } }); if (overlap)
    throw new AppError_1.AppError(409, "Accounting period overlaps an existing period", "PERIOD_OVERLAP"); res.status(201).json({ success: true, data: await accounting_model_1.AccountingPeriod.create({ ...input, tenantId: req.auth.tenantId }) }); }));
router.post("/periods/:periodId/close", (0, tenantContext_1.requirePermission)("finance.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const period = await accounting_model_1.AccountingPeriod.findOne({ _id: req.params.periodId, tenantId: req.auth.tenantId, status: "open" }); if (!period)
    throw new AppError_1.AppError(404, "Open accounting period not found", "PERIOD_NOT_FOUND"); period.status = "closed"; period.closedAt = new Date(); period.closedBy = req.auth.userId; await period.save(); res.json({ success: true, data: period }); }));
exports.default = router;
