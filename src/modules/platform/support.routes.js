"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const support_model_1 = require("./support.model");
const platform_middleware_1 = require("./platform.middleware");
const router = (0, express_1.Router)();
router.post("/", authenticate_1.authenticate, tenantContext_1.requireTenantContext, (0, tenantContext_1.requirePermission)("support.create", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = zod_1.z.object({ subject: zod_1.z.string().min(4).max(160), message: zod_1.z.string().min(10).max(5000), category: zod_1.z.enum(["billing", "technical", "account", "feature_request", "other"]).default("other"), priority: zod_1.z.enum(["low", "normal", "high", "urgent"]).default("normal") }).parse(req.body); const ticket = await support_model_1.SupportTicket.create({ ...input, tenantId: req.auth.tenantId, createdBy: req.auth.userId }); res.status(201).json({ success: true, data: ticket }); }));
router.get("/mine", authenticate_1.authenticate, tenantContext_1.requireTenantContext, (0, asyncHandler_1.asyncHandler)(async (req, res) => res.json({ success: true, data: await support_model_1.SupportTicket.find({ tenantId: req.auth.tenantId }).sort({ updatedAt: -1 }).lean() })));
router.post("/:id/replies", authenticate_1.authenticate, tenantContext_1.requireTenantContext, (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = zod_1.z.object({ message: zod_1.z.string().min(1).max(5000) }).parse(req.body); const ticket = await support_model_1.SupportTicket.findOne({ _id: req.params.id, tenantId: req.auth.tenantId }); if (!ticket)
    throw new AppError_1.AppError(404, "Support ticket not found", "TICKET_NOT_FOUND"); if (["resolved", "closed"].includes(ticket.status))
    throw new AppError_1.AppError(409, "This ticket is closed", "TICKET_CLOSED"); ticket.replies.push({ authorType: "tenant", authorId: req.auth.userId, message: input.message, createdAt: new Date() }); ticket.status = "open"; await ticket.save(); res.json({ success: true, data: ticket }); }));
router.get("/platform", platform_middleware_1.platformAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = {}; if (req.query.status)
    filter.status = req.query.status; if (req.query.priority)
    filter.priority = req.query.priority; const items = await support_model_1.SupportTicket.find(filter).sort({ priority: -1, updatedAt: -1 }).limit(Math.min(200, Number(req.query.limit) || 50)).populate("tenantId", "name slug").lean(); res.json({ success: true, data: items }); }));
router.patch("/platform/:id", platform_middleware_1.platformAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => { const input = zod_1.z.object({ status: zod_1.z.enum(["open", "in_progress", "waiting_on_customer", "resolved", "closed"]).optional(), priority: zod_1.z.enum(["low", "normal", "high", "urgent"]).optional(), reply: zod_1.z.string().min(1).max(5000).optional() }).parse(req.body); const ticket = await support_model_1.SupportTicket.findById(req.params.id); if (!ticket)
    throw new AppError_1.AppError(404, "Support ticket not found", "TICKET_NOT_FOUND"); if (input.status)
    ticket.status = input.status; if (input.priority)
    ticket.priority = input.priority; if (input.reply)
    ticket.replies.push({ authorType: "platform", authorId: req.platformAdmin.id, message: input.reply, createdAt: new Date() }); await ticket.save(); await (0, platform_middleware_1.writePlatformAudit)({ actorId: req.platformAdmin.id, action: "support.ticket_updated", resourceType: "support_ticket", resourceId: ticket.id, tenantId: ticket.tenantId?.toString(), ip: req.ip, metadata: { status: input.status, priority: input.priority } }); res.json({ success: true, data: ticket }); }));
exports.default = router;
