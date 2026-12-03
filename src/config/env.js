"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const zod_1 = require("zod");
dotenv_1.default.config();
const schema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(["development", "test", "production"]).default("development"),
    PORT: zod_1.z.coerce.number().int().positive().default(7001),
    API_PREFIX: zod_1.z.string().default("/api/v1"),
    APP_NAME: zod_1.z.string().default("Fifty Taste"),
    RESTAURANT_NAME: zod_1.z.string().default("Fifty Taste"),
    RESTAURANT_SLUG: zod_1.z.string().regex(/^[a-z0-9-]{2,80}$/).default("taste-garden-demo"),
    SINGLE_RESTAURANT_MODE: zod_1.z.string().default("true"),
    WEB_ORIGINS: zod_1.z.string().default("http://localhost:7001"),
    MONGODB_URI: zod_1.z.string().min(1),
    JWT_ACCESS_SECRET: zod_1.z.string().min(32),
    JWT_REFRESH_SECRET: zod_1.z.string().min(32),
    PLATFORM_JWT_SECRET: zod_1.z.string().min(32).optional(),
    JWT_ACCESS_TTL: zod_1.z.string().default("15m"),
    JWT_REFRESH_TTL_DAYS: zod_1.z.coerce.number().int().positive().default(30),
    PASSWORD_RESET_TTL_MINUTES: zod_1.z.coerce.number().positive().default(30),
    EMAIL_VERIFICATION_TTL_HOURS: zod_1.z.coerce.number().positive().default(24),
    REDIS_URL: zod_1.z.string().default("redis://127.0.0.1:6379"),
    REDIS_ENABLED: zod_1.z.string().default("false"),
    LOG_LEVEL: zod_1.z.string().default("info"),
    COOKIE_SECURE: zod_1.z.string().default("false"),
    COOKIE_SAME_SITE: zod_1.z.enum(["lax", "strict", "none"]).default("lax"),
    FRONTEND_URL: zod_1.z.string().url().default("http://localhost:7001"),
    SMTP_HOST: zod_1.z.string().optional(),
    SMTP_PORT: zod_1.z.coerce.number().int().positive().default(587),
    SMTP_SECURE: zod_1.z.string().default("false"),
    SMTP_USER: zod_1.z.string().optional(),
    SMTP_PASSWORD: zod_1.z.string().optional(),
    SMTP_FROM_NAME: zod_1.z.string().default("Fifty Taste"),
    SMTP_FROM_EMAIL: zod_1.z.string().email().default("no-reply@example.com"),
    PAYSTACK_SECRET_KEY: zod_1.z.string().optional(),
    PAYSTACK_BASE_URL: zod_1.z.string().url().default("https://api.paystack.co"),
    PAYSTACK_CALLBACK_URL: zod_1.z.string().url().optional()
});
const parsed = schema.safeParse(process.env);
if (!parsed.success) {
    console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
    throw new Error("Environment validation failed");
}
exports.env = {
    ...parsed.data,
    origins: [...new Set([...parsed.data.WEB_ORIGINS.split(",").map(v => v.trim()).filter(Boolean), `http://localhost:${parsed.data.PORT}`, `http://127.0.0.1:${parsed.data.PORT}`]),],
    redisEnabled: parsed.data.REDIS_ENABLED === "true",
    cookieSecure: parsed.data.COOKIE_SECURE === "true",
    smtpSecure: parsed.data.SMTP_SECURE === "true"
};
