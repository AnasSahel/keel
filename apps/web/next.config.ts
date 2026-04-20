import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@keel/ui"],
  output: "standalone",
  reactStrictMode: true,
};

export default config;
