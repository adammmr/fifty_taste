"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_routes_1 = __importDefault(require("../modules/auth/auth.routes"));
const tenant_routes_1 = __importDefault(require("../modules/tenants/tenant.routes"));
const branch_routes_1 = __importDefault(require("../modules/branches/branch.routes"));
const role_routes_1 = __importDefault(require("../modules/roles/role.routes"));
const membership_routes_1 = __importDefault(require("../modules/memberships/membership.routes"));
const customer_routes_1 = __importDefault(require("../modules/customers/customer.routes"));
const user_routes_1 = __importDefault(require("../modules/users/user.routes"));
const menu_routes_1 = __importDefault(require("../modules/menu/menu.routes"));
const order_routes_1 = __importDefault(require("../modules/orders/order.routes"));
const payment_routes_1 = __importDefault(require("../modules/payments/payment.routes"));
const inventory_routes_1 = __importDefault(require("../modules/inventory/inventory.routes"));
const kitchen_routes_1 = __importDefault(require("../modules/kitchen/kitchen.routes"));
const procurement_routes_1 = __importDefault(require("../modules/procurement/procurement.routes"));
const storefront_routes_1 = __importDefault(require("../modules/storefront/storefront.routes"));
const customer_portal_routes_1 = __importDefault(require("../modules/customer-portal/customer-portal.routes"));
const promotion_routes_1 = __importDefault(require("../modules/promotions/promotion.routes"));
const reservation_routes_1 = __importDefault(require("../modules/reservations/reservation.routes"));
const loyalty_routes_1 = __importDefault(require("../modules/customer-portal/loyalty.routes"));
const finance_routes_1 = __importDefault(require("../modules/finance/finance.routes"));
const tax_routes_1 = __importDefault(require("../modules/tax/tax.routes"));
const delivery_routes_1 = __importDefault(require("../modules/delivery/delivery.routes"));
const accounting_routes_1 = __importDefault(require("../modules/accounting/accounting.routes"));
const router = (0, express_1.Router)();
router.use("/auth", auth_routes_1.default);
router.use("/restaurant", tenant_routes_1.default);
router.use("/branches", branch_routes_1.default);
router.use("/roles", role_routes_1.default);
router.use("/memberships", membership_routes_1.default);
router.use("/customers", customer_routes_1.default);
router.use("/users", user_routes_1.default);
router.use("/menu", menu_routes_1.default);
router.use("/orders", order_routes_1.default);
router.use("/payments", payment_routes_1.default);
router.use("/inventory", inventory_routes_1.default);
router.use("/kitchen", kitchen_routes_1.default);
router.use("/procurement", procurement_routes_1.default);
router.use("/storefront", storefront_routes_1.default);
router.use("/customer-portal", customer_portal_routes_1.default);
router.use("/promotions", promotion_routes_1.default);
router.use("/reservations", reservation_routes_1.default);
router.use("/loyalty", loyalty_routes_1.default);


router.use("/finance", finance_routes_1.default);
router.use("/tax", tax_routes_1.default);
router.use("/delivery", delivery_routes_1.default);

router.use("/accounting", accounting_routes_1.default);

exports.default = router;
