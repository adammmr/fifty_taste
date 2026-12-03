"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const node_crypto_1 = require("node:crypto");
const zod_1 = require("zod");
const authenticate_1 = require("../../core/middleware/authenticate");
const tenantContext_1 = require("../../core/middleware/tenantContext");
const validate_1 = require("../../core/middleware/validate");
const asyncHandler_1 = require("../../core/utils/asyncHandler");
const AppError_1 = require("../../core/errors/AppError");
const branch_model_1 = require("../branches/branch.model");
const inventory_model_1 = require("../inventory/inventory.model");
const procurement_model_1 = require("./procurement.model");
const r = (0, express_1.Router)();
r.use(authenticate_1.authenticate, tenantContext_1.requireTenantContext);
const oid = zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/);
const branchAllowed = (req, id) => req.auth.membershipType === "owner" || req.auth.membershipType === "administrator" || req.auth.branchIds?.includes(id);
const nextNumber = () => `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${(0, node_crypto_1.randomBytes)(3).toString("hex").toUpperCase()}`;
r.get("/suppliers", (0, tenantContext_1.requirePermission)("procurement.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await procurement_model_1.Supplier.find({ tenantId: req.auth.tenantId, ...(req.query.status ? { status: req.query.status } : {}) }).sort({ name: 1 }); res.json({ success: true, data }); }));
r.post("/suppliers", (0, tenantContext_1.requirePermission)("procurement.manage", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ name: zod_1.z.string().min(2).max(150), contactName: zod_1.z.string().max(120).optional(), email: zod_1.z.string().email().optional(), phone: zod_1.z.string().max(40).optional(), address: zod_1.z.string().max(500).optional(), notes: zod_1.z.string().max(1000).optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await procurement_model_1.Supplier.create({ tenantId: req.auth.tenantId, ...req.body }); res.status(201).json({ success: true, data }); }));
r.patch("/suppliers/:id", (0, tenantContext_1.requirePermission)("procurement.manage", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ name: zod_1.z.string().min(2).max(150).optional(), contactName: zod_1.z.string().max(120).optional(), email: zod_1.z.string().email().optional(), phone: zod_1.z.string().max(40).optional(), address: zod_1.z.string().max(500).optional(), notes: zod_1.z.string().max(1000).optional(), status: zod_1.z.enum(["active", "inactive"]).optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const data = await procurement_model_1.Supplier.findOneAndUpdate({ _id: req.params.id, tenantId: req.auth.tenantId }, { $set: req.body }, { new: true, runValidators: true }); if (!data)
    throw new AppError_1.AppError(404, "Supplier not found", "SUPPLIER_NOT_FOUND"); res.json({ success: true, data }); }));
r.get("/purchase-orders", (0, tenantContext_1.requirePermission)("procurement.view", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const filter = { tenantId: req.auth.tenantId }; if (req.query.branchId) {
    if (!branchAllowed(req, String(req.query.branchId)))
        throw new AppError_1.AppError(403, "Branch access denied", "BRANCH_ACCESS_DENIED");
    filter.branchId = req.query.branchId;
}
else if (!["owner", "administrator"].includes(req.auth.membershipType))
    filter.branchId = { $in: req.auth.branchIds }; const data = await procurement_model_1.PurchaseOrder.find(filter).populate("supplierId", "name phone email").populate("branchId", "name code").sort({ createdAt: -1 }).limit(100); res.json({ success: true, data }); }));
r.post("/purchase-orders", (0, tenantContext_1.requirePermission)("procurement.manage", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ branchId: oid, supplierId: oid, notes: zod_1.z.string().max(1000).optional(), items: zod_1.z.array(zod_1.z.object({ ingredientId: oid, quantity: zod_1.z.number().positive(), unitCost: zod_1.z.number().min(0), description: zod_1.z.string().max(250).optional() })).min(1).max(100) }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const b = req.body; if (!branchAllowed(req, b.branchId))
    throw new AppError_1.AppError(403, "Branch access denied", "BRANCH_ACCESS_DENIED"); const [branch, supplier] = await Promise.all([branch_model_1.Branch.findOne({ _id: b.branchId, tenantId: req.auth.tenantId, status: "active" }), procurement_model_1.Supplier.findOne({ _id: b.supplierId, tenantId: req.auth.tenantId, status: "active" })]); if (!branch || !supplier)
    throw new AppError_1.AppError(400, "Invalid branch or supplier", "INVALID_PURCHASE_REFERENCE"); const ids = [...new Set(b.items.map((x) => x.ingredientId))]; const count = await inventory_model_1.Ingredient.countDocuments({ tenantId: req.auth.tenantId, _id: { $in: ids }, status: "active" }); if (count !== ids.length)
    throw new AppError_1.AppError(400, "Invalid ingredient in purchase order", "INVALID_INGREDIENT"); const items = b.items.map((x) => ({ ...x, receivedQuantity: 0 })); const subtotal = items.reduce((s, x) => s + x.quantity * x.unitCost, 0); const data = await procurement_model_1.PurchaseOrder.create({ tenantId: req.auth.tenantId, branchId: b.branchId, supplierId: b.supplierId, purchaseOrderNumber: nextNumber(), items, subtotal, notes: b.notes, createdBy: req.auth.userId, status: "submitted" }); res.status(201).json({ success: true, data }); }));
