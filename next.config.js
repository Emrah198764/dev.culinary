/** @type {import('next').NextConfig} */
const nextConfig = {
  // Docker için standalone output
  output: 'standalone',

  // Deploy sonrası Chrome cache: HTML sayfaları cache'lenmesin, yeni chunk URL'leri alınsın
  async headers() {
    return [
      {
        source: "/_next/static/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/:path*",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },

  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '8000',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'localhost',
        port: '8000',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'culinary.erpsfer.com',
        pathname: '/**',
      },
    ],
  },
  // pdfjs-dist için webpack config
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Server-side için canvas'ı external olarak işaretle
      config.externals = config.externals || [];
      config.externals.push({
        'canvas': 'commonjs canvas',
      });
      
      // pdfjs-dist için resolve fallback
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }
    return config;
  },
};

module.exports = nextConfig;
