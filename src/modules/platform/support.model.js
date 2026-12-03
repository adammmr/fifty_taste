"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportTicket = void 0;
const mongoose_1 = require("mongoose");
const schema = new mongoose_1.Schema({ tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", index: true }, subject: { type: String, required: true, maxlength: 160 }, message: { type: String, required: true, maxlength: 5000 }, category: { type: String, enum: ["billing", "technical", "account", "feature_request", "other"], default: "other" }, priority: { type: String, enum: ["low", "normal", "high", "urgent"], default: "normal" }, status: { type: String, enum: ["open", "in_progress", "waiting_on_customer", "resolved", "closed"], default: "open", index: true }, createdBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" }, assignedTo: { type: mongoose_1.Schema.Types.ObjectId, ref: "PlatformAdmin" }, replies: [{ authorType: { type: String, enum: ["tenant", "platform"], required: true }, authorId: { type: mongoose_1.Schema.Types.ObjectId, required: true }, message: { type: String, required: true, maxlength: 5000 }, createdAt: { type: Date, default: Date.now } }] }, { timestamps: true, versionKey: false });
schema.index({ status: 1, priority: 1, updatedAt: -1 });
exports.SupportTicket = (0, mongoose_1.model)("SupportTicket", schema);
