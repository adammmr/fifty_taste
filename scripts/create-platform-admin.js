"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const mongoose_1 = __importDefault(require("mongoose"));
const argon2_1 = __importDefault(require("argon2"));
const platform_model_1 = require("../src/modules/platform/platform.model");
async function main() {
    const uri = process.env.MONGODB_URI;
    const email = process.env.PLATFORM_ADMIN_EMAIL?.toLowerCase();
    const password = process.env.PLATFORM_ADMIN_PASSWORD;
    const name = process.env.PLATFORM_ADMIN_NAME || "Fifty Taste Platform Administrator";
    if (!uri || !email || !password || password.length < 12)
        throw new Error("Set MONGODB_URI, PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD (minimum 12 characters).");
    await mongoose_1.default.connect(uri);
    const passwordHash = await argon2_1.default.hash(password);
    const admin = await platform_model_1.PlatformAdmin.findOneAndUpdate({ email }, { $set: { email, name, passwordHash, status: "active" } }, { upsert: true, new: true, runValidators: true });
    console.log(`Platform administrator ready: ${admin.email}`);
    await mongoose_1.default.disconnect();
}
main().catch(async (error) => { console.error(error); await mongoose_1.default.disconnect().catch(() => undefined); process.exit(1); });
