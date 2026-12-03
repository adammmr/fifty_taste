"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const supertest_1 = __importDefault(require("supertest"));
const app_1 = require("../src/app");
(0, vitest_1.describe)("health endpoint", () => {
    (0, vitest_1.it)("returns service health", async () => {
        const response = await (0, supertest_1.default)(app_1.app).get("/health");
        (0, vitest_1.expect)(response.status).toBe(200);
        (0, vitest_1.expect)(response.body.success).toBe(true);
        (0, vitest_1.expect)(response.body.status).toBe("healthy");
    });
    (0, vitest_1.it)("returns a request id", async () => {
        const response = await (0, supertest_1.default)(app_1.app).get("/health");
        (0, vitest_1.expect)(response.headers["x-request-id"]).toBeTruthy();
    });
});
