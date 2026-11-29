# Start a Brief project

Give Brief a goal you expect to work on over several sessions. Each project has a directory where the assistant keeps its instructions, research, and handoff notes.

## Install the CLI

On macOS or glibc Linux, install Bun and put Oh My Pi (`omp`) on your PATH. Brief uses OMP by default. To use vanilla Pi, set `BRIEF_HARNESS=pi` before creating a project or starting the daemon.

```sh
git clone https://github.com/jchook/brief.git
cd brief
bun install --frozen-lockfile
bun link
```

## Create a project

```sh
brief create trails "Keep a guide to local trails I can reach by bus."
```

The assistant interviews you about the goal, what it can do on its own, and what you want to review. It saves the answers in the project directory.

```sh
brief ls
brief run trails
```

`brief ls` shows the status, next action, and directory for each project. `brief run trails` starts a fresh session there. To work interactively, open that directory and run `omp`.

When you want sessions to run automatically, [start the scheduler](./scheduling.md).
