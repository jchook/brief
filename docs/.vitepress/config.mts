import { defineConfig } from "vitepress";

export default defineConfig({
  title: "Brief",
  description: "Run and schedule AI sessions for long-term projects.",
  base: "/brief/",
  themeConfig: {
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
