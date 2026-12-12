import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const repository = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? '';
const owner = process.env.GITHUB_REPOSITORY?.split('/')[0] ?? '';
const isUserOrOrgSite = repository && repository.toLowerCase() === `${owner}.github.io`.toLowerCase();
const base = process.env.VITE_BASE_PATH || (process.env.GITHUB_ACTIONS === 'true'
  ? (isUserOrOrgSite ? '/' : `/${repository}/`)
  : '/');

export default defineConfig({
  base: '/plain-english-statistical-analyser/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon-192.svg', 'icons/icon-512.svg'],
      manifest: {
        name: 'Plain-English Statistical Analyser',
        short_name: 'Stats Analyser',
        description: 'Private, browser-based statistical analysis and reporting.',
        theme_color: '#173b57',
        background_color: '#f4f7fb',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: './icons/icon-192.svg', sizes: '192x192', type: 'image/svg+xml', purpose: 'any' },
          { src: './icons/icon-512.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,webmanifest,json}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true
      },
      devOptions: { enabled: false }
    })
  ],
  build: { target: 'es2022', sourcemap: true }
});
