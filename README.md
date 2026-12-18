# Afterturn

**English** · [简体中文](README.zh-CN.md)

A local-first coordination layer for agent harnesses. Delegate work from one conversation and track each task through acceptance.

[Architecture (中文)](docs/architecture.md) · [Interaction design (中文)](docs/product.md) · [Prototype guide (中文)](docs/prototype.md)

> **Project status**　The task state machine and offline UI are available. Native Antigravity and Codex integrations are in design.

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

The [state tests](tests/workflow.test.js) cover these behaviors. Native process interruption, crash recovery and permission enforcement still require integration testing.

## Run locally

```sh
git clone https://github.com/xSCx/afterturn.git
cd afterturn
node --test tests/*.test.js
```

Tests use Node.js 22 or later with no external dependencies. Open `prototype/index.html` directly in a browser to explore the offline UI in Chinese. It requires no server or model credentials.
