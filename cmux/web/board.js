"use strict"

const $ = id => document.getElementById(id)
const nonce = document.querySelector('meta[name="afterturn"]').content
const headers = { "X-Afterturn": nonce }
let data, online = false, loading = false, events, polling = false, edit, projects, active, storageKey
let filter = "open"
let current = new Map()
let saved = true
let simulation = {}

function el(tag, text, cls) {
  const item = document.createElement(tag)
  if (text != null) item.textContent = text
  if (cls) item.className = cls
  return item
}

function button(label, fn, cls) {
  const item = el("button", label, cls)
  item.type = "button"
  item.onclick = fn
  return item
}

function warn(message) {
  $("notice").textContent = message
  $("notice").hidden = !message
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ projects, active, simulation: data.preview ? simulation : undefined }))
    saved = true
  } catch {
    saved = false
  }
}

function restore() {
  storageKey = data.preview ? "afterturn.preview.project.v1" : "afterturn.cmux.project.v1"
  let stored
  try {
    stored = JSON.parse(localStorage.getItem(storageKey))
  } catch {
    saved = false
  }
  projects = Array.isArray(stored?.projects) ? stored.projects : (data.projects ?? [])
  active = stored?.active ?? (data.preview ? "atlas" : "")
  filter = selected() ? "free" : "open"
  if (data.preview) simulation = stored?.simulation ?? {}
}

const selected = () => projects.find(p => p.id === active)
const tasks = project => project.goals.flatMap(goal => goal.tasks)
const binding = id => projects.find(p => tasks(p).some(t => t.id === id))
const waiting = entry => entry?.pending > 0 || entry?.paused
const running = entry => entry?.type === "agent" && entry.status === "running" && !waiting(entry)
const readable = entry => entry && ["closed", "idle", "ready"].includes(entry.status) && !waiting(entry) && !entry.queued
const accepted = task => {
  const entry = current.get(task.id)
  return task.accepted != null && readable(entry) && task.accepted === entry.updated
}

function stateOf(entry) {
  if (!entry) return [online ? "未连接" : "离线", ""]
  if (entry.type === "terminal") return [entry.status === "running" ? "终端在线" : "终端", ""]
  if (entry.pending) return ["待授权 " + entry.pending, "waiting"]
  if (entry.paused) return ["队列已暂停", "waiting"]
  if (running(entry)) return ["执行中", "active"]
  if (entry.queued) return ["排队 " + entry.queued, "waiting"]
  const labels = { ready: "就绪", idle: "空闲", closed: "已关闭", stopped: "已停止", error: "异常" }
  return [labels[entry.status] || "状态未知", ""]
}

function metric(label, value, note, cls) {
  const item = el("div", null, cls)
  item.append(el("span", label), el("b", value), el("small", note))
  return item
}

function sidebar() {
  $("home").setAttribute("aria-pressed", !selected())
  $("total").textContent = online ? data.entries.length : "—"
  $("projects").replaceChildren(...projects.map(project => {
    const count = tasks(project).filter(t => waiting(current.get(t.id))).length
    const item = button(project.name, () => choose(project.id))
    item.setAttribute("aria-pressed", project.id === active)
    item.append(el("span", count ? count + " 待办" : String(project.goals.length), count ? "waiting" : ""))
    return item
  }))
}

function choose(id) {
  active = id
  filter = selected() ? "free" : "open"
  $("query").value = ""
  save()
  render()
  document.querySelector("article").scrollTop = 0
}

