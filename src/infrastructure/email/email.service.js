"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
exports.sendVerificationEmail = sendVerificationEmail;
exports.sendPasswordResetEmail = sendPasswordResetEmail;
exports.sendStaffInvitationEmail = sendStaffInvitationEmail;
exports.verifyEmailTransport = verifyEmailTransport;
const nodemailer_1 = __importDefault(require("nodemailer"));
const env_1 = require("../../config/env");
const logger_1 = require("../../config/logger");
let transporter = null;
function getTransporter() {
    if (!env_1.env.SMTP_HOST || !env_1.env.SMTP_USER || !env_1.env.SMTP_PASSWORD)
        return null;
    if (!transporter)
        transporter = nodemailer_1.default.createTransport({
            host: env_1.env.SMTP_HOST, port: env_1.env.SMTP_PORT, secure: env_1.env.smtpSecure,
            auth: { user: env_1.env.SMTP_USER, pass: env_1.env.SMTP_PASSWORD },
            pool: true, maxConnections: 5, maxMessages: 100
        });
    return transporter;
}
const escapeHtml = (value) => value.replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
function layout(title, content) {
    return `<!doctype html><html><body style="margin:0;background:#f5f3ef;font-family:Arial,sans-serif;color:#292521"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:36px 16px"><table role="presentation" width="600" style="max-width:600px;background:#fff;border:1px solid #e8e2d9;border-radius:14px;overflow:hidden" cellspacing="0" cellpadding="0"><tr><td style="background:#171310;padding:24px 32px;color:#f7f1e8;font-size:20px;font-weight:700">Fifty Taste</td></tr><tr><td style="padding:32px"><h1 style="font-size:22px;margin:0 0 16px">${escapeHtml(title)}</h1>${content}<p style="font-size:12px;color:#81796f;margin-top:32px">If you did not request this, you can safely ignore this email.</p></td></tr></table></td></tr></table></body></html>`;
}
async function sendEmail(to, subject, html, text) {
    const mailer = getTransporter();
    if (!mailer) {
        logger_1.logger.warn({ to, subject }, "SMTP is not configured; email was not delivered");
        return false;
    }
    try {
        await mailer.sendMail({
            from: { name: env_1.env.SMTP_FROM_NAME, address: env_1.env.SMTP_FROM_EMAIL }, to, subject, html, text
        });
        return true;
    }
    catch (error) {
        logger_1.logger.error({ error, to, subject }, "Email delivery failed");
        return false;
    }
}
async function sendVerificationEmail(to, firstName, token) {
    const url = `${env_1.env.FRONTEND_URL.replace(/\/$/, "")}/verify-email?token=${encodeURIComponent(token)}`;
    const html = layout("Verify your email", `<p>Hello ${escapeHtml(firstName)},</p><p>Please confirm your email address to help secure your Fifty Taste account.</p><p><a href="${url}" style="display:inline-block;background:#c9a45c;color:#171310;text-decoration:none;padding:12px 20px;border-radius:7px;font-weight:bold">Verify email address</a></p><p style="font-size:13px;color:#81796f">This link expires in ${env_1.env.EMAIL_VERIFICATION_TTL_HOURS} hours.</p>`);
    return sendEmail(to, "Verify your Fifty Taste email", html, `Hello ${firstName}, verify your email: ${url}`);
}
async function sendPasswordResetEmail(to, firstName, token) {
    const url = `${env_1.env.FRONTEND_URL.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
    const html = layout("Reset your password", `<p>Hello ${escapeHtml(firstName)},</p><p>We received a request to reset your password.</p><p><a href="${url}" style="display:inline-block;background:#c9a45c;color:#171310;text-decoration:none;padding:12px 20px;border-radius:7px;font-weight:bold">Reset password</a></p><p style="font-size:13px;color:#81796f">This link expires in ${env_1.env.PASSWORD_RESET_TTL_MINUTES} minutes.</p>`);
    return sendEmail(to, "Reset your Fifty Taste password", html, `Hello ${firstName}, reset your password: ${url}`);
}
async function sendStaffInvitationEmail(to, tenantName, inviterName, token) {
    const url = `${env_1.env.FRONTEND_URL.replace(/\/$/, "")}/accept-invitation?token=${encodeURIComponent(token)}`;
    const html = layout(`Invitation to ${escapeHtml(tenantName)}`, `<p>${escapeHtml(inviterName)} invited you to join <strong>${escapeHtml(tenantName)}</strong> on Fifty Taste.</p><p><a href="${url}" style="display:inline-block;background:#c9a45c;color:#171310;text-decoration:none;padding:12px 20px;border-radius:7px;font-weight:bold">Accept invitation</a></p><p style="font-size:13px;color:#81796f">The invitation expires in 7 days. Sign in or create an account using this email address before accepting.</p>`);
    return sendEmail(to, `You're invited to ${tenantName}`, html, `${inviterName} invited you to ${tenantName}. Accept: ${url}`);
}
async function verifyEmailTransport() {
    const mailer = getTransporter();
    if (!mailer)
        return { configured: false, verified: false };
    await mailer.verify();
    return { configured: true, verified: true };
}
