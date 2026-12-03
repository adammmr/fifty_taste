"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
const express_1 = __importDefault(require("express"));
const path_1 = __importDefault(require("node:path"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const compression_1 = __importDefault(require("compression"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const pino_http_1 = __importDefault(require("pino-http"));
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const env_1 = require("./config/env");
const logger_1 = require("./config/logger");
const requestContext_1 = require("./core/middleware/requestContext");
const errorHandler_1 = require("./core/middleware/errorHandler");
const routes_1 = __importDefault(require("./routes"));
const openapi_1 = require("./docs/openapi");
exports.app = (0, express_1.default)();
exports.app.disable("x-powered-by");
exports.app.set("trust proxy", 1);
exports.app.use(requestContext_1.requestContext);
exports.app.use((0, helmet_1.default)({
    contentSecurityPolicy: { directives: {
        defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"], imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'", "ws:", "wss:"], objectSrc: ["'none'"], frameAncestors: ["'self'"]
    } }
}));
exports.app.use((0, cors_1.default)({
    origin(origin, callback) {
        if (!origin || env_1.env.origins.includes(origin))
            return callback(null, true);
        return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true
}));
exports.app.use((0, compression_1.default)());
exports.app.use(express_1.default.json({ limit: "1mb", verify: (req, _res, buffer) => { req.rawBody = Buffer.from(buffer); } }));
exports.app.use(express_1.default.urlencoded({ extended: true, limit: "1mb" }));
exports.app.use((0, cookie_parser_1.default)());
exports.app.use((0, pino_http_1.default)({ logger: logger_1.logger }));
exports.app.get("/app-config.js", (_req, res) => { res.type("application/javascript").send(`window.FT_CONFIG = Object.freeze({ restaurantName: ${JSON.stringify(env_1.env.RESTAURANT_NAME)}, restaurantSlug: ${JSON.stringify(env_1.env.RESTAURANT_SLUG)} });`); });
exports.app.get("/health", (_req, res) => res.json({ success: true, status: "healthy", service: env_1.env.APP_NAME }));
exports.app.get("/ready", (_req, res) => res.json({ success: true, status: "ready" }));
exports.app.use("/api/docs", swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(openapi_1.openApiDocument));
exports.app.use(env_1.env.API_PREFIX, routes_1.default);
// Public restaurant website is the default root; staff workspace remains at /index.html.
exports.app.get("/", (_req, res) => res.sendFile(path_1.default.join(__dirname, "..", "public", "home.html")));
// Serve the connected admin and public frontends from the same origin.
exports.app.use(express_1.default.static(path_1.default.join(__dirname, "..", "public"), { extensions: ["html"] }));
exports.app.use(errorHandler_1.notFound);
exports.app.use(errorHandler_1.errorHandler);
