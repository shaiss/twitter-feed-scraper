import { defineConfig } from 'wxt';

export default defineConfig({
  entrypointsDir: 'src/entrypoints',
  publicDir: 'public',
  manifest: {
    name: 'Mailbag Manager',
    description: 'Scrape Twitter/X mailbag threads and export questions to CSV/JSON',
    version: '2.0.0',
    permissions: ['storage', 'downloads', 'tabs', 'webRequest'],
    host_permissions: [
      '*://x.com/*',
      '*://twitter.com/*',
      '*://pbs.twimg.com/*'
    ],
    icons: {
      16: 'icons/icon-16.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png'
    },
    web_accessible_resources: [
      {
        resources: ['styles/*.css'],
        matches: ['*://x.com/*', '*://twitter.com/*']
      }
    ]
  }
});

