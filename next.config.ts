import type { NextConfig } from "next";
import { FORWARDED_HOSTS } from "./src/lib/forwarded";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: [...FORWARDED_HOSTS],
    },
  },
};

export default nextConfig;
