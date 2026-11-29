# Manage projects

A project’s directory name is the name you pass to `brief run`. You can move between sessions because the assistant records its work in files.

| File | What it contains |
| --- | --- |
| `AGENTS.md` | The objective, working procedure, and decisions that need your input. |
| `HANDOFF.md` | What changed, where to find the work, and where the next session should start. |
| `STATUS.md` | The state, summary, and next action shown by `brief ls`. |
| `brief.toml` | The project’s recurring schedules. |

## Choose where to keep projects

Brief creates projects in `~/.local/share/brief/projects` by default. If you set `XDG_DATA_HOME`, Brief uses its `brief/projects` subdirectory. Set `BRIEF_HOME` to override the Brief data directory, including the scheduler database. Use the same setting for the CLI and daemon.

To register an existing directory that contains an `AGENTS.md`, run:

```sh
brief add /path/to/project
brief ls
```

The project stays where it is. Brief resolves duplicate names to the first matching registered path.

## Start with an existing objective

Use `brief init trails "Keep the trail guide current"` if you already have a concrete objective. To do the project interview in an existing harness session, run `brief create --prepare trails` and open the generated project instructions there.
