import type { NextConfig } from "next";

/**
 * Cache Components is intentionally OFF: every page in this app reads the
 * session cookie and live database rows, so a prerendered static shell would
 * add Suspense boilerplate without making anything faster.
 * See docs/adr/0002-rendering-and-caching.md.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Development only. The dev server trusts "localhost" but not 127.0.0.1;
  // opened at http://127.0.0.1:3000 its live-reload connection is refused and
  // the page never becomes interactive (buttons render but do nothing).
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
