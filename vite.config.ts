import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      workbox: {
        importScripts: ['push-handler.js'],
        // Fetch the current app on launch. The precached shell is available offline.
        directoryIndex: '',
        navigateFallback: undefined,
        runtimeCaching: [{
          urlPattern: ({ request, url, sameOrigin }) =>
            sameOrigin && request.mode === 'navigate' && !url.pathname.startsWith('/api/'),
          handler: 'NetworkOnly',
          options: {
            precacheFallback: { fallbackURL: 'index.html' },
          },
        }],
      },
      manifest: {
        name: 'Workout Tracker',
        short_name: 'Workouts',
        description: 'Log your strength workouts, cardio, and runs.',
        theme_color: '#100e0b',
        background_color: '#100e0b',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { host: true },
  preview: { host: true },
})
