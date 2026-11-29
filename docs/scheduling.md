# Schedule sessions

Start the daemon with `brief serve`, or run `brief serve -d` to start it in the background. It inherits the harness and environment you started it with. Use `brief serve status` to check it and `brief serve stop` to shut it down.

## Change a recurring schedule

New projects have a Monday review at 9 am in the timezone used at creation. To change it, edit `brief.toml` in the project directory. Add the file to opt an existing project into recurring work.

```toml
[[schedule]]
name = "weekly-review"
cron = "0 9 * * MON"
timezone = "America/New_York"
tolerance = "2h"
note = "Check trail closures and update the guide."
```

Run `brief schedule reload` from that directory to apply the file and see the next occurrence. An empty file clears the recurring schedule. The assistant can also change a named schedule with the `set_schedule` tool.

## Request a single wake-up

From the project directory, schedule a fresh session with a note about what to do.

```sh
brief wake --after 24h --tolerance 15m --note "Check whether the trail reopened."
brief wake ls
```

Each wake-up gets its own session. Tolerance is how late the session can start and defaults to one minute. Brief runs one session per project at a time, including sessions started with `brief run`. A session you start directly with `omp` runs independently.

## Review missed work

If the start window passes while the project is busy or the daemon is offline, Brief records the wake-up as missed. Run `brief wake missed` to review it and `brief wake ack <id>` once you’ve decided how to handle it. Use `brief wake cancel <id>` to cancel a pending request.

If the daemon stops during an invocation, Brief marks the outcome as uncertain. Check the project’s handoff and files before scheduling another session.
