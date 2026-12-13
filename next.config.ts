import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  // The old portfolios were folded into one "digital" page.
  async redirects() {
    return ["best", "black-white", "natl-parks"].map((slug) => ({
      source: `/photography/${slug}`,
      destination: "/photography/digital",
      permanent: false,
    }));
  },
};

export default nextConfig;
