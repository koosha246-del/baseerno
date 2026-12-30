import path from "node:path";
import { fileURLToPath } from "node:url";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Allow builds to target a separate output dir (e.g. `NEXT_BUILD_DIST_DIR=.next-verify next build`)
  // so a production build can run WHILE a dev server occupies `.next` — they
  // otherwise race on the same manifests. Default remains `.next`.
  distDir: process.env.NEXT_BUILD_DIST_DIR || ".next",
  // Required by Dockerfile (railway deploy): the runner stage only ships
  // the standalone output (.next/standalone + server.js).
  output: "standalone",
  // Pin the tracing root to THIS directory — otherwise Next infers the
  // workspace root from the git worktree location and the standalone
  // output lands in the wrong folder (breaks the Docker build).
  outputFileTracingRoot: __dirname,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  // Prisma's Cloudflare (workerd) runtime loads its query-compiler WASM with
  // `import("./query_compiler_fast_bg.wasm?module")`. Webpack cannot resolve
  // the `?module` suffix, so leave that import for the bundler that runs later
  // in the OpenNext build (OpenNext/esbuild + wrangler bundle `.wasm?module`).
  webpack(config, { isServer }) {
    if (isServer) {
      config.externals = config.externals || [];
      config.externals.push(({ request, contextInfo }, callback) => {
        if (request && /\.wasm\?module$/.test(request)) {
          const issuer = contextInfo?.issuer;
          const absolute = issuer
            ? path.resolve(path.dirname(issuer), request)
            : request;
          const posixPath = absolute.split(path.sep).join("/");
          return callback(null, `import ${posixPath}`);
        }
        return callback();
      });
    }
    return config;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          // Content-Security-Policy is set here as a STATIC header.
          //
          // Why not a per-request nonce (as before)? The app relies on ISR /
          // full-route caching (revalidate=300 on the homepage, course pages,
          // …). A cached HTML response keeps the nonce baked in at render
          // time, while the middleware stamps a FRESH nonce on every
          // response's CSP header — the two never match on cache hits, so
          // `script-src 'nonce-<n>' 'strict-dynamic'` silently blocks ALL
          // scripts (broken hydration, no JS). Per-request nonces require
          // dynamic rendering, which would defeat ISR entirely.
          //
          // Static policy keeps the rest locked down (object-src 'none',
          // frame-ancestors 'none', base-uri 'self', …) and allows
          // 'unsafe-inline' for scripts — the standard trade-off for
          // ISR-heavy Next.js apps. GA hosts stay explicit because external
          // scripts are not 'self'.
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // NOTE: dev mode's react-refresh runtime uses eval() — without
              // 'unsafe-eval' the main-app chunk throws at module evaluation
              // and hydration silently dies for the whole app (blank page,
              // dead animations, empty client widgets). Production keeps the
              // strict list; only dev relaxes it.
              `script-src 'self' 'unsafe-inline'${
                process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""
              } https://www.googletagmanager.com https://www.google-analytics.com`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: https:",
              "font-src 'self' data:",
              "connect-src 'self' https:",
              "worker-src 'self' blob:",
              "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com",
              "media-src 'self' https:",
              "object-src 'none'",
              "base-uri 'self'",
              "frame-ancestors 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
