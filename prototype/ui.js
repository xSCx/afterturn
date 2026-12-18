"use strict"

const { examples, status, initial, step, delivery, progress } = Afterturn
const key = "afterturn.demo.v1"
const byId = id => document.getElementById(id)
const start = () => [{ type: "batch" }]
let commands, state, selected

function noStorage() {
  byId("storage").textContent = "仅模拟任务，当前浏览器无法保存进度"
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (Array.isArray(saved?.commands)) {
      const restored = saved.commands.reduce(step, initial())
      if (restored.tasks.length) {
        state = restored
        commands = saved.commands
        selected = state.tasks.some(t => t.id === saved.selected) ? saved.selected : state.tasks[0].id
        return
      }
    }
  } catch {
    noStorage()
  }
  reset()
}

function reset() {
  commands = start()
  state = commands.reduce(step, initial())
  selected = state.tasks[0].id
}

function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ commands, selected }))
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
const next = () => examples.find(s => !state.tasks.some(t => t.id === s.id))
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

function render() {
  byId("delegate").hidden = !next()
  byId("count").textContent = state.tasks.filter(t => !finished(t)).length + " 项未完"
  byId("tasks").replaceChildren(...state.tasks.map(task => {
    const btn = element("button", "")
    btn.dataset.select = task.id
    btn.setAttribute("aria-pressed", task.id === selected)
    btn.append(element("span", example(task.id).title),
      element("small", "Codex · " + (task.phase === "review" ? "等你处理" : status[task.phase]), task.phase))
    return btn
  }))

  // Outstanding decisions survive subsequent chat and disappear once resolved.
  const pending = state.tasks.filter(t => t.phase === "review")
  byId("attention").replaceChildren(...pending.map(task => {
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
  byId("session").textContent = "Codex  /  " + task.session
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
  const { action, select, panel: view, resolve, session, attempt, operation } = button.dataset
  if (view) return panel(view)
  const previous = state
  if (select) {
    selected = select
    panel("summary")
  } else if (action === "reset") {
    reset()
    panel("summary")
  } else {
    const task = current()
    const command = resolve ? { type: "resolve", id: resolve, session, attempt: Number(attempt), action: operation }
      : action === "delegate" ? { type: action, id: next()?.id }
      : action === "deliver" ? delivery(task)
      : { type: action, id: selected, attempt: task.attempt }
    const updated = step(state, command)
    if (updated === state) return
    state = updated
    if (!resolve) selected = command.id
    commands.push(command)
  }
  save()
  if (action === "reset" || previous.messages.length !== state.messages.length) renderMessages()
  render()
  if (select) {
    byId("tasks").querySelector('[aria-pressed="true"]').focus({ preventScroll: true })
    byId("selected").scrollIntoView({ block: "nearest" })
  }
})

restore()
renderMessages()
render()
