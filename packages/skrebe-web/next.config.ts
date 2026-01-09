import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Removed: output: 'export' - enables dynamic routes
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
