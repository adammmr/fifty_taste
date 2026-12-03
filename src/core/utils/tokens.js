"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.signAccessToken = signAccessToken;
exports.verifyAccessToken = verifyAccessToken;
exports.randomToken = randomToken;
exports.hashToken = hashToken;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const node_crypto_1 = __importDefault(require("node:crypto"));
const env_1 = require("../../config/env");
function signAccessToken(payload) {
    return jsonwebtoken_1.default.sign({ ...payload, type: "access" }, env_1.env.JWT_ACCESS_SECRET, {
        expiresIn: env_1.env.JWT_ACCESS_TTL,
        issuer: "fifty-taste-api",
        audience: "fifty-taste-client"
    });
}
function verifyAccessToken(token) {
    const decoded = jsonwebtoken_1.default.verify(token, env_1.env.JWT_ACCESS_SECRET, {
        issuer: "fifty-taste-api", audience: "fifty-taste-client"
    });
    if (decoded.type !== "access")
        throw new Error("Invalid token type");
    return decoded;
}
function randomToken() {
    return node_crypto_1.default.randomBytes(48).toString("hex");
}
function hashToken(token) {
    return node_crypto_1.default.createHash("sha256").update(token).digest("hex");
}
