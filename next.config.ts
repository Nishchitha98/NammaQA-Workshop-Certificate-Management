import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: false,
  devIndicators: false,
  allowedDevOrigins: ["192.168.29.213"],
  outputFileTracingIncludes: {
    "/api/*": ["./templates/**/*", "./fonts/**/*"],
  },
};

export default nextConfig;
