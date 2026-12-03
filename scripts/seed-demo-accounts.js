"use strict";
require("dotenv/config");
const mongoose = require("mongoose");
const argon2 = require("argon2");
const { User } = require("../src/modules/users/user.model");
const { Tenant } = require("../src/modules/tenants/tenant.model");
const { Role } = require("../src/modules/roles/role.model");
const { Membership } = require("../src/modules/memberships/membership.model");
const { Branch } = require("../src/modules/branches/branch.model");
const { CustomerProfile } = require("../src/modules/customers/customerProfile.model");

const DEMO = {
  platformAdmin: { email: process.env.SEED_PLATFORM_ADMIN_EMAIL || "platform.admin@fiftytaste.test", name: "Fifty Taste Platform Admin" },
  tenant: { name: process.env.RESTAURANT_NAME || "Fifty Taste", slug: process.env.RESTAURANT_SLUG || process.env.SEED_TENANT_SLUG || "taste-garden-demo", email: process.env.SMTP_FROM_EMAIL || "hello@fiftytaste.test" },
  users: [
    { key: "owner", firstName: "Olivia", lastName: "Owner", email: process.env.SEED_OWNER_EMAIL || "owner@tastegarden.test", role: "owner", type: "owner" },
    { key: "manager", firstName: "Michael", lastName: "Manager", email: process.env.SEED_MANAGER_EMAIL || "manager@tastegarden.test", role: "manager", type: "manager" },
    { key: "staff", firstName: "Sarah", lastName: "Staff", email: process.env.SEED_STAFF_EMAIL || "staff@tastegarden.test", role: "staff", type: "staff" },
    { key: "customer", firstName: "Daniel", lastName: "Customer", email: process.env.SEED_CUSTOMER_EMAIL || "customer@tastegarden.test", role: "customer", type: "customer" }
  ]
};

async function main() {
  const uri = process.env.MONGODB_URI;
  const password = process.env.DEMO_SEED_PASSWORD;
  if (!uri) throw new Error("MONGODB_URI is required.");
  if (!password || password.length < 12) throw new Error("Set DEMO_SEED_PASSWORD to a development-only password of at least 12 characters.");

  await mongoose.connect(uri);
  const passwordHash = await argon2.hash(password);


  const tenant = await Tenant.findOneAndUpdate(
    { slug: DEMO.tenant.slug },
    { $set: { name: DEMO.tenant.name, status: "active", contactEmail: DEMO.tenant.email, timezone: "Africa/Lagos", currency: "NGN" } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  const branch = await Branch.findOneAndUpdate(
    { tenantId: tenant._id, code: "LAG-001" },
    { $set: { name: "Lekki Main Branch", code: "LAG-001", email: DEMO.tenant.email, address: { street: "Demo Road", city: "Lekki", state: "Lagos", country: "Nigeria" }, timezone: "Africa/Lagos", status: "active" } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  const roleDefinitions = [
    { key: "owner", name: "Owner", description: "Full restaurant workspace access", permissions: ["*"], isSystem: true },
    { key: "manager", name: "Manager", description: "Manage daily restaurant operations", permissions: ["branches.view", "menu.view", "menu.create", "menu.update", "orders.view", "orders.create", "orders.update", "kitchen.view", "customers.view", "customers.create", "promotions.view", "reports.view", "inventory.view", "reservations.view", "reservations.update"], isSystem: true },
    { key: "staff", name: "Staff", description: "Front-of-house and order operations", permissions: ["branches.view", "menu.view", "orders.view", "orders.create", "orders.update", "kitchen.view", "customers.view", "reservations.view"], isSystem: true }
  ];
  const roles = {};
  for (const definition of roleDefinitions) {
    roles[definition.key] = await Role.findOneAndUpdate(
      { tenantId: tenant._id, key: definition.key },
      { $set: definition },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  }

  const seeded = {};
  for (const item of DEMO.users) {
    const user = await User.findOneAndUpdate(
      { email: item.email.toLowerCase() },
      { $set: { firstName: item.firstName, lastName: item.lastName, status: "active", emailVerified: true }, $setOnInsert: { email: item.email.toLowerCase(), passwordHash } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    seeded[item.key] = user;

    if (item.type === "customer") {
      await CustomerProfile.findOneAndUpdate(
        { tenantId: tenant._id, userId: user._id },
        { $setOnInsert: { tenantId: tenant._id, userId: user._id, customerNumber: "C-DEMO-0001", addresses: [{ label: "Home", recipientName: `${item.firstName} ${item.lastName}`, street: "Demo Road", city: "Lekki", state: "Lagos", country: "Nigeria", isDefault: true }], loyaltyTier: "standard", loyaltyPoints: 250, marketingConsent: false, status: "active" } },
        { upsert: true, setDefaultsOnInsert: true }
      );
      continue;
    }

    await Membership.findOneAndUpdate(
      { userId: user._id, tenantId: tenant._id },
      { $set: { roleId: roles[item.role]._id, branchIds: [branch._id], membershipType: item.type, status: "active", joinedAt: new Date() }, $setOnInsert: { userId: user._id, tenantId: tenant._id } },
      { upsert: true, setDefaultsOnInsert: true }
    );
  }


  console.log("\nFifty Taste demo accounts are ready (password is DEMO_SEED_PASSWORD for accounts created by this script):");
  console.log(`Restaurant: ${tenant.name} (${tenant.slug})`);
  console.log(`Owner: ${DEMO.users[0].email}`);
  console.log(`Manager: ${DEMO.users[1].email}`);
  console.log(`Staff: ${DEMO.users[2].email}`);
  console.log(`Customer storefront login: ${DEMO.users[3].email}`);
  console.log(`Storefront URL: http://localhost:7001/storefront.html`);
  console.log("Existing accounts keep their existing passwords; the seed password is only applied when an account is first created.");
}

main().catch(error => { console.error("Demo account seeding failed:", error); process.exitCode = 1; }).finally(async () => { await mongoose.disconnect().catch(() => undefined); });
