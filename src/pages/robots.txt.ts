import type { APIRoute } from 'astro';
import { getSite } from '../lib/site';
import { absoluteUrl } from '../lib/url';

/** robots.txt with the sitemap URL for the configured origin and base path. */
export const GET: APIRoute = ({ site }) => {
  const origin = (site ?? new URL(getSite().url)).origin;
  const body = ['User-agent: *', 'Allow: /', '', `Sitemap: ${absoluteUrl('/sitemap-index.xml', origin)}`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
