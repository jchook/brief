import { fileURLToPath } from "node:url";
import { latchThemes } from "./shiki";
import { defineConfig } from "vitepress";

export default defineConfig({
  title: "Brief",
  description: "Run and schedule AI sessions for long-term projects.",
  base: "/brief/",
  vite: { publicDir: fileURLToPath(new URL("../../assets", import.meta.url)) },
  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: "/brief/brief-latch.svg" }],
    [
      "link",
      {
        rel: "icon",
        type: "image/svg+xml",
        href: "/brief/brief-latch-dark.svg",
        media: "(prefers-color-scheme: dark)",
      },
    ],
  ],
  markdown: { theme: latchThemes },
  themeConfig: {
    siteTitle: "brief",
    logo: { light: "/brief-latch.svg", dark: "/brief-latch-dark.svg" },
    sidebar: [
      { text: "Get started", link: "/" },
      { text: "Manage projects", link: "/projects" },
      { text: "Schedule sessions", link: "/scheduling" },
      { text: "Connect tools and alerts", link: "/integrations" },
      { text: "Develop Brief", link: "/development" },
    ],
    search: { provider: "local" },
    socialLinks: [{ icon: "github", link: "https://github.com/jchook/brief" }],
  },
});
