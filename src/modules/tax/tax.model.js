"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaxRule = void 0;
const mongoose_1 = require("mongoose");
const taxSchema = new mongoose_1.Schema({ tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true }, name: { type: String, required: true }, code: { type: String, required: true }, rate: { type: Number, required: true, min: 0, max: 100 }, calculation: { type: String, enum: ["exclusive", "inclusive"], default: "exclusive" }, appliesTo: { type: String, enum: ["all", "delivery", "products"], default: "all" }, isActive: { type: Boolean, default: true }, branchIds: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Branch" }] }, { timestamps: true, versionKey: false });
taxSchema.index({ tenantId: 1, code: 1 }, { unique: true });
exports.TaxRule = (0, mongoose_1.model)("TaxRule", taxSchema);
