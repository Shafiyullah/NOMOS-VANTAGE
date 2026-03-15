/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone', // Needed for Docker / Cloud Run deployments
  reactStrictMode: false, // Disabling strict mode to prevent double websocket firing in dev mode
};

module.exports = nextConfig;
