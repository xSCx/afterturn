# Prototype guide

**English** · [简体中文](prototype.md)

[Project home](../README.md) · [Interaction design](product.en.md) · [Project model](../prototype/projects.js)

Open `prototype/index.html` in a browser. The interface is currently in Chinese. Both sample projects use predefined tasks and responses. The prototype runs offline without model calls, shell commands or access to your repository.

## Project overview

![Atlas with three goals, eight tasks and one pending decision](overview.png)

Choose a project in the sidebar. Expand a goal to inspect its lead, criteria and tasks. Select a task to open the main conversation beside the task's acceptance criteria and execution history.

In Atlas, two of three goals are active and five of eight tasks have passed review, giving 62.5% task progress. One search task is running while another awaits handback. The search goal therefore contributes to both active work and pending decisions.

## Walkthrough

### Complete a task and review its goal

Expand the first Atlas goal and open its CSV task. Choose the blue delivery button in the task pane. The first delivery covers only one file ending. The overview identifies the missing case while the main conversation stays quiet. The second button below the conversation requests execution details.

Use the blue delivery button again to supply the missing case, then return to the first tab. The project now has six accepted tasks. The export goal still requires its lead's review. Use the button labeled with Nova's name to simulate that decision. The achieved goal count changes from one to two.

### Resolve a decision from another workspace

![The export task remains selected while the conversation offers a decision about search filters](preview.png)

While viewing the export task, use the highlighted handback action on the search filter request. The action applies to the search task alone. The export workspace stays selected.

### Switch projects

Open Orbit and cancel a running task. The running count falls while acceptance progress stays unchanged. Return to Atlas to check that its decisions and progress are intact.

## Storage and limits

When the browser allows local storage, reloading restores the selected project and its recorded actions. The reset control in the top right affects only the current project. Closing the page stops the simulation. Restored state cannot tell you whether an external process is running or whether a real model reviewed the evidence correctly.
