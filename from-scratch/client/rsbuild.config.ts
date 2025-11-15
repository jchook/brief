import fs from "fs";
import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import { TanStackRouterRspack } from "@tanstack/router-plugin/rspack";

const isDocker = fs.existsSync("/.dockerenv");

export default defineConfig({
  plugins: [pluginReact()],
  html: {
    title: "Madison AI",
  },
  dev: {},
  performance: {
    bundleAnalyze: process.env.BUNDLE_ANALYZE
      ? {
          analyzerMode: "server",
          openAnalyzer: true,
        }
      : undefined,
  },
  server: {
    port: 9000,
    proxy: {
      "/v1": {
        target: isDocker ? "http://api:3000" : "http://localhost:3000",
        changeOrigin: true,
        pathRewrite: { "^/v1": "" },
      },
    },
  },
  tools: {
    rspack: {
      plugins: [
        TanStackRouterRspack({ target: "react", autoCodeSplitting: true }),
      ],
    },
  },
});
