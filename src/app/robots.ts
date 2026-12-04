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
        '/creative',
        '/assets',
        '/stock-assets',
        '/brands',
        '/clients',
        '/campaigns',
        '/projects',
        '/calendar',
        '/chat',
        '/email',
        '/finance',
        '/developer',
        '/settings',
        '/assistant',
        '/automations',
        '/identity',
        '/integrations',
        '/landing-builder',
        '/listening',
        '/utils',
        '/ads',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
