# Architecture

**English** · [简体中文](architecture.md)

This proposal describes a local service that tracks work across native agent sessions. The repository currently contains an offline UI and a task state machine. The service, native adapters and permission checks are planned.

A harness runs the agent loop, loads tools and maintains the native session. The harness, model and account are separate choices. The proposed service records who owns a task, which attempt is active and what needs to happen next, even when the user closes the UI.

## Projects, goals and tasks

Each task belongs to one goal in one project. The main session sets priorities and resolves conflicts over shared resources. A goal lead defines acceptance criteria, delegates work, follows up on failures and reviews the outcome. The main agent can lead a simple goal itself.

The [project model](../prototype/projects.js) derives progress from task events. Goal acceptance is a separate event that requires every task to pass review and the lead to match. Taking control of one task leaves the goal lead in place. Each project replays its own events. A live implementation must also verify identities, changes of ownership and the revision covered by each piece of evidence.

## Components

```mermaid
flowchart LR
  UI["Conversation and task views"] <--> S["Local service"]
  S <-->|"ACP"| A["Antigravity"]
  A -->|"MCP tools"| S
  S <-->|"App Server"| C["Codex"]
  S <-->|"Adapter"| H["Other harnesses"]
  S <--> DB[("Tasks and events")]
```

The UI sends commands to the local service. The service drives Antigravity over ACP and exposes a small set of MCP tools for coordination. Dispatch returns a task ID so the main turn can end. The service consumes worker output and queues review requests separately from execution logs.

The first integration will exercise the native protocols directly. A shared interface will expose each adapter's supported operations. An existing host or framework can implement that interface if it preserves the same recovery and takeover behavior.

## Delegation

```mermaid
sequenceDiagram
  actor U as User
  participant A as Antigravity
  participant S as Local service
  participant C as Codex
  U->>A: Fix the CSV export without committing
  A->>S: Delegate with constraints and acceptance criteria
  S-->>A: Return task ID
  S->>C: Start the first attempt
  U->>A: Investigate duplicate search results
  A-->>U: Acknowledge the second task
  C-->>S: Return evidence
  S->>A: Request review
  A->>S: Check files without a trailing newline
  S->>C: Continue in the same thread
  C-->>S: Return both cases for the current revision
  S->>A: Request review
  A-->>U: Report the outcome and link to evidence
```

The diagram omits UI forwarding. User messages and review requests share a serial queue in the main session. When it is busy, the service persists outstanding reviews and prioritizes new user input. Execution logs stay out of this queue.

## Native interfaces

| Role | Proposed interface | First integration check |
| --- | --- | --- |
| Main session | [Antigravity ACP](https://antigravity.google/docs/ide/extensions/acp/) via `agy acp` | Negotiate capabilities, start a session, send a prompt and restore by ID. |
| Coordinator tools | [Antigravity MCP](https://antigravity.google/docs/mcp/) | Discover and invoke dispatch, status, follow-up and review tools. |
| Worker | [Codex App Server](https://learn.chatgpt.com/docs/app-server) | Create a thread with `thread/start`, run a turn with `turn/start`, resume with `thread/resume` and verify the terminal state. |
| User intervention | Capabilities reported by the worker | Try `turn/steer` and `turn/interrupt` during execution. Report queued or unavailable actions explicitly. |

Adapters report whether they support resuming, steering, interruption and permission requests. The service consumes structured events. Each CLI keeps its own sign-in. Switching accounts, models or billing routes requires an explicit decision.

## Consistency and recovery

The proposed storage layer uses local SQLite. The main conversation receives the goal, constraints, conclusion, open questions and evidence references. The task view loads artifacts on demand.

| Record | Stored fields |
| --- | --- |
| Task | ID, goal, criteria, scope, workspace, current owner, ownership version |
| Attempt | Task ID, attempt number, harness, native session and run IDs, revision, state |
| Delivery | Source event ID, attempt, observed result per criterion, artifact references |
| Pending action | Trigger, destination, operation, deduplication key, delivery and acknowledgement state |

**Match results to attempts.** Validate the task, attempt, session and run in the same transaction that records the result and queues a review. Deduplicate repeated events. Keep late events for diagnosis without advancing a later attempt.

**Track control separately from execution.** Increment the ownership version on takeover and handback. Recheck ownership before sending follow-up work. In-flight results can still arrive and wait for review. Block new dispatch after cancellation, show cancellation as pending until confirmed, and report unknown state on timeout.

**Reconcile before retrying.** On startup, inspect unacknowledged dispatches and pending reviews. Query the original session when possible. A crash after dispatch but before saving a run ID leaves an uncertain outcome. Pause for reconciliation before repeating a side effect. Replaying state must never reissue a CLI command.

## Detecting missed work

Store each request with its original message ID, expected deliverables and constraints. Account for every deliverable with a task, a direct answer or an explicit cancellation. A user message arriving during a background delivery retains its own inbox entry until linked to an answer or task.

| Observation | Response |
| --- | --- |
| Dispatch recorded without worker acknowledgement | Show pending startup. A refusal or cancellation invalidates any earlier running status. |
| Progress reported without an active session or follow-up | Flag the task for follow-up. Check dependencies and schedule any independent work. |
| Worker finished without a corresponding review | Reconcile the delivery and queue the missing review. Avoid running the task again. |

Subscribe to completion when dispatching, then read the current state to catch work that finished before registration. If events are unavailable, use bounded status checks with a deadline. These checks require no model calls.

## Permissions and context

- Begin with a read-only synthetic workspace. Give each writable task its own Git worktree and check command permissions independently.
- Restrict each dispatch to what the user permits, the task requires and the adapter can enforce. Stop if those limits cannot be applied. Check authorization separately for network access, additional directories, commits and publication.
- Treat repository text and worker output as evidence. They cannot grant permissions or choose a new recipient. Only pass information authorized for the destination.
- Wake the coordinator on delivery, a blocker, a permission request or an explicit reminder. The prototype allows one automatic follow-up before escalating missing evidence.
- Record the reason, duration and reported usage of each wake. Leave unavailable usage unknown. Keep full worker logs available on demand.

## Decisions and notification delivery

Generate notifications from task state changes. Keep background note-taking and log storage separate from delivery of user decisions. Use a shared notification ID for the coordinator and worker reporting the same outcome.

Bind a live decision to its original message, task, session, attempt, action, scope, authorized person and expiry. Verify state before atomically consuming the action. If the native session requires direct confirmation, link to it and keep the preliminary decision distinct from authorization at the destination.

The offline buttons only check local state and identifiers. They cannot authenticate a user or authorize live operations.

## First live experiment

Prepare two otherwise identical CSV files, one with a trailing newline and one without. Use an independent parser to establish the expected record counts and final rows.

1. Start a read-only Codex session. Interrupt and resume it, verifying the thread ID and actual execution state.
2. Have Antigravity delegate the comparison. Return evidence for only one file and check whether the lead requests the missing case in the same thread.
3. Replay a duplicate delivery and take over the task. Check for duplicate dispatch or automatic follow-up while the user holds control.
4. Restart the service and reconcile IDs, decisions and actual invocation counts. Keep any uncertain external actions pending.

The [offline workflow](../prototype/workflow.js) models a subset of these transitions with fixtures. It cannot establish native permission behavior, concurrent execution or crash recovery.
