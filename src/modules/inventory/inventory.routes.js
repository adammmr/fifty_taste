"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const validate_1 = require("../../core/middleware/validate");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const branch_model_1 = require("../branches/branch.model");
const inventory_model_1 = require("./inventory.model");
const menu_model_1 = require("../menu/menu.model");
const r = (0, express_1.Router)();
r.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
const oid = zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/);
const allowed = (req) => { const elevated = req.auth.membershipType === "owner" || req.auth.membershipType === "administrator"; if (req.query.branchId && !elevated && !req.auth.branchIds?.includes(String(req.query.branchId)))
    throw new AppError_1.AppError(403, "You are not assigned to this branch", "BRANCH_ACCESS_DENIED"); return req.query.branchId ? { branchId: String(req.query.branchId) } : elevated ? {} : { branchId: { $in: req.auth.branchIds ?? [] } }; };
r.get("/ingredients", (0, tenantContext_1.requirePermission)("inventory.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await inventory_model_1.Ingredient.find({ tenantId: req.auth.tenantId, ...(req.query.status ? { status: req.query.status } : {}) }).sort({ name: 1 }); res.json({ success: true, data }); }));
r.post("/ingredients", (0, tenantContext_1.requirePermission)("inventory.manage", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ name: zod_1.z.string().min(2).max(120), sku: zod_1.z.string().max(50).optional(), unit: zod_1.z.enum(["g", "kg", "ml", "l", "pcs", "pack", "portion"]), lowStockThreshold: zod_1.z.number().min(0).optional(), notes: zod_1.z.string().max(1000).optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await inventory_model_1.Ingredient.create({ tenantId: req.auth.tenantId, ...req.body }); res.status(201).json({ success: true, data }); }));
r.patch("/ingredients/:id", (0, tenantContext_1.requirePermission)("inventory.manage", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ name: zod_1.z.string().min(2).max(120).optional(), sku: zod_1.z.string().max(50).optional(), unit: zod_1.z.enum(["g", "kg", "ml", "l", "pcs", "pack", "portion"]).optional(), lowStockThreshold: zod_1.z.number().min(0).optional(), status: zod_1.z.enum(["active", "inactive"]).optional(), notes: zod_1.z.string().max(1000).optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await inventory_model_1.Ingredient.findOneAndUpdate({ _id: req.params.id, tenantId: req.auth.tenantId }, { $set: req.body }, { new: true, runValidators: true }); if (!data)
    throw new AppError_1.AppError(404, "Ingredient not found", "INGREDIENT_NOT_FOUND"); res.json({ success: true, data }); }));
