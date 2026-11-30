# Brief

[![CI](https://github.com/jchook/brief/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/jchook/brief/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/package-json/v/jchook/brief/main)](https://github.com/jchook/brief/blob/main/package.json)

Brief runs an AI assistant on a long-term project. Each session reads the project instructions and the previous session’s handoff. You can run a session yourself or schedule one for later.

A trainer project can adjust your routine as you log workouts. A meal planner can prepare a shopping list before your weekly shop. A portfolio watch can flag news that changes your reasons for holding an investment.

## Start a project

With Bun and Oh My Pi (`omp`) on your PATH, run these commands from the checkout.

```sh
bun install --frozen-lockfile
bun link
brief create trainer "Each week, adjust my workout plan based on what I logged."
```

The first session asks about your goal and writes the project instructions. Use `brief ls` to check progress and `brief run trainer` to start the next session.

[Read the documentation](https://jchook.github.io/brief/) for project setup, scheduling, and owner alerts.

## Use Brief from TypeScript

From another Bun project, link this checkout with `bun link brief`. Start the daemon with `brief serve -d` and pass the registered project directory to the client.

```ts
import { Brief } from "brief";

const brief = new Brief({ project: "/path/to/trainer" });
const wake = await brief.rpc.wakeups.schedule.mutate({
  after: "2h",
  note: "Use today's workout log to adjust next week's plan.",
});
console.log(wake.latestStart);
```

Scheduling returns when the daemon records the wake-up. Use `brief.rpc.wakeups.list.query()` to read its state. The typed client at `brief.rpc` exposes the daemon’s tRPC procedures. Pass `home` to connect to the daemon for a particular Brief home.

Feed items accept `urgency: "low" | "normal" | "high" | "critical"` and default to normal. A project's configured Telegram recipients can set their own minimum urgency with `brief subscriptions set normal` or turn notifications off with `brief subscriptions set off`. Set `[feed] chattiness = 1` for extremely time-sensitive breakthroughs only (critical urgency), or 0 to disable all posts.
