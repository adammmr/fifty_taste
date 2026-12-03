"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const openapi_1 = require("../src/docs/openapi");
const output = node_path_1.default.resolve(process.cwd(), "openapi.json");
node_fs_1.default.writeFileSync(output, JSON.stringify(openapi_1.openApiDocument, null, 2));
console.log(`OpenAPI written to ${output}`);
