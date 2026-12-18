# Manage projects

Run `brief ls` to find a project’s name and directory. The directory holds the files each session uses to resume work.

In a terminal, `brief ls` groups the status, next action, and path under each project name. Piped output uses a plain table. Use `--color` or `--no-color` before or after the subcommand to override terminal detection. For scripts, `brief ls --json` prints an array of project records.

| File | What to look for |
| --- | --- |
| `AGENTS.md` | A visitor’s introduction to the project and its records. |
| `RUN.md` | The objective, working procedure, and decisions that need your input. |
| `HANDOFF.md` | Recent work, relevant files, and where the next session should start. |
| `NOTES.md` | Timestamped feedback from the owner, added with `brief note`. |
| `STATUS.md` | The status and next action shown by `brief ls`. |
| `brief.toml` | The project’s recurring schedules. |

## Use an existing directory

Use `brief add` to make projects available in the active home without moving their files.

```sh
brief add ~/Work/Brief       # Look in ~/Work/Brief/projects/
brief add ~/Personal/projects
brief add /path/to/trainer
```

Brief looks for immediate child directories containing `AGENTS.md`, first under `<path>/projects/` and then directly under `<path>/`. It saves the first matching root in your user config. Roots stay available when you switch homes. Both `brief ls` and the scheduler pick up future projects there. Adding another home leaves its registry and database separate.

If neither location contains projects, Brief registers the directory itself in the active home’s `projects.list` when it has an `AGENTS.md`. Use its name to start a session, for example `brief run trainer`.

Use `brief config add roots` to register a root explicitly, even if it is empty. Both commands share the same list. Removing a root leaves the project files intact.

```sh
brief config add roots ~/Work/Brief
brief config get roots
brief config remove roots ~/Work/Brief
```

When names overlap, individual registrations win, followed by the active home’s projects, added roots in registration order, and the checkout’s projects.

A visiting project can get the directory from the MCP tool `projects.list`
and read its introduction, status, or reports while continuing its own work.
Manual and scheduled launches identify the assigned project and supply the
shared guidance printed by `brief before-run`.

## Choose how to create a project

| When you have… | Command |
| --- | --- |
| An idea to discuss with the assistant | `brief create trainer "Help me build a workout routine I can stick to."` |
| A defined objective, ready to work on | `brief init trainer "Every Monday, review my workout log and adjust this week’s plan."` |
| An open assistant session for the interview | `brief create --prepare trainer` |

With `--prepare`, Brief writes the intake files and prints the project path. Open that directory in your session and explicitly ask the assistant to run that project’s interview using `brief before-run`, `RUN.md`, and `HANDOFF.md`.

## Chat about a recent run

Use `brief chat trainer` to open the most recently updated saved session for
that project, including a scheduled run. The harness waits for your question.
If the project has no saved history, it opens a new interactive chat. Chat
holds the same project lock as a run until you exit.

## Leave feedback between sessions

If Tuesday’s dinner fell through, save that observation while it’s fresh.

```sh
brief note meal-planner -m "Tuesday ran late. We still have the lentils."
```

The next session reads the note when it reviews the plan. Saving a note works
with the daemon offline and leaves the project on its normal schedule.

## Enter longer messages

For `note`, `create`, `init`, `wake`, and the body of an `alert`, omit the
text to compose it in `VISUAL`, then `EDITOR` in order of preference. The
terminal fallback is `vi`. Use a blocking editor command such as `code --wait`.
Saving an empty message cancels the operation.

```sh
brief note meal-planner
brief create meal-planner --file idea.md
brief init trainer --file training-objective.md
brief run trainer --edit
```

These commands accept `-m` for inline text and `--file` (or `-F`) for a
file. Use `--file -` to read standard input. A plain `brief run trainer`
starts the session immediately. In scripts, `create --prepare` can still
prepare an interview without a starting idea.

## Choose a storage location

Save a default Brief home for future commands and scheduler starts.

```sh
brief config init                     # Optional. Print the new file’s path
brief config set home "$HOME/Brief"
brief config get home                 # Print the directory Brief will use
```

`brief config set` creates the file if needed and saves relative home paths as absolute paths. `brief config init` refuses to overwrite it. The file lives at `~/.config/brief/config.json`, or under `$XDG_CONFIG_HOME/brief/` when that variable is an absolute path.

Run `brief config` to see all effective settings. Use `brief config unset home` to restore automatic selection (`"home": null` in the file). Brief uses the first applicable setting below.

| Setting | Where Brief creates projects |
| --- | --- |
| `BRIEF_HOME` | `$BRIEF_HOME/projects` |
| Saved `home` | `<home>/projects` |
| `XDG_DATA_HOME` (absolute path) | `$XDG_DATA_HOME/brief/projects` |
| Default | `~/.local/share/brief/projects` |

Switching homes leaves existing projects and databases in place. If the scheduler is running, use `brief serve stop` before switching and `brief serve -d` afterward to start it in the new home.

## Choose a project model

Use `[agents.default]` in `brief.toml` for manual, interactive, and scheduled
sessions. Choose a model ID from `omp models`. Brief passes `model` as
`--model` and `thinking` as `--thinking`. Both settings are optional.

```toml
[agents.default]
model = "openai/gpt-5.2"
thinking = "medium"

[agents.researcher]
model = "openai/gpt-5.2"
thinking = "high"
```

With OMP, each other table names an existing task agent. For example, if the
project defines `researcher` in `.omp/agents/researcher.md`, its task runs
use the second profile. Named overrides require a model and can include a
thinking level. Brief supplies them through an OMP `--config` overlay.
The agent definition still supplies its instructions and tools.

## Use vanilla Pi

Brief uses Oh My Pi by default. If you have vanilla Pi installed, save it as your default with `brief config set harness pi`. The `BRIEF_HARNESS` environment variable overrides this setting.