function metrics(project, entries) {
  const agents = entries.filter(e => e.type === "agent")
  const busy = agents.filter(running).length
  const pending = agents.filter(waiting)
  const stats = $("metrics")
  if (project) {
    const all = tasks(project)
    const live = project.goals.filter(g => g.tasks.some(t => running(current.get(t.id)))).length
    const done = all.filter(accepted).length
    const achieved = project.goals.filter(g => g.accepted && g.tasks.length && g.tasks.every(accepted)).length
    stats.replaceChildren(
      metric("推进中的目标", online ? live : "—", project.goals.length + " 个目标 · 已达成 " + achieved),
      metric("执行中的任务", online ? busy : "—", "共 " + all.length + " 项任务"),
      metric("任务验收进度", online && all.length ? Math.round(done * 1000 / all.length) / 10 + "%" : "—",
        online ? done + " / " + all.length + " 已验收" : "等待重连", "ok"),
      metric("等你处理", online ? pending.length : "—", "需授权或队列暂停", pending.length ? "warning" : ""))
  } else {
    stats.replaceChildren(
      metric("工作区", online ? data.workspaces : "—", "cmux 工作区总数"),
      metric("Agent 会话", online ? agents.length : "—", "含 " + agents.filter(e => e.source === "Chief").length + " 个 Chief 子会话"),
      metric("正在执行", online ? busy : "—", entries.length - agents.length + " 个终端单列", "ok"),
      metric("等你处理", online ? pending.length : "—", "需授权或队列暂停", pending.length ? "warning" : ""))
  }
  $("decisions").replaceChildren(...pending.map(e => {
    const box = el("div", null, "decision")
    box.append(el("span", e.title + " · " + stateOf(e)[0]), jump(e))
    return box
  }))
}

function jump(entry) {
  const previewAction = waiting(entry) ? "模拟授权" : running(entry) ? "模拟交付" : "模拟继续"
  const item = button(data.preview ? previewAction : "打开原标签 ↗", async () => {
    if (data.preview) {
      simulation[entry.id] = { status: running(entry) ? "idle" : "running", pending: 0, updated: (entry.updated || 0) + 1 }
      Object.assign(entry, simulation[entry.id])
      save()
      render()
      return
    }
    item.disabled = true
    try {
      const result = await fetch("/select", { method: "POST", headers: { ...headers, "X-Afterturn-Tab": entry.tab } })
      if (!result.ok) throw Error()
    } catch {
      warn("无法打开原标签，请刷新后确认它仍在当前 cmux 中。")
    } finally {
      item.disabled = false
    }
  })
  item.disabled = !online || (data.preview && (entry.type === "terminal" || entry.status === "closed"))
  return item
}

function row(entry, task, goal) {
  const done = task && accepted(task)
  const [label, cls] = done ? ["已验收", "accepted"] : stateOf(entry)
  const title = task?.title || entry.title
  const info = el("div", null, "info")
  const heading = el("strong", title)
  heading.title = title
  const parts = entry ? [entry.group, entry.type === "terminal" ? "Terminal" : entry.harness, entry.model,
    entry.source === "Chief" ? entry.source : null] : ["上次关联的标签未连接"]
  if (task?.accepted && !done) parts.push("原验收待复核")
  info.append(heading, el("div", parts.filter(Boolean).join(" · "), "sub"))
  const controls = el("div", null, "actions")
  if (entry && !(data.preview && (entry.type === "terminal" || entry.status === "closed" || waiting(entry)))) controls.append(jump(entry))
  if (task) {
    if (done || readable(entry)) {
      controls.append(button(done ? "撤销验收" : "确认验收", () => {
        task.accepted = done ? null : entry.updated
        goal.accepted = false
        save()
        render()
      }))
    }
    controls.append(button("移出", () => {
      if (!confirm("仅移出本地跟踪列表，不关闭会话。继续？")) return
      goal.tasks = goal.tasks.filter(t => t !== task)
      goal.accepted = false
      save()
      render()
    }, "quiet"))
  } else if (entry.type === "agent") {
    const project = binding(entry.id)
    controls.append(button(project ? project.name : "加入目标", () => project ? choose(project.id) : editor("task", entry)))
  }
  const result = el("div", null, "row")
  result.append(el("span", null, "dot " + cls), info, el("span", label, "badge " + cls), controls)
  return result
}