r.post("/purchase-orders/:id/receive", (0, tenantContext_1.requirePermission)("procurement.receive", "*"), (0, validate_1.validate)(zod_1.z.object({ body: zod_1.z.object({ items: zod_1.z.array(zod_1.z.object({ ingredientId: oid, quantity: zod_1.z.number().positive() })).min(1), reference: zod_1.z.string().max(100).optional(), note: zod_1.z.string().max(500).optional() }) })), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const po = await procurement_model_1.PurchaseOrder.findOne({ _id: req.params.id, tenantId: req.auth.tenantId }); if (!po)
    throw new AppError_1.AppError(404, "Purchase order not found", "PURCHASE_ORDER_NOT_FOUND"); if (!branchAllowed(req, String(po.branchId)))
    throw new AppError_1.AppError(403, "Branch access denied", "BRANCH_ACCESS_DENIED"); if (["received", "cancelled", "draft"].includes(po.status))
    throw new AppError_1.AppError(409, "This purchase order cannot receive stock", "PURCHASE_ORDER_NOT_RECEIVABLE"); const received = []; for (const line of req.body.items) {
    const poLine = po.items.find((x) => String(x.ingredientId) === line.ingredientId);
    if (!poLine)
        throw new AppError_1.AppError(400, "Ingredient is not on this purchase order", "UNORDERED_INGREDIENT");
    if (poLine.receivedQuantity + line.quantity > poLine.quantity + 1e-8)
        throw new AppError_1.AppError(409, "Received quantity exceeds ordered quantity", "OVER_RECEIPT");
    let stock = await inventory_model_1.StockLevel.findOne({ tenantId: req.auth.tenantId, branchId: po.branchId, ingredientId: line.ingredientId });
    if (!stock)
        stock = await inventory_model_1.StockLevel.create({ tenantId: req.auth.tenantId, branchId: po.branchId, ingredientId: line.ingredientId, quantity: 0, averageUnitCost: poLine.unitCost });
    const next = stock.quantity + line.quantity;
    stock.averageUnitCost = next ? ((stock.quantity * stock.averageUnitCost) + (line.quantity * poLine.unitCost)) / next : poLine.unitCost;
    stock.quantity = next;
    await stock.save();
    poLine.receivedQuantity += line.quantity;
    await inventory_model_1.StockMovement.create({ tenantId: req.auth.tenantId, branchId: po.branchId, ingredientId: line.ingredientId, type: "purchase", quantity: line.quantity, unitCost: poLine.unitCost, reference: req.body.reference || po.purchaseOrderNumber, note: req.body.note || "Purchase order receipt", performedBy: req.auth.userId });
    received.push({ ingredientId: line.ingredientId, received: line.quantity, stockQuantity: stock.quantity });
} const complete = po.items.every((x) => x.receivedQuantity >= x.quantity); const partial = po.items.some((x) => x.receivedQuantity > 0); po.status = complete ? "received" : partial ? "partially_received" : "submitted"; if (complete)
    po.receivedAt = new Date(); await po.save(); res.json({ success: true, message: "Stock receipt recorded", data: { purchaseOrder: po, received } }); }));
r.post("/purchase-orders/:id/cancel", (0, tenantContext_1.requirePermission)("procurement.manage", "*"), (0, asyncHandler_1.asyncHandler)(async (req, res) => { const po = await procurement_model_1.PurchaseOrder.findOne({ _id: req.params.id, tenantId: req.auth.tenantId }); if (!po)
    throw new AppError_1.AppError(404, "Purchase order not found", "PURCHASE_ORDER_NOT_FOUND"); if (po.status !== "submitted" || po.items.some((x) => x.receivedQuantity > 0))
    throw new AppError_1.AppError(409, "Only unreceived submitted purchase orders can be cancelled", "PURCHASE_ORDER_NOT_CANCELLABLE"); po.status = "cancelled"; await po.save(); res.json({ success: true, data: po }); }));
exports.default = r;
