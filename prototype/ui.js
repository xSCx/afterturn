"use strict"

const { examples, status, initial, step, delivery } = Afterturn
const key = "afterturn.demo.v1"
const byId = id => document.getElementById(id)
const start = () => [{ type: "delegate", id: examples[0].id }]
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

function render(scroll) {
  const messages = byId("messages")
  messages.replaceChildren(...state.messages.map(({ speaker, text, id }) => {
    const row = element("div", "", "message " + speaker)
    if (speaker === "agy") {
      row.append(element("strong", "agy"))
      const link = element("button", example(id).title + " ↗", "taskLink")
      link.dataset.select = id
      row.append(link)
    }
    row.append(element("p", text))
    return row
  }))
  if (scroll) messages.scrollTop = messages.scrollHeight
  byId("delegate").hidden = !next()
  byId("count").textContent = state.tasks.filter(t => !finished(t)).length + " 项进行中"
  byId("tasks").replaceChildren(...state.tasks.map(task => {
    const btn = element("button", "")
    btn.dataset.select = task.id
    btn.setAttribute("aria-pressed", task.id === selected)
    btn.append(element("span", example(task.id).title), element("span", status[task.phase], task.phase))
    return btn
  }))

  const task = current()
  const done = finished(task)
  const mine = task.owner === "you"
  byId("session").textContent = task.session + " · 第 " + task.attempt + " 轮"
  byId("checks").replaceChildren(...example(selected).checks.map((text, index) => {
    const passed = task.passed.includes(index)
    return element("li", (passed ? "✓  " : "○  ") + text, passed ? "passed" : "")
  }))
  byId("history").replaceChildren(...task.history.map(line => element("li", line)))
  byId("decision").textContent = done
    ? (task.phase === "done" ? example(selected).result : "已停止，保留会话记录。")
    : mine ? (task.phase === "review" ? "结果已收到。交回后，agy 会继续验收。" : "你正在接管，agy 已暂停自动验收。")
    : task.guided ? "Codex 已收到补充要求，将一起核对两项证据。"
    : task.attempt === 1 ? "模拟一次证据不全的交付，观察 agy 如何跟进。" : "agy 已要求补充证据，Codex 在原会话继续。"
  byId("steer").hidden = !mine || task.guided || task.phase !== "running" || task.attempt !== 1
  byId("steer").textContent = "告诉 Codex「" + example(selected).instruction + "」"
  byId("deliver").hidden = task.phase !== "running"
  byId("deliver").textContent = task.attempt === 1 ? "模拟 Codex 交付" : "模拟补充证据"
  byId("owner").hidden = byId("cancel").hidden = done
  byId("owner").dataset.action = mine ? "return" : "take"
  byId("owner").textContent = mine ? "交回 agy 验收" : "接管会话"
}

document.addEventListener("click", event => {
  const button = event.target.closest("button")
  if (!button) return
  const { action, select } = button.dataset
  if (select) {
    selected = select
  } else if (action === "reset") {
    reset()
  } else {
    const task = current()
    const command = action === "delegate" ? { type: action, id: next()?.id }
      : action === "deliver" ? delivery(task)
      : { type: action, id: selected, attempt: task.attempt }
    const updated = step(state, command)
    if (updated === state) return
    state = updated
    selected = command.id
    commands.push(command)
  }
  save()
  render(!select)
  if (select) {
    const active = byId("tasks").querySelector('[aria-pressed="true"]')
    active.focus({ preventScroll: true })
    active.scrollIntoView({ block: "nearest" })
  }
})

restore()
render(true)
