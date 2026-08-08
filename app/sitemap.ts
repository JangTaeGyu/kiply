import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteMeta';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = SITE_URL;

  const routes = [
    '',
    '/about',
    '/privacy',
    '/terms',
    '/leaderboard',
    '/report',
    '/profile',
    '/settings',
    '/games/math-pop',
    '/games/memory-match',
    '/games/word-hunt',
    '/games/color-touch',
    '/games/mole-math',
    '/games/sequence',
    '/games/shape-match',
  ];

  return routes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' ? 'daily' : 'weekly',
    priority: route === '' ? 1 : route.startsWith('/games') ? 0.9 : 0.7,
  }));
}
