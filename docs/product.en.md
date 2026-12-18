# Interaction design

**English** · [简体中文](product.md)

A user asks Antigravity to fix a CSV export, then remembers a search pagination bug. When they return, they should be able to tell which issue is resolved, what is still running and whether anything needs their attention.

The main conversation follows the work across sessions. Each task retains its own execution history. This document describes the intended experience. The [offline prototype](prototype.en.md) uses two sample projects and stops when the page closes.

## Project overview

The overview shows active goals, running tasks, accepted work and pending decisions. Expand a goal to inspect its lead, success criteria and tasks. The main agent coordinates competing priorities. Each lead follows its goal through acceptance.

| Metric | Definition |
| --- | --- |
| Active goals | Goals with at least one running task. A goal waiting only for a decision or final review is listed separately. |
| Running tasks | Tasks currently executing. A retry retains the original task ID. |
| Task progress | Accepted tasks divided by the full task count. Every task has equal weight. Cancellation leaves the denominator unchanged. |
| Needs your attention | Decisions that require a person. Reviews the lead can perform independently are excluded. |
| Achieved goals | Goals explicitly accepted by their lead after all constituent tasks pass review. |

A goal can have running work and a pending decision at the same time. Task progress measures accepted scope. It cannot predict remaining effort or establish that the goal has been achieved.

## Main conversation

Default updates cover progress, results and necessary user actions. The execution record holds the details. Asking about one task should expand only that task for the current answer.

> **User** How are things going?
>
> **Antigravity** Search pagination repeats the last record of the previous page. The export fix still needs verification on files without a trailing newline.

Use verifiable stages such as “Offline checks passed. Live verification pending.” Omit percentages without a clear denominator and skip empty action sections.

On desktop, the sidebar groups tasks by goal. The center switches between project overview and main conversation. Opening a task reveals its summary and execution history on the right. Switching workspaces preserves the target of every outstanding decision.

## Tracking multiple requests

1. Retain the original request and identify each deliverable. “Fix the export without committing” contains one task and one constraint. “Also investigate duplicate results” adds a second task.
2. Build progress reports from the complete task list. Interruptions, failures, handoffs and resource waits must leave each request accounted for.
3. Record a next step for every open item. Running work needs a recent execution signal. Waiting work needs a dependency, a review time and a check for independent work.
4. Keep unmet acceptance criteria open after execution ends.

The prototype supplies tasks explicitly. Live natural-language intake will need separate validation for omissions, mistaken merges and unintended changes to authorization.

## Reviewing a delivery

For a CSV export fix, the lead checks files both with and without a trailing newline. The constraint against committing follows the task into the worker session.

| Event | Main conversation | Task details |
| --- | --- | --- |
| Execution starts | Acknowledge scope briefly. | Show the workspace, session and criteria. |
| A search investigation arrives | Confirm the read-only scope. | Track the two tasks separately. |
| The worker checks only one input | Follow up quietly. Mention the missing case when asked. | Retain the first result and flag the missing case. |
| Both cases have evidence | Report the fix and whether it was committed. | Expose inputs, expected and observed outputs, and the diff. |
| Evidence remains incomplete | Identify the gap and the decision needed. | Pause automatic retries and preserve the session. |

Evidence must refer to the revision under review. A change made during a later attempt can invalidate an earlier result.

## Taking control

Opening a task leaves ownership unchanged. During takeover the worker can finish its active turn, while the lead stops sending instructions to that session. New results wait for review. On handback the lead reads the user's additions before deciding whether more work is required.

Taking control preserves existing permissions. A read-only investigation that needs write access must explain why and identify the affected scope. Cancellation prevents new dispatches and leaves existing edits available for inspection.

## Actions in messages

| Situation | Expected behavior |
| --- | --- |
| A choice is required | Identify the task, scope and consequence. Label the action with its effect. |
| A reply covers two decisions | Apply each decision independently. Approval of the first leaves the second open for discussion. |
| A quoted reply says “1” | Match the option in the referenced message. Clarify ambiguity before acting. |
| An external action is required | Give the actionable URL, exact control name and copyable material. Link directly to a native confirmation when required. |
| The user has acted | Distinguish receipt, acceptance by the executor and verified effect. Expire stale controls. |
| The user sends a screenshot or attachment | Associate it with the request and keep an accessible filename or workspace link. Ask only for missing context. |

The prototype models handback across workspaces and rejection of stale actions. Free-text authorization, external forms and attachments remain design goals.

## Notifications

Keep routine tool activity in the task view. Ask for input only when a person must decide, and explain the impact of each choice. On completion, report the outcome and any material gaps. When contact is lost, show the last verified event and mark the current state unknown.

## Evaluation criteria

Use the same disposable project for each live trial. Identify simulated and native observations separately.

- The main conversation can accept a second request before the first task finishes.
- A lead asks for missing evidence and reports the final result without prompting.
- No automatic instruction reaches a task under human control.
- Reconnecting restores the original task, session and pending delivery without repeating the attempt.
- Every model wake is attributable to an event. Idle status checks consume no model calls.
- A write grant for one task never transfers to another task.

The first integration targets a single local user and isolated workspaces. Multi-machine operation, team collaboration and automatic publishing are outside the initial scope.