r.get("/stock", (0, tenantContext_1.requirePermission)("inventory.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = { tenantId: req.auth.tenantId, ...allowed(req) }; const data = await inventory_model_1.StockLevel.find(filter).populate("branchId", "name code").populate("ingredientId", "name sku unit lowStockThreshold").sort({ updatedAt: -1 }); res.json({ success: true, data }); }));
r.post("/stock/movements", (0, tenantContext_1.requirePermission)("inventory.manage", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ branchId: oid, ingredientId: oid, type: zod_1.z.enum(["opening", "purchase", "adjustment_in", "adjustment_out", "waste", "return"]), quantity: zod_1.z.number().positive(), unitCost: zod_1.z.number().min(0).optional(), reference: zod_1.z.string().max(100).optional(), note: zod_1.z.string().max(500).optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const b = req.body; if (req.auth.membershipType !== "owner" && req.auth.membershipType !== "administrator" && !req.auth.branchIds?.includes(b.branchId))
    throw new AppError_1.AppError(403, "You are not assigned to this branch", "BRANCH_ACCESS_DENIED"); const [branch, ingredient] = await Promise.all([branch_model_1.Branch.findOne({ _id: b.branchId, tenantId: req.auth.tenantId, status: "active" }), inventory_model_1.Ingredient.findOne({ _id: b.ingredientId, tenantId: req.auth.tenantId, status: "active" })]); if (!branch || !ingredient)
    throw new AppError_1.AppError(400, "Invalid branch or ingredient", "INVALID_STOCK_REFERENCE"); const outgoing = ["adjustment_out", "waste"].includes(b.type); let stock = await inventory_model_1.StockLevel.findOne({ tenantId: req.auth.tenantId, branchId: b.branchId, ingredientId: b.ingredientId }); if (!stock) {
    if (outgoing)
        throw new AppError_1.AppError(409, "Insufficient stock", "INSUFFICIENT_STOCK");
    stock = await inventory_model_1.StockLevel.create({ tenantId: req.auth.tenantId, branchId: b.branchId, ingredientId: b.ingredientId, quantity: 0, averageUnitCost: b.unitCost ?? 0 });
} if (outgoing) {
    const updated = await inventory_model_1.StockLevel.findOneAndUpdate({ _id: stock._id, quantity: { $gte: b.quantity } }, { $inc: { quantity: -b.quantity } }, { new: true });
    if (!updated)
        throw new AppError_1.AppError(409, "Insufficient stock", "INSUFFICIENT_STOCK");
    stock = updated;
}
else {
    const next = stock.quantity + b.quantity;
    const cost = b.unitCost ?? stock.averageUnitCost;
    stock.averageUnitCost = next > 0 ? ((stock.quantity * stock.averageUnitCost) + (b.quantity * cost)) / next : cost;
    stock.quantity = next;
    await stock.save();
} const movement = await inventory_model_1.StockMovement.create({ tenantId: req.auth.tenantId, branchId: b.branchId, ingredientId: b.ingredientId, type: b.type, quantity: outgoing ? -b.quantity : b.quantity, unitCost: b.unitCost ?? 0, reference: b.reference, note: b.note, performedBy: req.auth.userId }); res.status(201).json({ success: true, data: { movement, stock } }); }));
r.get("/movements", (0, tenantContext_1.requirePermission)("inventory.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const page = Math.max(1, Number(req.query.page) || 1), limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30)); const filter = { tenantId: req.auth.tenantId, ...allowed(req) }; if (req.query.ingredientId)
    filter.ingredientId = req.query.ingredientId; const [data, total] = await Promise.all([inventory_model_1.StockMovement.find(filter).populate("ingredientId", "name unit sku").populate("branchId", "name code").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), inventory_model_1.StockMovement.countDocuments(filter)]); res.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }); }));
r.put("/recipes/:productId", (0, tenantContext_1.requirePermission)("inventory.manage", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ yieldQuantity: zod_1.z.number().int().min(1).default(1), notes: zod_1.z.string().max(500).optional(), ingredients: zod_1.z.array(zod_1.z.object({ ingredientId: oid, quantity: zod_1.z.number().positive() })).min(1) }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const product = await menu_model_1.MenuProduct.findOne({ _id: req.params.productId, tenantId: req.auth.tenantId }); if (!product)
    throw new AppError_1.AppError(404, "Menu product not found", "PRODUCT_NOT_FOUND"); const ids = [...new Set(req.body.ingredients.map((x) => x.ingredientId))]; const count = await inventory_model_1.Ingredient.countDocuments({ tenantId: req.auth.tenantId, _id: { $in: ids }, status: "active" }); if (count !== ids.length)
    throw new AppError_1.AppError(400, "One or more ingredients are invalid", "INVALID_INGREDIENT"); const data = await inventory_model_1.Recipe.findOneAndUpdate({ tenantId: req.auth.tenantId, productId: product._id }, { $set: { tenantId: req.auth.tenantId, productId: product._id, ...req.body } }, { new: true, upsert: true, runValidators: true }); res.json({ success: true, data }); }));
r.get("/low-stock", (0, tenantContext_1.requirePermission)("inventory.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const rows = await inventory_model_1.StockLevel.find({ tenantId: req.auth.tenantId, ...allowed(req) }).populate("ingredientId", "name sku unit lowStockThreshold").populate("branchId", "name code"); const data = rows.filter((x) => x.quantity <= (x.ingredientId?.lowStockThreshold ?? 0)); res.json({ success: true, data, count: data.length }); }));
exports.default = r;
