"use strict"

const { examples, status, initial, step, delivery, progress } = Afterturn
const key = "afterturn.demo.v2"
const byId = id => document.getElementById(id)
const catalog = Projects.catalog
const spaces = new Map()
let active = "atlas", view = "overview"
let state, selected

function noStorage() {
  byId("storage").textContent = "仅模拟任务，当前浏览器无法保存进度"
}

function openProject(id) {
  active = id
  const space = spaces.get(id)
  state = space.state
  selected = space.selected
  view = "overview"
  panel("summary")
}

function restore() {
  let saved, legacy
  try {
    saved = JSON.parse(localStorage.getItem(key))
    if (!saved) legacy = JSON.parse(localStorage.getItem("afterturn.demo.v1"))
  } catch {
    noStorage()
  }
  for (const project of catalog) {
    let old, commands = [], restored
    const data = saved?.projects?.[project.id]
    try {
      old = project.id === "atlas" ? data?.legacy ?? legacy : null
      const prior = old?.commands?.reduce(step, initial())
      commands = data?.commands ?? []
      restored = commands.reduce(Projects.step, Projects.seed(project, prior))
    } catch {
      old = null
      commands = []
      restored = Projects.seed(project)
    }
    const id = data?.selected ?? old?.selected
    spaces.set(project.id, {
      state: restored, commands, legacy: old, expanded: new Set(),
      selected: restored.tasks.some(t => t.id === id) ? id : restored.tasks[0].id
    })
  }
  openProject(spaces.has(saved?.active) ? saved.active : active)
}

function save() {
  spaces.get(active).selected = selected
  spaces.get(active).state = state
  const projects = {}
  for (const [id, { commands, selected, legacy }] of spaces) projects[id] = { commands, selected, legacy }
  try {
    localStorage.setItem(key, JSON.stringify({ projects, active }))
  } catch {
    noStorage()
  }
}

function element(tag, text, cls) {
  const el = document.createElement(tag)
  el.textContent = text
  if (cls) el.className = cls
  return el
}

const current = () => state.tasks.find(t => t.id === selected)
const example = id => examples.find(s => s.id === id)
const finished = task => ["done", "cancelled"].includes(task.phase)

function panel(id) {
  for (const button of document.querySelectorAll("[data-panel]")) {
    const active = id === button.dataset.panel
    button.setAttribute("aria-pressed", active)
    byId(button.dataset.panel).hidden = !active
  }
}

function renderMessages() {
  const messages = byId("messages")
  messages.replaceChildren(...state.messages.map(({ speaker, text, id }) => {
    const row = element("div", "", "message " + speaker)
    row.append(element("strong", speaker === "agy" ? "agy" : "你"))
    if (speaker === "agy" && id) {
      const link = element("button", example(id).topic + " ↗", "taskLink")
      link.dataset.select = id
      row.append(link)
    }
    row.append(element("p", text))
    return row
  }))
  messages.scrollTop = messages.scrollHeight
}

const labels = { running: "推进中", done: "已达成", review: "等你处理", ready: "待负责人验收", cancelled: "含取消项" }
const metric = (title, value, note, cls) => {
  const box = element("div", "", cls)
  box.append(element("span", title), element("strong", String(value)), element("small", note))
  return box
}

function taskButton(task, compact) {
  const btn = element("button", "", "taskRow")
  btn.dataset.select = task.id
  btn.setAttribute("aria-pressed", view === "chat" && task.id === selected)
  btn.append(element("span", example(task.id).title))
  if (!compact) btn.append(element("span", progress(task), "taskStatus"))
  const label = task.phase === "review" ? "等你处理" : status[task.phase]
  const badge = element("small", compact ? "" : label + "  ↗", task.phase)
  badge.setAttribute("aria-label", label)
  btn.append(badge)
  btn.title = label + " · " + progress(task)
  return btn
}

