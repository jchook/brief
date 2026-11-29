# Connect tools and alerts

## Use Brief from a harness

New projects include `.omp/mcp.json`, which configures the Brief tools for Oh My Pi. For another MCP client, configure a stdio server with command `brief` and arguments `mcp --project /absolute/project/path`. The path must identify a registered project.

With `brief serve` running, the harness can schedule or cancel wake-ups, review missed work, change recurring schedules, and alert the project owners. The CLI and MCP tools both contact the daemon through a private local socket.

## Send Telegram alerts

Set these variables in the environment where you start the daemon:

- `BRIEF_TELEGRAM_TOKEN` holds the Telegram bot token.
- `BRIEF_TELEGRAM_OWNERS` maps each project’s absolute, symlink-resolved directory to an array of Telegram chat IDs. Write each ID as a string.

For example, replace the path and chat ID below with your own:

```sh
export BRIEF_TELEGRAM_OWNERS='{"/home/me/projects/trails":["123456789"]}'
```

From the project directory, send an alert and check its delivery status:

```sh
brief alert "Trail closure" "The north entrance is closed through Friday."
brief deliveries
```

The assistant can use the `alert_owner` tool to queue the same kind of message.
