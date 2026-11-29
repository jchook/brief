# Brief

[![CI](https://github.com/jchook/brief/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/jchook/brief/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/package-json/v/jchook/brief/main)](https://github.com/jchook/brief/blob/main/package.json)

Brief runs an AI assistant on a long-term project. Each session reads the project instructions and the previous session’s handoff. You can run a session yourself or schedule one for later.

## Start a project

With Bun and Oh My Pi (`omp`) on your PATH, run these commands from the checkout.

```sh
bun install --frozen-lockfile
bun link
brief create trails "Keep a guide to local trails I can reach by bus."
```

The first session asks about your goal and writes the project instructions. Use `brief ls` to check progress and `brief run trails` to start the next session.

[Read the documentation](https://jchook.github.io/brief/) for project setup, scheduling, and owner alerts.
