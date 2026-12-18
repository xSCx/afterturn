const { test } = require("node:test")
const assert = require("node:assert/strict")
const { step, catalog, seed, overview } = require("../prototype/projects")
const flow = require("../prototype/workflow")

const [atlas, orbit] = catalog
const send = (state, cmd) => step(state, { project: state.project, ...cmd })
const find = (state, id) => state.tasks.find(t => t.id === id)
const deliver = (state, id) => send(state, flow.delivery(find(state, id)))

test("each project has its own goals, owners and task totals", () => {
  for (const project of catalog) {
    const board = overview(seed(project))
    const ids = board.goals.flatMap(g => g.tasks.map(t => t.id))
    assert.equal(new Set(ids).size, board.stats.total)
    assert.ok(board.goals.every(g => g.lead && g.criterion))
  }
  const view = overview(seed(atlas))
  assert.deepEqual(view.stats, { total: 8, running: 2, review: 1, done: 5, cancelled: 0 })
  assert.equal(view.active, 2)
  assert.equal(view.achieved, 1)
  assert.equal(overview(seed(orbit)).stats.total, 4)
})

test("reviewing a handback leaves concurrent tasks running", () => {
  const state = seed(atlas)
  const decision = { type: "resolve", id: "filter", attempt: 1, session: "demo-filter", action: "return" }
  const updated = send(state, decision)
  const view = overview(updated)
  assert.equal(view.stats.done, 6)
  assert.equal(view.stats.running, 2)
  assert.equal(view.stats.review, 0)
  assert.equal(view.active, 2)
  assert.equal(send(updated, decision), updated)
})

test("completing all tasks requires a separate review by the goal lead", () => {
  const state = seed(atlas)
  const vote = { type: "acceptGoal", goal: "export", lead: "Nova" }
  assert.equal(send(state, vote), state)
  const retry = deliver(state, "csv")
  assert.equal(overview(retry).stats.done, 5)
  const done = deliver(retry, "csv")
  assert.equal(overview(done).goals[0].phase, "ready")
  assert.equal(overview(done).achieved, 1)
  assert.equal(send(done, { ...vote, lead: "Iris" }), done)
  const accepted = send(done, vote)
  assert.equal(overview(accepted).achieved, 2)
  assert.equal(send(accepted, vote), accepted)
})

test("cancelled work does not shrink scope or count toward acceptance", () => {
  const state = seed(orbit)
  const stopped = send(state, { type: "cancel", id: "nav", attempt: 1 })
  const view = overview(stopped)
  assert.equal(view.stats.total, 4)
  assert.equal(view.stats.done, 1)
  assert.equal(view.active, 1)
  assert.equal(view.goals[0].phase, "cancelled")
  assert.equal(view.achieved, 0)
})

test("commands and decisions cannot cross project boundaries", () => {
  const state = seed(orbit)
  assert.equal(send(state, { project: atlas.id, type: "cancel", id: "nav", attempt: 1 }), state)
  assert.equal(send(state, { type: "delegate", id: "csv" }), state)
  assert.equal(send(state, { type: "acceptGoal", goal: "export", lead: "Nova" }), state)
  assert.doesNotMatch(send(state, { type: "ask" }).messages.at(-1).text, /导出|翻页/)
})

test("replay preserves both task and goal decisions", () => {
  const state = seed(atlas)
  const task = find(state, "csv")
  const commands = [
    flow.delivery(task),
    flow.delivery({ ...task, attempt: 2 }),
    { type: "acceptGoal", goal: "export", lead: "Nova" }
  ].map(cmd => ({ ...cmd, project: atlas.id }))
  const replay = JSON.parse(JSON.stringify(commands)).reduce(step, seed(atlas))
  assert.deepEqual(replay, commands.reduce(step, state))
  assert.equal(overview(replay).achieved, 2)
})

test("existing offline task decisions survive the new grouping", () => {
  const legacy = flow.step(flow.initial(), { type: "batch" })
  const cancelled = flow.step(legacy, { type: "cancel", id: "csv", attempt: 1 })
  const state = seed(atlas, cancelled)
  assert.equal(find(state, "csv").phase, "cancelled")
  assert.deepEqual(state.messages, cancelled.messages)
})
