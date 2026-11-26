import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `localhost` resolves slowly on the dev machine, so the e2e and local checks use 127.0.0.1;
  // next dev blocks its dev resources for origins it didn't start on unless they're listed here.
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
