import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import { getSite } from '../lib/site';
import { withBase } from '../lib/url';

export async function GET(context: APIContext) {
  const site = getSite();
  const origin = context.site ?? new URL(site.url);
  const posts = (await getCollection('blog'))
    .filter((post) => !post.data.draft)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
  return rss({
    title: `${site.name} — Blog & vlog`,
    description: 'Notes from self-study, quantitative and security research, projects and Khaos Group.',
    // withBase keeps the feed correct on a GitHub Pages project path (/<repo>/).
    site: new URL(withBase('/'), origin).toString(),
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.description,
      link: withBase(`/blog/${post.id}/`),
      categories: post.data.tags,
    })),
    customData: '<language>en-ke</language>',
  });
}