function goalBlock(goal) {
  const block = el("div", null, "goalBlock")
  const head = el("div", null, "goalHead")
  const done = goal.tasks.filter(accepted).length
  const ready = done > 0 && done === goal.tasks.length
  const title = el("div")
  title.append(el("h2", goal.title), el("small", "负责人 · " + goal.lead))
  const actions = el("div", null, "actions")
  const bar = el("progress")
  bar.max = goal.tasks.length || 1
  bar.value = done
  actions.append(bar, el("small", done + " / " + goal.tasks.length + " 已验收"))
  if (ready) actions.append(button(goal.accepted ? "已达成 · 撤销" : "确认目标达成", () => {
    goal.accepted = !goal.accepted
    save()
    render()
  }, goal.accepted ? "accepted" : "primary"))
  actions.append(button("编辑", () => editor("edit", null, goal), "quiet"))
  head.append(title, actions)
  block.append(head)
  for (const task of goal.tasks) block.append(row(current.get(task.id), task, goal))
  if (!goal.tasks.length) block.append(el("p", "从下方会话列表选择「加入目标」。", "empty"))
  return block
}

function renderList() {
  const query = $("query").value.trim().toLowerCase()
  const filters = { open: "可用会话", free: "未归类", busy: "执行中", waiting: "等你处理", closed: "已关闭", terminal: "终端" }
  $("filters").replaceChildren(...Object.entries(filters).map(([name, label]) => {
    const item = button(label, () => { filter = name; renderList() })
    item.setAttribute("aria-pressed", filter === name)
    return item
  }))
  const rows = [...current.values()].filter(entry => {
    if (query && ![entry.title, entry.group, entry.harness, entry.model].join(" ").toLowerCase().includes(query)) return false
    if (filter === "terminal") return entry.type === "terminal"
    if (entry.type !== "agent") return false
    if (filter === "free") return !binding(entry.id) && entry.status !== "closed"
    if (filter === "busy") return running(entry)
    if (filter === "waiting") return waiting(entry)
    return filter === "closed" ? entry.status === "closed" : entry.status !== "closed"
  }).sort((a, b) => Number(waiting(b)) - Number(waiting(a)) || Number(running(b)) - Number(running(a)))
  $("list").replaceChildren(...rows.map(e => row(e)))
  if (!rows.length) $("list").append(el("p", online ? "没有符合条件的会话" : "等待 cmux 重新连接", "empty"))
}

function render() {
  const project = selected()
  sidebar()
  $("title").textContent = project?.name || "全部会话"
  $("goal").hidden = !project
  const entries = project ? tasks(project).map(t => current.get(t.id)).filter(Boolean) : [...current.values()]
  metrics(project, entries)
  $("goals").replaceChildren(...(project?.goals.map(goalBlock) ?? []))
  if (project && !project.goals.length) $("goals").append(el("p", "创建目标，或从下方会话列表直接加入任务。", "empty"))
  renderList()
  $("reset").hidden = !data.preview
  $("foot").textContent = data.preview ? "独立预览 · 所有会话均为示例，操作只保存在当前浏览器。"
    : "仅列出已打开标签中可识别的会话与终端。空闲、关闭均不代表通过验收。项目和验收记录仅保存在此浏览器。"
}

function options(select, items, title, id) {
  select.replaceChildren(...items.map(({ key, label }) => new Option(label, key)), new Option(title, ""))
  select.value = id ?? ""
}

function fields() {
  const isTask = edit.mode === "task"
  const id = isTask ? $("project").value : active
  const showProject = edit.mode === "project" || (isTask && !id)
  const showGoal = edit.mode !== "project" && (!isTask || !$("target").value)
  $("project-field").hidden = !isTask
  $("goal-field").hidden = !isTask
  $("name-field").hidden = !showProject
  $("fields").hidden = !showGoal
  $("task-field").hidden = !isTask
  $("project-name").required = showProject
  $("goal-name").required = $("lead").required = showGoal
  $("task-name").required = isTask
}

function loadGoals() {
  const project = projects.find(p => p.id === $("project").value)
  options($("target"), (project?.goals ?? []).map(g => ({ key: g.id, label: g.title })), "＋ 新增目标", project?.goals[0]?.id)
  fields()
}

