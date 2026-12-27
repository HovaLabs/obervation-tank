import { defineConfig, loadEnv } from "vite";
import reactSwc from "@vitejs/plugin-react-swc";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const isTest = env.NODE_ENV === "test" || env.VITEST;

  return {
    base: env.BASE,
    plugins: [
      isTest ? react() : reactSwc(),
      // GitHub Pages needs an entry document for direct visits and old bookmarks.
      {
        name: "static-route-entries",
        apply: "build",
        enforce: "post",
        generateBundle(_, bundle) {
          const index = bundle["index.html"];
          if (index?.type !== "asset") return;
          for (const route of ["settings", "config", "deadfish", "brand"]) {
            this.emitFile({ type: "asset", fileName: route + "/index.html", source: index.source });
          }
        },
      },
    ],
    build: {
      target: "esnext",
      minify: "esbuild",
      cssMinify: true,
      rollupOptions: {
        output: {
          manualChunks: {
            "vendor-react": ["react", "react-dom", "react-router-dom"],
            "vendor-three": ["three", "@react-three/fiber", "@react-three/drei"],
          },
        },
        treeshake: {
          moduleSideEffects: "no-external",
          propertyReadSideEffects: false,
        },
      },
    },
    esbuild: {
      drop: ["console", "debugger"],
      legalComments: "none",
      minifyIdentifiers: true,
      minifySyntax: true,
      minifyWhitespace: true,
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test/setup.ts"],
    },
  };
});
