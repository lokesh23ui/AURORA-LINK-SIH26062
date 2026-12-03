import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import netlify from "@netlify/vite-plugin";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    netlify(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["aurora-icon.svg", "pwa-192.png", "pwa-512.png"],
      manifest: {
        name: "AURORA-LINK | Polar Expedition Logistics & Asset Management",
        short_name: "AURORA-LINK",
        description:
          "Integrated Polar Expedition Logistics and Asset Management System for MoES / NCPOR (SIH26062) — Offline-First Field Operations",
        theme_color: "#0A192F",
        background_color: "#0A192F",
        display: "standalone",
        orientation: "any",
        start_url: "/",
        scope: "/",
        icons: [
          {
            src: "pwa-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "pwa-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "aurora-icon.svg",
            sizes: "any",
            type: "image/svg+xml",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//, /^\/\.netlify\//],
        runtimeCaching: [
          {
            urlPattern: /^\/api\/.*$/i,
            handler: "NetworkFirst",
            method: "GET",
            options: {
              cacheName: "aurora-api-cache",
              networkTimeoutSeconds: 4,
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: true,
        type: "module",
      },
    }),
  ],
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
          maps: ["leaflet"],
          pdf: ["jspdf", "jspdf-autotable"],
          qr: ["qrcode", "html5-qrcode"],
        },
      },
    },
  },
});
