import path from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  turbopack: { root: path.resolve(__dirname, "..") },
  devIndicators: false,
  serverExternalPackages: ["@openai/codex-sdk"],
};

export default config;
