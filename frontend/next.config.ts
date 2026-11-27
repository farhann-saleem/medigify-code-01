import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  // Hide the Next.js "N" dev-tools badge (it only ever shows in local dev).
  devIndicators: false,
};

export default withSerwist(nextConfig);
