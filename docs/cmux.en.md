# cmux adapter

**English** · [简体中文](cmux.md)

Afterturn can group existing cmux agent tabs into local projects and goals. cmux owns the terminals, agent processes and native permissions. The dashboard keeps its own project names, goal leads, session associations and manual acceptance records in the current browser.

![Isolated preview of the cmux dashboard using synthetic sessions](cmux-preview.png)

## Preview without connecting

Open `cmux/web/index.html` directly, or run `node cmux/afterturn.mjs preview` and visit [127.0.0.1:47933](http://127.0.0.1:47933). Both use fictional records. The preview route never invokes the cmux CLI. The simulated decisions cannot affect a native session.

Choose an unassigned session, associate it with a project and describe the outcome. A session represents one tracked task in this version. Record task acceptance separately from goal acceptance. A later change in the session's update timestamp invalidates its previous acceptance until reviewed again. Browser profiles and origins have separate storage.

## Live mode

The adapter targets macOS, cmux 2 and Node.js 22 or later. No npm install is required. These modes explicitly connect to the local cmux installation.

| Command | Effect |
| --- | --- |
| `node cmux/afterturn.mjs status` | Print one aggregate snapshot and exit. |
| `node cmux/afterturn.mjs serve` | Serve the dashboard at `http://127.0.0.1:47932`. Opening the page reads session metadata. Stop the process with Ctrl+C. |
| `node cmux/afterturn.mjs open` | Experimental. Select an existing dashboard tab or create an Afterturn workspace and a browser tab. If necessary, start the service in a terminal there. This can change focus. |

The live dashboard sends tab selection requests only when you choose to open a native tab. It cannot send a prompt, resume a paused queue, approve permissions, interrupt an agent or write terminal input. Open the original session to perform those actions. The current integration uses an ordinary local browser tab. No custom app or modification to cmux is required.

## Status and privacy

The adapter joins the cmux workspace snapshot with selected session fields from the local agent list. When a matching Chief host is running, the adapter also reads its session metadata through the bundled acpmux binary. Only identifiable sessions with an open tab appear. Missing data is marked unknown or disconnected. Closed and idle sessions require explicit review.

The dashboard listens for change notifications and refreshes visible state periodically. Project membership, goal ownership and acceptance are local annotations. Removing an association changes the tracked scope without closing the native session. A goal lead is a label here. Autonomous delegation and evidence review remain design work.

The service binds to IPv4 loopback. Workspace and tab names can contain private information. Avoid exposing the service through tunnels, publishing live screenshots or using it in a shared browser profile. Raw native events, terminal buffers, prompts and replies are excluded from the dashboard response. Use the isolated preview when a live read would be inappropriate.

Live session discovery has been checked against a running cmux instance. End-to-end workspace creation, native tab selection and event recovery still require validation in a disposable session.
