/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: { optimizePackageImports: ["@phosphor-icons/react"] },
  eslint: { ignoreDuringBuilds: true },
};
export default nextConfig;
