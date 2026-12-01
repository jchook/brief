# Schedule sessions

The Brief daemon starts a fresh session for each scheduled task. It runs one session per project at a time. This includes sessions started with `brief run`. Interactive sessions you open directly with `omp` run independently.

## Start the scheduler

Run `brief serve -d` to start the daemon in the background. It uses the harness and environment from that shell.

| Task | Command |
| --- | --- |
| Run the daemon in the foreground | `brief serve` |
| Check whether it’s running | `brief serve status` |
| Stop it | `brief serve stop` |

`brief serve stop`, Ctrl-C, and SIGTERM pause new sessions and give active
sessions up to 30 seconds to finish. Set `BRIEF_SHUTDOWN_TIMEOUT` when starting
the daemon to change that deadline, for example `BRIEF_SHUTDOWN_TIMEOUT=5m`.
During shutdown, either Ctrl-C or SIGTERM exits the daemon immediately.

A completed shutdown exits with code 0. If the deadline expires, the daemon
exits with code 1. A surviving harness holds its project lock until it exits.
On restart, Brief marks any session it stopped tracking as uncertain.

## Change a recurring schedule

New projects get a weekly review on Monday at 9 am in the timezone where you created the project.

1. Open `brief.toml` in the project directory. If the project has no schedule file, create one.
2. Set the time, timezone, and instructions for the session. This example gives the assistant up to two hours to start its Monday review.

   ```toml
   [[schedule]]
   name = "weekly-review"
   cron = "0 9 * * MON"
   timezone = "America/New_York"
   tolerance = "2h"
   note = "Review last week’s workout log and update this week’s plan."
   ```

3. Run `brief schedule reload` from that directory. Brief applies the file and prints the next scheduled time.

To clear all recurring schedules, empty the file and reload it. The assistant can also update a named schedule with the `schedules.set` tool.

## Schedule a one-time task

From the project directory, tell Brief when to start and what the assistant should do.

```sh
brief wake --after 24h --tolerance 15m --note "Read my notes from the first session and adjust the next workout if needed."
```

This requests a session 24 hours from now. It can start up to 15 minutes late. The default tolerance is one minute. Once a session starts, the tolerance no longer applies.

Run `brief wake ls` to find the request. To cancel a pending request, run `brief wake cancel <id>`.

## Review missed work

A wake-up can expire while the project is busy or the daemon is offline.

1. Run `brief wake missed` in the project directory.
2. Read each note and decide whether the task still matters. Schedule a new wake-up for any work you want to revisit.
3. Run `brief wake ack <id>` to mark an item as reviewed.

An *uncertain* outcome means the daemon stopped tracking a session after it began. Check the project’s files and handoff before scheduling that work again.
