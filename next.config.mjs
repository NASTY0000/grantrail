/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    outputFileTracingIncludes: {
      "/*": ["./prisma/seed.db"],
    },
  },
};
export default nextConfig;
