"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestContext = void 0;
const node_crypto_1 = require("node:crypto");
const requestContext = (req, res, next) => {
    const requestId = (0, node_crypto_1.randomUUID)();
    res.setHeader("X-Request-Id", requestId);
    res.locals.requestId = requestId;
    next();
};
exports.requestContext = requestContext;