function editor(mode, entry, goal) {
  edit = { mode, entry, goal }
  $("form").reset()
  $("editor-title").textContent = { project: "新建项目", goal: "新增目标", edit: "编辑目标", task: "加入目标" }[mode]
  $("subject").textContent = entry?.title || (mode === "project" ? "" : selected()?.name)
  $("lead").value = goal?.lead || "我"
  $("goal-name").value = goal?.title || ""
  $("task-name").value = entry?.title || ""
  options($("project"), projects.map(p => ({ key: p.id, label: p.name })), "＋ 新建项目", active || projects[0]?.id)
  loadGoals()
  $("editor").showModal()
}

$("form").onsubmit = event => {
  event.preventDefault()
  const { mode, entry, goal } = edit
  const name = $("project-name").value.trim()
  const title = $("goal-name").value.trim()
  const lead = $("lead").value.trim()
  const taskName = $("task-name").value.trim()
  if (Array.from($("form").querySelectorAll("input")).some(input => input.required && !input.value.trim())) return
  let project = mode === "project" ? null : projects.find(p => p.id === (entry ? $("project").value : active))
  if (!project) {
    if (projects.some(p => p.name === name)) return alert("已有同名项目")
    project = { id: crypto.randomUUID(), name, goals: [] }
    projects.push(project)
  }
  if (mode === "edit") {
    if (goal.title !== title || goal.lead !== lead) goal.accepted = false
    Object.assign(goal, { title, lead })
  } else if (mode !== "project") {
    let target = entry && project.goals.find(g => g.id === $("target").value)
    if (!target) {
      target = { id: crypto.randomUUID(), title, lead, tasks: [] }
      project.goals.push(target)
    }
    if (entry && !binding(entry.id)) {
      target.tasks.push({ id: entry.id, title: taskName, accepted: null })
      target.accepted = false
    }
  }
  $("editor").close()
  choose(project.id)
}

function listen() {
  if (events || data.preview || document.hidden) return
  events = new EventSource("/events")
  events.onopen = () => { polling = false }
  events.onmessage = event => {
    if (event.data === "polling") polling = true
    else refresh()
  }
  events.onerror = () => { polling = true }
}

async function refresh() {
  if (loading) return
  loading = true
  try {
    if (location.protocol === "file:") {
      data = preview()
    } else {
      const response = await fetch("/snapshot", { headers, signal: AbortSignal.timeout(8000) })
      if (!response.ok) throw Error()
      data = await response.json()
    }
    online = true
    if (!projects) restore()
    if (data.preview) {
      for (const entry of data.entries) Object.assign(entry, simulation[entry.id] ?? {})
    }
    current = new Map(data.entries.map(e => [e.id, e]))
    $("sync").textContent = data.preview ? "独立预览 · 未连接 cmux"
      : (polling ? "定时刷新 · " : "已连接 · ") + new Date(data.time).toLocaleTimeString("zh-CN")
    $("sync").className = data.preview ? "stale" : "live"
    document.querySelector(".chip").textContent = data.preview ? "Preview" : "cmux"
    warn(saved ? data.issues.join(" · ") : "浏览器未保存当前项目，请检查存储权限。")
    listen()
  } catch {
    online = false
    current.clear()
    $("sync").className = "stale"
    $("sync").textContent = "未连接"
    warn("无法读取本地服务或 cmux 状态。请检查连接后刷新。")
    if (!data) data = { entries: [], issues: [] }
    if (!projects) restore()
  } finally {
    loading = false
  }
  render()
}

$("reset").onclick = () => {
  if (!data?.preview || !confirm("重置此浏览器里的模拟项目？")) return
  try { localStorage.removeItem(storageKey) } catch {}
  location.reload()
}
$("reload").onclick = refresh
$("home").onclick = () => choose("")
$("create").onclick = () => editor("project")
$("goal").onclick = () => editor("goal")
$("close").onclick = () => $("editor").close()
$("project").onchange = loadGoals
$("target").onchange = fields
$("query").oninput = renderList
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    events?.close()
    events = null
  } else refresh()
})
setInterval(() => {
  if (!document.hidden && !data?.preview) refresh()
}, 15000)
refresh()
