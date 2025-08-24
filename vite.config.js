import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import fs from "fs";
import { viteStaticCopy } from "vite-plugin-static-copy";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),

    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      pwaAssets: {
        disabled: true,
        config: false,
      },
      manifest: {
        name: "RoadXpert",
        short_name: "RoadXpert",
        description: "Your eyes on the road",
        theme_color: "#ffffff",
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,wasm,onnx,json,bin}"],
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 50 * 1024 * 1024, // Increased to 50MB for model files
        clientsClaim: true,
        // Exclude model files from precaching to avoid cache issues during development
        dontCacheBustURLsMatching: /\.(bin|json)$/,
        // Allow large model files
        runtimeCaching: [
          {
            urlPattern: /.*_web_model\/.*/,
            handler: "CacheFirst",
            options: {
              cacheName: "ml-models",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
        navigateFallback: "index.html",
        suppressWarnings: true,
        type: "module",
      },
    }),
    viteStaticCopy({
      targets: [
        {
          src: "node_modules/onnxruntime-web/dist/*.wasm",
          dest: "static/js",
        },
        {
          src: "node_modules/@tensorflow/tfjs-backend-wasm/dist/*.wasm",
          dest: ".", // Copy to root directory for easier access
        },
      ],
    }),
  ],
  optimizeDeps: {
    exclude: ["onnxruntime-web"],
  },
  server: {
    // host: true, // מאפשר גישה מה־LAN
    // https: {
    //   key: fs.readFileSync(
    //     path.resolve(__dirname, "cert/example.com+5-key.pem")
    //   ),
    //   cert: fs.readFileSync(path.resolve(__dirname, "cert/example.com+5.pem")),
    // },

    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
    // Configure MIME types for WASM files
    middlewareMode: false,
    // Add WASM file serving configuration
    fs: {
      allow: ["."],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      fs: path.resolve(__dirname, "./empty.js"),
      path: path.resolve(__dirname, "./empty.js"),
      crypto: path.resolve(__dirname, "./empty.js"),
    },
  },
  assetsInclude: ["**/*.wasm", "**/*.onnx"],
  // Configure WASM file serving with proper MIME type
  define: {
    global: "globalThis",
  },
  build: {
    target: "esnext",
    rollupOptions: {
      external: [],
      output: {
        // Ensure WASM files are properly handled
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name.split(".");
          const extType = info[info.length - 1];
          if (/\.(wasm)$/i.test(assetInfo.name)) {
            return `assets/[name].[hash][extname]`;
          }
          return `assets/[name].[hash][extname]`;
        },
      },
    },
  },
});
