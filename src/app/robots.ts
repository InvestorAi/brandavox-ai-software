import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/login',
        '/register',
        '/overview',
        '/story',
        '/image',
        '/voice',
        '/voice-cloning',
        '/motion',
        '/translation',
        '/design',
        '/viral-reels',
        '/projects',
        '/developer',
        '/settings',
        '/integrations',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
