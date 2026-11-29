# Brief

[![CI](https://github.com/jchook/brief/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/jchook/brief/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/package-json/v/jchook/brief/main)](https://github.com/jchook/brief/blob/main/package.json)

Brief runs an AI assistant against a long-term objective. Each project is a
directory. `AGENTS.md` describes the work, and `HANDOFF.md` tells the next
session where to pick up. You can open the same directory in Oh My Pi (OMP)
and work on it yourself.

## Get started

With Bun and `omp` on your PATH, run these commands from the checkout.

```sh
bun install --frozen-lockfile
bun link
brief create trails "Keep a guide to local trails I can reach by bus."
```

The first session interviews you and writes the project instructions. Later,
`brief run trails` starts a session in that directory. Run `brief ls` to see
each project's status and next action.

Projects default to `~/.local/share/brief/projects`. Brief honors
`XDG_DATA_HOME`. Set `BRIEF_HOME` to override the data directory, or use
`brief add /path/to/project` to register an existing project in place.
Set `BRIEF_HARNESS=pi` to use vanilla Pi. Run `brief --help` for the other commands.

## Scheduling

Start `brief serve` in a terminal, or use `brief serve -d` to detach. Check it
with `brief serve status` and shut it down with `brief serve stop`. It runs on
macOS and glibc Linux using the harness and environment it started with.

New projects have a weekly Monday review at 9 am in the timezone used at
creation. Edit the project's `brief.toml` and run `brief schedule reload` there
to apply it and see the next occurrence. Existing projects can opt in by adding
the same file. An empty file disables recurring work.

```toml
[[schedule]]
name = "weekly-review"
cron = "0 9 * * MON"
timezone = "America/New_York"
tolerance = "2h"
note = "Review the handoff and advance the project objective."
```

From a project directory, request a separate session for a particular task:

```sh
brief wake --after 24h --tolerance 15m --note "Check whether the trail reopened."
brief wake ls
brief wake missed
```

Each wake-up gets its own session. Tolerance controls how late it can **start**
and defaults to one minute. Expired work stays available for review. Use
`brief wake ack <id>` after reviewing it or `brief wake cancel <id>` to cancel
pending work. If Brief stops during an invocation, its outcome is recorded as
uncertain. Project locks cover sessions started by Brief, including `brief run`.

New projects include `.omp/mcp.json` for **Oh My Pi**. In another MCP client,
configure a stdio server with command `brief` and arguments
`mcp --project /absolute/project/path`. The `set_schedule` tool updates a named
schedule and returns its next occurrence. Both CLI and MCP requests use a
private local socket. The daemon stores its queue and history under `BRIEF_HOME`.

For Telegram alerts, set `BRIEF_TELEGRAM_TOKEN` and `BRIEF_TELEGRAM_OWNERS`
in the daemon's environment. The latter is a JSON object mapping each project's
absolute, symlink-resolved path to a list of chat IDs as strings. From that
project run `brief alert "Subject" "Message"` and check `brief deliveries`.

## Tests

Run `bun test` for the full suite, or select a layer:

| Command | What it exercises |
| --- | --- |
| `bun run test:unit` | Duration limits and project schedule formatting. |
| `bun run test:int` | The scheduler with temporary SQLite databases, an embedded bunqueue worker, real project locks, a controlled clock, and an in-process harness stand-in. |
| `bun run test:e2e` | The CLI, MCP client, Unix socket, daemon, bunqueue worker, and restart recovery against disposable projects. A shell fixture stands in for OMP and Telegram delivery is simulated. |
