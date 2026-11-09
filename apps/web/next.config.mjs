import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
export default {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: { root },
  outputFileTracingRoot: root,
  async rewrites() {
    return process.env.PRISM_BACKEND_URL
      ? [
          {
            source: "/api/:path*",
            destination: process.env.PRISM_BACKEND_URL + "/api/:path*",
          },
        ]
      : [];
  },
};
