"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Role = void 0;
const mongoose_1 = require("mongoose");
const roleSchema = new mongoose_1.Schema({
    tenantId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true, lowercase: true },
    description: String,
    permissions: [{ type: String, trim: true }],
    isSystem: { type: Boolean, default: false }
}, { timestamps: true, versionKey: false });
roleSchema.index({ tenantId: 1, key: 1 }, { unique: true });
exports.Role = (0, mongoose_1.model)("Role", roleSchema);
