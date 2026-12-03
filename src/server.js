"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const env_1 = require("./config/env");
const database_1 = require("./config/database");
const redis_1 = require("./config/redis");
const logger_1 = require("./config/logger");
const node_http_1 = require("node:http");
const socket_1 = require("./infrastructure/realtime/socket");
async function bootstrap() {
    await (0, database_1.connectDatabase)();
    await (0, redis_1.connectRedis)();
    const httpServer = (0, node_http_1.createServer)(app_1.app);
    (0, socket_1.initialiseRealtime)(httpServer);
    const server = httpServer.listen(env_1.env.PORT, () => logger_1.logger.info(`API listening on port ${env_1.env.PORT}`));
    const shutdown = (signal) => {
        logger_1.logger.info({ signal }, "Shutting down");
        server.close(() => {
            logger_1.logger.info("HTTP server closed");
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 10000).unref();
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
}
bootstrap().catch(err => {
    logger_1.logger.fatal({ err }, "Application failed to start");
    process.exit(1);
});