function renderGoal(goal) {
  const open = spaces.get(active).expanded.has(goal.id)
  const block = element("div", "", "goal")
  const heading = element("button", "", "goalTitle")
  heading.dataset.expand = goal.id
  heading.setAttribute("aria-expanded", open)
  const title = element("span", "", "goalName")
  title.append(element("strong", goal.title), element("small", "负责人  " + goal.lead + "  ·  agy"))
  const bar = element("span", "", "taskBar")
  const track = element("span", "", "track")
  const { done, total } = goal.stats
  for (let i = 0; i < total; i++) track.append(element("i", "", i < done ? "filled" : ""))
  bar.append(track, element("small", done + " / " + total + " 已验收"))
  heading.append(element("span", open ? "⌄" : "›", "caret"), title, bar,
    element("span", goal.stats.review && goal.stats.running ? "推进中 · 有待办" : labels[goal.phase], goal.phase))
  block.append(heading)
  if (open) {
    const details = element("div", "", "goalTasks")
    details.append(element("p", "达成条件 · " + goal.criterion))
    for (const task of goal.tasks) details.append(taskButton(task, false))
    block.append(details)
  }
  if (goal.phase === "ready") {
    const accept = element("button", "模拟 " + goal.lead + " 验收目标", "approveGoal")
    accept.dataset.accept = goal.id
    block.append(accept)
  }
  return block
}

function renderBoard(board) {
  byId("name").textContent = board.name
  byId("context").textContent = view === "chat" ? "agy · Antigravity" : "工作区 / " + board.name
  byId("completed").textContent = board.achieved + " / " + board.goals.length + " 个目标已达成"
  const stats = board.stats
  byId("metrics").replaceChildren(
    metric("推进中的目标", board.active, "共 " + board.goals.length + " 个目标", "running"),
    metric("执行中的任务", stats.running, "共 " + stats.total + " 项任务", "running"),
    metric("任务验收进度", (Math.round(1000 * stats.done / stats.total) / 10) + "%", stats.done + " / " + stats.total + " 已验收", "done"),
    metric("等你处理", stats.review, stats.review ? "待处理的决定" : "暂无待办", stats.review ? "review" : "")
  )
  byId("goals").replaceChildren(...board.goals.map(renderGoal))
  byId("projects").replaceChildren(...catalog.map(project => {
    const data = Projects.overview(spaces.get(project.id).state)
    const button = element("button", "")
    button.dataset.project = project.id
    button.setAttribute("aria-pressed", project.id === active)
    const count = data.stats.review
    button.append(element("strong", project.name), element("small",
      data.active + " 个目标推进中" + (count ? " · " + count + " 项待办" : ""), count ? "review" : ""))
    return button
  }))
  byId("count").textContent = stats.running + " 项执行中"
  byId("tasks").replaceChildren(...board.goals.map(goal => {
    const group = element("div", "", "taskGroup")
    const button = element("button", goal.title)
    button.dataset.goal = goal.id
    group.append(button, ...goal.tasks.map(task => taskButton(task, true)))
    return group
  }))
}

