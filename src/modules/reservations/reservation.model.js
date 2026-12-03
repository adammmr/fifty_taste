"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Reservation = void 0;
const mongoose_1 = require("mongoose");
const schema = new mongoose_1.Schema({ tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true }, branchId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Branch", required: true, index: true }, customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CustomerProfile", required: true, index: true }, reservationNumber: { type: String, required: true }, date: { type: Date, required: true, index: true }, time: { type: String, required: true }, partySize: { type: Number, required: true, min: 1, max: 30 }, customerName: { type: String, required: true }, customerPhone: { type: String, required: true }, customerEmail: String, occasion: String, notes: { type: String, maxlength: 1000 }, status: { type: String, enum: ["requested", "confirmed", "seated", "completed", "cancelled", "rejected"], default: "requested", index: true }, tableLabel: String, internalNote: String }, { timestamps: true, versionKey: false });
schema.index({ tenantId: 1, reservationNumber: 1 }, { unique: true });
schema.index({ tenantId: 1, branchId: 1, date: 1, time: 1 });
exports.Reservation = (0, mongoose_1.model)("Reservation", schema);
