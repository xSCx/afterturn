# Afterturn

**English** · [简体中文](README.zh-CN.md)

A local-first coordination layer for agent harnesses. Delegate work from one conversation and track each task through acceptance.

[Architecture](docs/architecture.en.md) · [Interaction design](docs/product.en.md) · [Prototype guide](docs/prototype.en.md) · [cmux adapter](docs/cmux.en.md)

> **Project status**　The cmux adapter discovers existing agent sessions. Task tracking and acceptance are manual. Direct Antigravity and Codex orchestration is still in design.

## Architecture

Afterturn keeps task state outside the conversation. Each harness owns its sessions, tools and permissions. The coordinator records acceptance criteria, matches results to attempts and brings decisions back to the main conversation.

![Proposed architecture. Antigravity connects to Afterturn over ACP and MCP. Afterturn manages independent Codex sessions through App Server.](docs/runtime.svg)

The first integration targets [Antigravity CLI](https://antigravity.google/docs/ide/extensions/acp/) as the coordinator and [Codex App Server](https://learn.chatgpt.com/docs/app-server) for execution. One request can span several tasks. Each task can take multiple attempts in the same native session. Taking over one task leaves the others running.

## Project overview

Each project groups tasks by goal. A goal has one lead and a measurable acceptance criterion. The overview shows how many goals and tasks are running, what has passed review and which decisions need you.

Task progress counts accepted tasks against the full project scope. Cancelling a task does not increase progress. A goal with all tasks accepted still awaits a separate review by its lead.

[View the project overview](docs/overview.png) · [Explore the state model](prototype/projects.js)

## Reliability

Execution and acceptance are separate events. A test command can exit successfully while covering only one of two required cases. The task stays open, and the coordinator can request the missing evidence in the same session.

| Scenario | State machine behavior |
| --- | --- |
| Concurrent tasks | Build status from the complete task list, with pending decisions first. |
| Duplicate or late result | Check the task, session and attempt before applying a result. |
| Human takeover | Retain incoming results and defer automatic review until handback. |
| Decision from another workspace | Route the action to the original task and attempt. Reject duplicate actions. |
| Browser reload | Replay local commands to recover pending work and decisions. |

The [offline prototype](docs/prototype.en.md) illustrates these behaviors. Native process interruption, crash recovery and permission enforcement still need validation with live sessions.

## Run locally

Open the isolated dashboard with sample sessions. This mode does not contact cmux.

```sh
git clone https://github.com/xSCx/afterturn.git
cd afterturn
open cmux/web/index.html
```

The last command opens the prototype on macOS. On other platforms, open `cmux/web/index.html` in a browser. No server, packages or model credentials are required.

The [cmux adapter guide](docs/cmux.en.md) covers live metadata, the CLI and workspace integration. The separate [interaction prototype](docs/prototype.en.md) simulates delegation and review.
