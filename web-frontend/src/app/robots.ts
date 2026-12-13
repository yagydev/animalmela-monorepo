import { MetadataRoute } from 'next';

const BASE = 'https://kisaanmela.com';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/dashboard/',
          '/admin/',
          '/marketplace/my-listings',
          '/marketplace/my-enquiries',
          '/vendor/',
        ],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
