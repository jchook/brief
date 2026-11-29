# Start a Brief project

A Brief project gives an AI assistant a goal it can work on over several sessions. Each session reads the project instructions and the previous session’s handoff.

## Install the prerequisites

Brief runs on macOS and Linux distributions that use glibc.

- [Install Bun](https://bun.com/docs/installation) to run the Brief CLI.
- [Install Oh My Pi](https://github.com/can1357/oh-my-pi#install) to run the assistant. Its terminal command is `omp`.

## Install Brief

Clone the repository and link the `brief` command to your checkout.

```sh
git clone https://github.com/jchook/brief.git
cd brief
bun install --frozen-lockfile
bun link
```

Run `brief --help` to check that your shell can find the command.

## Create your first project

Choose a short name and describe the work you want the assistant to do.

```sh
brief create trainer "Each week, adjust my workout plan based on what I logged."
```

Brief opens an interactive session. The assistant asks what you’re training for, how many days you can train, and where you’ll record your workouts. It writes the agreed instructions to `AGENTS.md` in the new project directory.

## Return to the project

- **Check progress.** Run `brief ls` to see the project’s status, next action, and directory.
- **Run one session.** Run `brief run trainer` to have the assistant pick up from its handoff.
- **Work together.** Open the project directory shown by `brief ls` and run `omp` there.

To run sessions automatically, [set up the scheduler](./scheduling.md).
