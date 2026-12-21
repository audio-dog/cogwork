import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";

export default defineConfig({
  main: {
    build: {
      externalizeDeps: { exclude: ["@cogwork/contracts", "@cogwork/process-diagnostics"] },
    },
  },
  // The preload script must hold its dependencies. A dependency that stays external is loaded with
  // `require`, and `effect` is an ES module package. Electron 43 then crashes the window on about 1
  // reload in 4,000, when it frees the ES modules of the old page (`node::loader::ModuleWrap`).
  preload: { build: { externalizeDeps: false } },
  renderer: {
    plugins: [
      devtools(),
      tanstackRouter({
        target: "react",
        routesDirectory: "./src/routes",
        generatedRouteTree: "./src/routeTree.gen.ts",
      }),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
    ],
  },
});
