"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = exports.notFound = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const AppError_1 = require("../errors/AppError");
const zod_1 = require("zod");
const logger_1 = require("../../config/logger");
const notFound = (req, _res, next) => next(new AppError_1.AppError(404, `Route ${req.method} ${req.originalUrl} not found`, "ROUTE_NOT_FOUND"));
exports.notFound = notFound;
const errorHandler = (err, req, res, _next) => {
    let status = 500;
    let message = "An unexpected error occurred";
    let code = "INTERNAL_SERVER_ERROR";
    let details;
    if (err instanceof AppError_1.AppError) {
        status = err.statusCode;
        message = err.message;
        code = err.code;
        details = err.details;
    }
    else if (err instanceof zod_1.ZodError) {
        status = 400;
        message = "Request validation failed";
        code = "VALIDATION_ERROR";
        details = err.flatten();
    }
    else if (err instanceof mongoose_1.default.Error.ValidationError) {
        status = 400;
        message = "Validation failed";
        code = "VALIDATION_ERROR";
        details = Object.values(err.errors).map((e) => e.message);
    }
    else if (err instanceof mongoose_1.default.Error.CastError) {
        status = 400;
        message = "Invalid resource identifier";
        code = "INVALID_ID";
    }
    else if (err?.code === 11000) {
        status = 409;
        message = "A record with this value already exists";
        code = "DUPLICATE_RECORD";
    }
    logger_1.logger.error({ err, requestId: res.locals.requestId, method: req.method, path: req.originalUrl }, "Request failed");
    res.status(status).json({
        success: false, message, error: { code, ...(details ? { details } : {}) },
        meta: { requestId: res.locals.requestId }
    });
};
exports.errorHandler = errorHandler;
