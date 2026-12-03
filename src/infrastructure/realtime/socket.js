"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initialiseRealtime = initialiseRealtime;
exports.realtime = realtime;
exports.emitTenant = emitTenant;
exports.emitBranch = emitBranch;
exports.emitCustomer = emitCustomer;
const socket_io_1 = require("socket.io");
const env_1 = require("../../config/env");
const tokens_1 = require("../../core/utils/tokens");
const membership_model_1 = require("../../modules/memberships/membership.model");
const tenant_model_1 = require("../../modules/tenants/tenant.model");
const customerProfile_model_1 = require("../../modules/customers/customerProfile.model");
const logger_1 = require("../../config/logger");
let io;
function initialiseRealtime(server) {
    io = new socket_io_1.Server(server, { cors: { origin: env_1.env.origins, credentials: true }, transports: ["websocket", "polling"] });
    io.use(async (socket, next) => {
        try {
            const raw = socket.handshake.auth?.token || socket.handshake.headers.authorization?.replace(/^Bearer /, "");
            if (!raw)
                return next(new Error("Authentication required"));
            const payload = (0, tokens_1.verifyAccessToken)(String(raw));
            if (!payload.tenantId)
                return next(new Error("Select a restaurant context first"));
            const tenant = await tenant_model_1.Tenant.findOne({ _id: payload.tenantId, slug: env_1.env.RESTAURANT_SLUG, status: "active" }).select("_id").lean();
            if (!tenant)
                return next(new Error("Restaurant is unavailable"));
            if (payload.customerId && payload.membershipType === "customer") {
                const customer = await customerProfile_model_1.CustomerProfile.findOne({ _id: payload.customerId, userId: payload.sub, tenantId: payload.tenantId, status: "active" }).select("_id").lean();
                if (!customer)
                    return next(new Error("Customer access is no longer active"));
                socket.data.auth = { userId: String(payload.sub), tenantId: String(payload.tenantId), customerId: String(payload.customerId), isCustomer: true, branchIds: [], membershipType: "customer" };
            }
            else {
                if (!payload.membershipId)
                    return next(new Error("Select a restaurant context first"));
                const membership = await membership_model_1.Membership.findOne({ _id: payload.membershipId, userId: payload.sub, tenantId: payload.tenantId, status: "active" }).lean();
                if (!membership)
                    return next(new Error("Restaurant access is no longer active"));
                socket.data.auth = { userId: String(payload.sub), tenantId: String(payload.tenantId), branchIds: (membership.branchIds || []).map((x) => String(x)), membershipType: membership.membershipType };
            }
            next();
        }
        catch {
            next(new Error("Invalid or expired access token"));
        }
    });
    io.on("connection", socket => {
        const a = socket.data.auth;
        if (a.isCustomer) {
            socket.join(`tenant:${a.tenantId}:customer:${a.customerId}`);
            return;
        }
        socket.join(`tenant:${a.tenantId}`);
        for (const branchId of a.branchIds)
            socket.join(`tenant:${a.tenantId}:branch:${branchId}`);
        socket.on("branch:subscribe", async (branchId, ack) => {
            const allowed = a.membershipType === "owner" || a.membershipType === "administrator" || a.branchIds.includes(String(branchId));
            if (!allowed)
                return ack?.({ success: false, message: "Branch access denied" });
            await socket.join(`tenant:${a.tenantId}:branch:${branchId}`);
            ack?.({ success: true });
        });
    });
    logger_1.logger.info("Realtime Socket.IO service initialised");
    return io;
}
function realtime() { return io; }
function emitTenant(tenantId, event, payload) { io?.to(`tenant:${tenantId}`).emit(event, payload); }
function emitBranch(tenantId, branchId, event, payload) { io?.to(`tenant:${tenantId}:branch:${branchId}`).emit(event, payload); }
function emitCustomer(tenantId, customerId, event, payload) { io?.to(`tenant:${tenantId}:customer:${customerId}`).emit(event, payload); }
