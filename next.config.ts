import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["@libsql/client"],
  env: { FIELDWORK_BUILD_TIME: process.env.FIELDWORK_BUILD_TIME ?? "" },
};

export default nextConfig;
