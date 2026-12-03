"use strict";
const { Tenant } = require("../modules/tenants/tenant.model");
const { Subscription, SubscriptionPlan } = require("../modules/subscriptions/subscription.model");

async function getStarterTrialPlan() {
  return SubscriptionPlan.findOneAndUpdate(
    { code: "starter-trial" },
    { $setOnInsert: {
      name: "Starter Trial", code: "starter-trial",
      description: "A 14-day introductory workspace trial for new restaurants.",
      price: 0, currency: "NGN", interval: "monthly", trialDays: 14,
      limits: { branches: 1, staff: 5, monthlyOrders: 500 },
      features: ["menu", "orders", "kitchen", "payments", "customers", "promotions", "reports", "inventory", "reservations", "delivery"],
      isActive: true, isPublic: true
    } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}

async function ensureTenantSubscription(tenantId) {
  const existing = await Subscription.findOne({ tenantId }).sort({ createdAt: -1 });
  if (existing) return existing;
  const plan = await getStarterTrialPlan();
  const now = new Date();
  const trialDays = Math.max(1, Number(plan.trialDays) || 14);
  const end = new Date(now.getTime() + trialDays * 86400000);
  return Subscription.create({
    tenantId, planId: plan._id, status: "trialing", billingInterval: plan.interval || "monthly",
    currency: plan.currency || "NGN", amount: 0, startsAt: now, currentPeriodStart: now,
    currentPeriodEnd: end, trialEndsAt: end, metadata: { source: "automatic_starter_trial" }
  });
}

async function ensureDefaultSubscriptions() {
  const plan = await getStarterTrialPlan();
  const tenants = await Tenant.find({ status: "active" }).select("_id").lean();
  let created = 0;
  for (const tenant of tenants) {
    const existing = await Subscription.exists({ tenantId: tenant._id });
    if (existing) continue;
    await ensureTenantSubscription(tenant._id);
    created += 1;
  }
  return { planId: String(plan._id), tenantsChecked: tenants.length, trialsCreated: created };
}
module.exports = { ensureDefaultSubscriptions, ensureTenantSubscription };
