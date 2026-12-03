"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = require("../config/database");
const logger_1 = require("../config/logger");
const subscription_model_1 = require("../modules/subscriptions/subscription.model");
/** Run hourly via cron/Task Scheduler. This reconciles local subscription state; it does not charge a card. */
async function run() {
    await (0, database_1.connectDatabase)();
    const now = new Date();
    const trialExpired = await subscription_model_1.Subscription.updateMany({ status: "trialing", trialEndsAt: { $lte: now } }, { $set: { status: "expired" } });
    const periodExpired = await subscription_model_1.Subscription.updateMany({ status: "active", currentPeriodEnd: { $lte: now } }, { $set: { status: "past_due" } });
    const overdue = await subscription_model_1.Invoice.updateMany({ status: "issued", dueAt: { $lte: now } }, { $set: { status: "overdue" } });
    logger_1.logger.info({ trialExpired: trialExpired.modifiedCount, periodExpired: periodExpired.modifiedCount, invoicesOverdue: overdue.modifiedCount }, "Billing maintenance completed");
}
run().then(() => process.exit(0)).catch(error => { logger_1.logger.error({ error }, "Billing maintenance failed"); process.exit(1); });