function render() {
  const board = Projects.overview(state)
  byId("overview").hidden = view !== "overview"
  for (const item of document.querySelectorAll(".detail,.conversation")) item.hidden = view !== "chat"
  for (const item of document.querySelectorAll("#tabs button")) item.setAttribute("aria-pressed", item.dataset.view === view)
  renderBoard(board)

  // Outstanding decisions survive subsequent chat and disappear once resolved.
  const pending = state.tasks.filter(t => t.phase === "review")
  const inbox = byId(view === "overview" ? "pending" : "attention")
  byId(view === "overview" ? "attention" : "pending").replaceChildren()
  inbox.replaceChildren(...pending.map(task => {
    const card = element("div", "", "decision")
    const title = element("strong", "需要你处理 · " + example(task.id).topic)
    const detail = element("p", task.blocked ? "验收结果不完整。再试一次只会补查缺项。"
      : "你接管的会话已交付。交回后，agy 会验收并按需补测。")
    const controls = element("div", "", "actions")
    const resolve = element("button", task.blocked ? "再试一次" : "交回验收")
    Object.assign(resolve.dataset, {
      resolve: task.id, session: task.session, attempt: task.attempt,
      operation: task.blocked ? "retry" : "return"
    })
    const open = element("button", "查看这项任务 ↗", "quiet")
    open.dataset.select = task.id
    controls.append(resolve, open)
    card.append(title, detail, controls)
    return card
  }))

  const task = current()
  const done = finished(task)
  const mine = task.owner === "you"
  const goal = board.goals.find(g => g.tasks.includes(task))
  byId("session").textContent = "负责人 " + goal.lead + "  /  Codex  /  " + task.session
  byId("selected").textContent = example(selected).title
  byId("explain").textContent = "追问" + example(selected).topic + "过程"
  byId("checks").replaceChildren(...example(selected).checks.map((text, index) => {
    const passed = task.passed.includes(index)
    return element("li", (passed ? "✓  " : "○  ") + text, passed ? "passed" : "")
  }))
  byId("history").replaceChildren(...task.history.map(line => element("li", line)))
  byId("decision").textContent = (mine && task.phase === "running" ? "你已接管。" : "") + progress(task)
  byId("steer").hidden = !mine || task.guided || task.phase !== "running" || task.attempt !== 1
  byId("steer").textContent = "告诉 Codex「" + example(selected).instruction + "」"
  byId("deliver").hidden = task.phase !== "running"
  byId("deliver").textContent = task.attempt === 1 ? "模拟 Codex 交付" : "模拟补充证据"
  byId("owner").hidden = byId("cancel").hidden = done
  byId("owner").dataset.action = task.blocked ? "retry" : mine ? "return" : "take"
  byId("owner").textContent = task.blocked ? "再试一次" : mine ? "交回 agy" : "接管会话"
}

document.addEventListener("click", event => {
  const button = event.target.closest("button")
  if (!button) return
  const { action, select, panel: tab, view: page, resolve, session, attempt,
    operation, project, goal, expand, accept } = button.dataset
  if (tab) return panel(tab)
  const previous = state
  const priorView = view
  const space = spaces.get(active)
  if (project) {
    openProject(project)
  } else if (page) {
    view = page
  } else if (expand || goal) {
    view = "overview"
    if (expand && space.expanded.has(expand)) space.expanded.delete(expand)
    else space.expanded.add(goal || expand)
  } else if (select) {
    selected = select
    view = "chat"
    panel("summary")
  } else if (action === "reset") {
    const target = catalog.find(p => p.id === active)
    state = Projects.seed(target)
    selected = state.tasks[0].id
    space.commands = []
    space.legacy = null
    space.expanded.clear()
    panel("summary")
    view = "overview"
  } else {
    const task = current()
    const command = accept ? { type: "acceptGoal", goal: accept, lead: Projects.overview(state).goals.find(g => g.id === accept).lead }
      : resolve ? { type: "resolve", id: resolve, session, attempt: Number(attempt), action: operation }
      : action === "deliver" ? delivery(task)
      : { type: action, id: selected, attempt: task.attempt }
    command.project = active
    const updated = Projects.step(state, command)
    if (updated === state) return
    state = updated
    space.commands.push(command)
  }
  save()
  render()
  if (project || action === "reset" || priorView !== view || previous.messages.length !== state.messages.length) renderMessages()
  if (project || action === "reset") byId("overview").scrollTop = 0
  if (goal || expand) {
    const row = document.querySelector('[data-expand="' + (goal || expand) + '"]')
    row.focus({ preventScroll: true })
    row.scrollIntoView({ block: "nearest" })
  }
  if (select) byId("selected").scrollIntoView({ block: "nearest" })
})

restore()
render()
renderMessages()
