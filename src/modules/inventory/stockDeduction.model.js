"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderStockDeduction = void 0;
const mongoose_1 = require("mongoose");
const schema = new mongoose_1.Schema({ tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true }, orderId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Order", required: true }, branchId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Branch", required: true }, ingredients: [{ ingredientId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Ingredient" }, quantity: Number }], deductedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" } }, { timestamps: true, versionKey: false });
schema.index({ tenantId: 1, orderId: 1 }, { unique: true });
exports.OrderStockDeduction = (0, mongoose_1.model)("OrderStockDeduction", schema);
