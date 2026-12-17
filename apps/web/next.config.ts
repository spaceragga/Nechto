import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const webDir = path.dirname(fileURLToPath(import.meta.url));

const apiInternalUrl = (
  process.env.API_INTERNAL_URL ?? 'http://localhost:3001'
).replace(/\/$/, '');

const usePolling = process.env.WATCHPACK_POLLING === 'true';

const nextConfig: NextConfig = {
  output: 'standalone',
  // Standalone tracing must see workspace packages above apps/web.
  outputFileTracingRoot: path.join(webDir, '../..'),
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  transpilePackages: ['@nechto/api-client', '@nechto/api-contract'],
  // Compose runs `next dev --webpack`. Turbopack's watchOptions never apply there.
  webpack: (config, { dev }) => {
    if (dev && usePolling) {
      config.watchOptions = {
        poll: 500,
        aggregateTimeout: 200,
      };
    }
    return config;
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/uploads/:path*',
          destination: `${apiInternalUrl}/uploads/:path*`,
        },
      ],
      afterFiles: [
        {
          source: '/api/:path*',
          destination: `${apiInternalUrl}/:path*`,
        },
      ],
    };
  },
};

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

export default withNextIntl(nextConfig);
