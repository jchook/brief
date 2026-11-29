# Brief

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

For a daily run at 8 am, add this line to your crontab and make sure its PATH
includes Bun, Brief, and OMP.

```cron
0 8 * * * brief run trails
```

Projects default to `~/.local/share/brief/projects`. Brief honors
`XDG_DATA_HOME`. Set `BRIEF_HOME` to override the data directory, or use
`brief add /path/to/project` to register an existing project in place.
Set `BRIEF_HARNESS=pi` to use vanilla Pi. Run `brief --help` for the other commands.
