"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomerCart = void 0;
const mongoose_1 = require("mongoose");
const cartLine = new mongoose_1.Schema({ productId: { type: mongoose_1.Schema.Types.ObjectId, ref: "MenuProduct", required: true }, quantity: { type: Number, min: 1, max: 30, required: true }, modifierOptionIds: [{ type: mongoose_1.Schema.Types.ObjectId }], notes: { type: String, maxlength: 500 } }, { _id: false });
const cartSchema = new mongoose_1.Schema({ tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true }, customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CustomerProfile", required: true, index: true }, branchId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Branch", required: true }, items: { type: [cartLine], default: [] }, promoCode: String }, { timestamps: true, versionKey: false });
cartSchema.index({ tenantId: 1, customerId: 1 }, { unique: true });
exports.CustomerCart = (0, mongoose_1.model)("CustomerCart", cartSchema);
