import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: ["riadpass.fromza.com"],
    },
  },
};

export default nextConfig;
