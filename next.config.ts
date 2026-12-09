import type { NextConfig } from "next";

// Identifies this build. On Vercel it's the deployment id; locally "dev".
// Baked into the client at build time and served by /api/version at
// runtime, so an open tab can tell when a newer version is live.
const deploymentId = process.env.VERCEL_DEPLOYMENT_ID ?? "dev";

const nextConfig: NextConfig = {
  // Lets Next.js detect version skew between an open tab and the server.
  deploymentId: process.env.VERCEL_DEPLOYMENT_ID,
  env: {
    NEXT_PUBLIC_DEPLOYMENT_ID: deploymentId,
  },
  async redirects() {
    // Work used to live at /tasks.
    return [
      { source: "/tasks", destination: "/work", permanent: true },
    ];
  },
};

export default nextConfig;
