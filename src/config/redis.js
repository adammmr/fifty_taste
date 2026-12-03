"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.redis = void 0;
exports.connectRedis = connectRedis;
const ioredis_1 = __importDefault(require("ioredis"));
const env_1 = require("./env");
const logger_1 = require("./logger");
exports.redis = env_1.env.redisEnabled
    ? new ioredis_1.default(env_1.env.REDIS_URL, { maxRetriesPerRequest: 2, lazyConnect: true })
    : null;
async function connectRedis() {
    if (!exports.redis)
        return;
    await exports.redis.connect();
    logger_1.logger.info("Redis connected");
}
