import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // API documentation and traffic simulation (static files in public/docs)
  async redirects() {
    return [{ source: "/docs", destination: "/docs/index.html", permanent: false }];
  },
};

export default nextConfig;
