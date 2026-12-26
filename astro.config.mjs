import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';

// Read .env files as well as the shell/CI environment. Shell variables win.
const env = loadEnv(process.env.NODE_ENV === 'production' ? 'production' : 'development', process.cwd(), '');
const rawBase = process.env.BASE_PATH || env.BASE_PATH || '/';
// BASE_PATH is "/" locally and "/<repo-name>" in the GitHub Pages workflow.
// Set SITE_URL to your final origin (for example https://yourname.github.io).
const base = rawBase === '/' ? '/' : `/${rawBase.replace(/^\/|\/$/g, '')}`;
const site = process.env.SITE_URL || env.SITE_URL || 'https://example.com';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  redirects: {
    '/links': '/contact',
  },
  integrations: [
    react(),
    mdx({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex],
    }),
    sitemap(),
  ],
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  },
  markdown: {
    shikiConfig: {
      theme: 'github-dark-default',
      wrap: true,
    },
  },
});
