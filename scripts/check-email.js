"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const email_service_1 = require("../src/infrastructure/email/email.service");
async function main() {
    const result = await (0, email_service_1.verifyEmailTransport)();
    if (!result.configured) {
        console.error("SMTP is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASSWORD in .env.");
        process.exitCode = 1;
        return;
    }
    console.log("SMTP connection verified successfully.");
}
main().catch(error => {
    console.error("SMTP verification failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
});
