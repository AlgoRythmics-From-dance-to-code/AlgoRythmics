import { MetadataRoute } from 'next';
import { ALGORITHMS } from '../lib/constants';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.algo-rythmics.com';

  // Publicly accessible base routes (excluding routes that redirect unauthenticated crawlers)
  const routes = ['', '/algorithms', '/about', '/contact'].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: route === '' ? 1 : 0.8,
  }));

  // Dynamic Algorithms from single source of truth
  const algorithmRoutes = ALGORITHMS.map((algo) => ({
    url: `${baseUrl}/algorithms/${algo.id}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  return [...routes, ...algorithmRoutes];
}
