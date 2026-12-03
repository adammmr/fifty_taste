"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deductOrderIngredients = deductOrderIngredients;
const mongoose_1 = __importDefault(require("mongoose"));
const order_model_1 = require("../orders/order.model");
const inventory_model_1 = require("./inventory.model");
const stockDeduction_model_1 = require("./stockDeduction.model");
const AppError_1 = require("../../core/errors/AppError");
/** Deducts recipe quantities exactly once when the kitchen accepts an order. */
async function deductOrderIngredients(orderId, tenantId, userId) {
    const session = await mongoose_1.default.startSession();
    try {
        await session.withTransaction(async () => {
            const order = await order_model_1.Order.findOne({ _id: orderId, tenantId }).session(session);
            if (!order)
                throw new AppError_1.AppError(404, "Order not found", "ORDER_NOT_FOUND");
            const already = await stockDeduction_model_1.OrderStockDeduction.findOne({ tenantId, orderId }).session(session);
            if (already)
                return;
            const productIds = [...new Set(order.items.map((x) => String(x.productId)))];
            const recipes = await inventory_model_1.Recipe.find({ tenantId, productId: { $in: productIds } }).session(session).lean();
            const recipeByProduct = new Map(recipes.map((x) => [String(x.productId), x]));
            const required = new Map();
            for (const item of order.items) {
                const recipe = recipeByProduct.get(String(item.productId));
                if (!recipe)
                    continue; // Products without recipes are not inventory-controlled yet.
                for (const ingredient of recipe.ingredients) {
                    const key = String(ingredient.ingredientId);
                    required.set(key, (required.get(key) || 0) + (ingredient.quantity / Math.max(1, recipe.yieldQuantity || 1)) * item.quantity);
                }
            }
            for (const [ingredientId, quantity] of required) {
                const stock = await inventory_model_1.StockLevel.findOneAndUpdate({ tenantId, branchId: order.branchId, ingredientId, quantity: { $gte: quantity } }, { $inc: { quantity: -quantity } }, { new: true, session });
                if (!stock)
                    throw new AppError_1.AppError(409, `Insufficient stock for ingredient ${ingredientId}; order remains unaccepted`, "INSUFFICIENT_RECIPE_STOCK");
                await inventory_model_1.StockMovement.create([{ tenantId, branchId: order.branchId, ingredientId, type: "sale", quantity: -quantity, reference: `ORDER:${order.orderNumber}`, note: "Automatic recipe deduction when order entered preparation", performedBy: userId }], { session });
            }
            await stockDeduction_model_1.OrderStockDeduction.create([{ tenantId, orderId: order._id, branchId: order.branchId, ingredients: [...required].map(([ingredientId, quantity]) => ({ ingredientId, quantity })), deductedBy: userId }], { session });
        });
    }
    finally {
        await session.endSession();
    }
}
