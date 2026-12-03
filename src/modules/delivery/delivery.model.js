"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeliveryZone = void 0;
const mongoose_1 = require("mongoose");
const zoneSchema = new mongoose_1.Schema({ tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true }, branchId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Branch", required: true, index: true }, name: { type: String, required: true }, areas: [{ type: String }], fee: { type: Number, required: true, min: 0 }, minimumOrder: { type: Number, default: 0, min: 0 }, estimatedMinutes: { type: Number, default: 45, min: 1 }, isActive: { type: Boolean, default: true } }, { timestamps: true, versionKey: false });
zoneSchema.index({ tenantId: 1, branchId: 1, name: 1 }, { unique: true });
exports.DeliveryZone = (0, mongoose_1.model)("DeliveryZone", zoneSchema);
