import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { readFile, stat } from "node:fs/promises"
import { join } from "node:path"
import { homedir } from "node:os"

const execute = promisify(execFile)
const cmux = process.env.AFTERTURN_CMUX || "cmux"
const acpmux = process.env.AFTERTURN_ACPMUX || "/Applications/cmux.app/Contents/Resources/bin/acpmux"
const home = process.env.AFTERTURN_CHIEF_HOME || join(homedir(), ".cmux/chief/com.cmuxterm.app")
const fields = "sessionId,harness,model,status,queued,queuePaused,pendingPermissions,updatedAt"
const list = ["ls", "--machine", "local", "--fields", fields, "--json"]
const run = async (bin, args, options = {}) => {
  const { stdout } = await execute(bin, args, { timeout: 4500, maxBuffer: 12 * 1024 * 1024, ...options })
  return JSON.parse(stdout)
}

async function chiefSessions() {
  const dir = join(home, "acpmux")
  if (!(await stat(join(dir, "acpmux.sock"))).isSocket()) throw Error()
  const id = (await readFile(join(home, "optchat/home-id"), "utf8")).trim()
  const result = await run(acpmux, list, { env: { ...process.env, ACPMUX_HOME: dir } })
  return { id: "chief:" + id, sessions: result.sessions }
}

const text = (value, limit = 120) => typeof value === "string" ? value.slice(0, limit) : ""
const byId = items => new Map(items.map(item => [item.id, item]))
const bySession = items => new Map(items.map(item => [item.sessionId, item]))

export async function snapshot() {
  const [tree, local, chief] = await Promise.all([
    run(cmux, ["agents", "snapshot"]),
    run(cmux, ["agent", ...list]).catch(() => null),
    chiefSessions().catch(() => null)
  ])
  const standard = bySession(local?.sessions ?? [])
  const hosted = bySession(chief?.sessions ?? [])
  const screens = byId(tree.screens)
  const panes = byId(tree.panes)
  const workspaces = byId(tree.workspaces)
  const terminals = byId(tree.terminals)
  const entries = new Map()
  const issues = new Set()
  if (!local) issues.add("无法读取普通会话状态")
  for (const tab of tree.tabs) {
    const pane = panes.get(tab.pane_id)
    const workspace = workspaces.get(screens.get(pane?.screen_id)?.workspace_id)
    if (!workspace || !/^tab_[a-zA-Z0-9_-]+$/.test(tab.id)) continue
    const place = { tab: tab.id, workspace: workspace.id, group: text(workspace.name) || "未命名工作区" }
    if (tab.content_kind === "terminal") {
      const terminal = terminals.get(tab.content_id)
      const id = "terminal/" + tab.id
      entries.set(id, { ...place, id, type: "terminal", title: text(tab.name) || "Terminal",
        status: text(terminal?.lifecycle) || "unknown" })
      continue
    }
    const agent = tab.extra?.agent ?? tab.extra?.conversation?.agent_session
    const session = tab.agent_session || agent?.session
    if (!session || tab.content_kind !== "conversation") continue
    const host = agent?.host ?? ""
    const isChief = host.startsWith("chief:")
    const records = isChief ? (host === chief?.id ? hosted : null) : standard
    if (isChief && !records) issues.add("部分 Chief 会话状态不可用")
    const row = records?.get(session)
    const id = host + "/" + session
    if (entries.has(id)) continue
    entries.set(id, {
      ...place, id, type: "agent", title: text(tab.name) || place.group,
      harness: text(row?.harness || agent?.harness, 36) || "Agent",
      source: isChief ? "Chief" : "cmux",
      model: text(row?.model, 60), status: text(row?.status, 32) || "unknown",
      pending: Number(row?.pendingPermissions) || 0,
      queued: Number(row?.queued) || 0, paused: row?.queuePaused === true,
      updated: Number(row?.updatedAt) || 0
    })
  }
  return { time: Date.now(), workspaces: workspaces.size, entries: [...entries.values()], issues: [...issues] }
}

export function selectTab(tab) {
  return run(cmux, ["agents", "tab", "select", tab])
}

export function changes(cursor, signal) {
  const args = ["agents", "events", "--kind", "agent", "--kind", "workspace", "--kind", "tab",
    "--timeout", "18", "--limit", "50", "--json"]
  if (cursor) args.push("--after", cursor)
  return run(cmux, args, { timeout: 22000, signal })
}
