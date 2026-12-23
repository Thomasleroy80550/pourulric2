import { christmasIcon } from './src/build/christmas-icon';
import path from "path"
import fs from "fs"
import react from "@vitejs/plugin-react-swc"
import { defineConfig } from "vite"
import dyadComponentTagger from '@dyad-sh/react-vite-component-tagger';
import { VitePWA } from 'vite-plugin-pwa';

const iconDirectory = path.resolve(__dirname, 'public/icons');
const artwork = fs.readFileSync(path.join(iconDirectory, 'hello-keys-noel.png'));
for (const size of [180, 192, 512]) {
  fs.writeFileSync(path.join(iconDirectory, 'noel-' + size + '.png'), christmasIcon(artwork, size));
}

export default defineConfig({
  plugins: [
    dyadComponentTagger(),
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'logo.png', 'icons/pwa-icon.png', 'icons/noel-180.png'],
      manifest: {
        name: 'Portail propriétaire Hello Keys',
        short_name: 'Hello Keys',
        description: 'Portail propriétaire Hello Keys : réservations, finances, performances et notifications.',
        lang: 'fr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#255f85',
        theme_color: '#255f85',
        icons: [
          {
            src: '/icons/noel-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/noel-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        importScripts: ['push-sw.js'],
        navigateFallbackDenylist: [/^\/functions\//],
        // Supprime les anciens caches et prend le contrôle immédiatement
        // après la mise à jour, pour ne plus servir l'ancienne version.
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(process.env.SUPABASE_URL || 'https://dkjaejzwmmwwzhokpbgs.supabase.co'),
  },
})
