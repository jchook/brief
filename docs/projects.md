# Manage projects

Run `brief ls` to find a project’s name and directory. The directory holds the files each session uses to resume work.

In a terminal, `brief ls` groups the status, next action, and path under each project name. Piped output uses a plain table. Use `--color` or `--no-color` before or after the subcommand to override terminal detection. For scripts, `brief ls --json` prints an array of project records.

| File | What to look for |
| --- | --- |
| `AGENTS.md` | The objective, working procedure, and decisions that need your input. |
| `HANDOFF.md` | Recent work, relevant files, and where the next session should start. |
| `STATUS.md` | The status and next action shown by `brief ls`. |
| `brief.toml` | The project’s recurring schedules. |

## Use an existing directory

If the directory already contains an `AGENTS.md`, register it in place.

```sh
brief add /path/to/trainer
```

Use the directory name to start a session, for example `brief run trainer`. If two registered directories share a name, Brief uses the first one in the registry.

## Choose how to create a project

| When you have… | Command |
| --- | --- |
| An idea to discuss with the assistant | `brief create trainer "Help me build a workout routine I can stick to."` |
| A defined objective, ready to work on | `brief init trainer "Every Monday, review my workout log and adjust this week’s plan."` |
| An open assistant session for the interview | `brief create --prepare trainer` |

With `--prepare`, Brief writes the intake files and prints the project path. Open that directory in your session and ask the assistant to follow `AGENTS.md`.

## Choose a storage location

Brief uses the first applicable setting below. Set the same environment variables for the CLI and the scheduler so both use the same projects and database.

| Setting | Where Brief creates projects |
| --- | --- |
| `BRIEF_HOME` | `$BRIEF_HOME/projects` |
| `XDG_DATA_HOME` (absolute path) | `$XDG_DATA_HOME/brief/projects` |
| Default | `~/.local/share/brief/projects` |

## Use vanilla Pi

Brief uses Oh My Pi by default. If you have vanilla Pi installed, run `export BRIEF_HARNESS=pi` in your shell before creating a project, running a session, or starting the scheduler.
