import type { NextConfig } from "next";

// Ye Next.js configuration production security (poweredByHeader: false) aur Tailwind Turbopack loader set karta hai
const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
