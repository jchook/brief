# Connect tools and alerts

## Give the assistant access to Brief

Start the daemon with `brief serve -d`. The assistant connects to it through a local socket to schedule sessions, review missed work, or alert the owner.

- **Oh My Pi.** Open a newly created project in OMP. Brief has already configured the tools in `.omp/mcp.json`.
- **Another MCP client.** Add a stdio server with the settings below. Replace the path with the registered project directory shown by `brief ls`.

  | Setting | Value |
  | --- | --- |
  | Command | `brief` |
  | Arguments | `["mcp", "--project", "/absolute/project/path"]` |

## Configure Telegram alerts

1. In the project directory, run `pwd -P` to get its absolute path with symlinks resolved.
2. In the shell where you start the daemon, set `BRIEF_TELEGRAM_TOKEN` to your bot’s token.
3. Set `BRIEF_TELEGRAM_OWNERS` in the same shell. Use the path from step 1 and the Telegram chat ID of each recipient. Put quotes around each ID.

   ```sh
   export BRIEF_TELEGRAM_OWNERS='{"/home/me/projects/portfolio":["123456789"]}'
   ```

4. If the daemon is already running, stop it with `brief serve stop`. Start it from the configured shell with `brief serve -d`.

## Send an alert

Run this command in the project directory to queue a message for its owners.

```sh
brief alert "Dividend suspended" "A company on your watchlist suspended its dividend. Review the announcement before your next trade."
```

Run `brief deliveries` to check whether the message was sent. The assistant can queue an alert with the `alert_owner` tool.
