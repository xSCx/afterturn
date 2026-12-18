const { test } = require("node:test")
const assert = require("node:assert/strict")
const { initial, step, delivery } = require("../prototype/workflow")

const start = { type: "delegate", id: "csv" }
const run = (...commands) => commands.reduce(step, initial())
const first = run(start)
const submit = delivery(first.tasks[0])
const control = type => ({ type, id: "csv", attempt: 1 })

test("a task can be retried in the same session and needs complete evidence", () => {
  const retry = step(first, submit)
  assert.equal(retry.tasks[0].attempt, 2)
  assert.equal(retry.tasks[0].session, first.tasks[0].session)
  assert.equal(retry.tasks[0].phase, "running")
  const complete = step(retry, delivery(retry.tasks[0]))
  assert.equal(complete.tasks[0].phase, "done")
  assert.equal(step(complete, delivery(retry.tasks[0])), complete)
  assert.equal(first.tasks[0].history.length, 1)
})

test("duplicate dispatch, stale callbacks and wrong session or harness are ignored", () => {
  assert.equal(step(first, start), first)
  const retry = step(first, submit)
  assert.equal(step(retry, submit), retry)
  for (const patch of [{ session: "other" }, { harness: "other" }, { checks: [99] }]) {
    assert.equal(step(first, { ...submit, ...patch }), first)
  }
})

test("a result waits for its human owner before automatic review", () => {
  const manual = run(start, control("take"), submit)
  assert.equal(manual.tasks[0].phase, "review")
  assert.equal(step(manual, submit), manual)
  const resumed = step(manual, control("return"))
  assert.equal(resumed.tasks[0].attempt, 2)
  assert.equal(resumed.tasks[0].owner, "agy")
})

test("late delivery cannot reopen a cancelled task", () => {
  const cancelled = step(first, control("cancel"))
  assert.equal(cancelled.tasks[0].phase, "cancelled")
  assert.equal(step(cancelled, submit), cancelled)
})

test("the human can steer once during takeover and return a complete first delivery", () => {
  assert.equal(step(first, control("steer")), first)
  const guided = run(start, control("take"), control("steer"))
  assert.equal(step(guided, control("steer")), guided)
  const pending = step(guided, delivery(guided.tasks[0]))
  assert.equal(pending.tasks[0].phase, "review")
  const accepted = step(pending, control("return"))
  assert.equal(accepted.tasks[0].phase, "done")
  assert.equal(accepted.tasks[0].attempt, 1)
})

test("conversation and parallel tasks cannot move the wrong task", () => {
  const both = run(start, { type: "delegate", id: "search" })
  const chat = step(both, control("ask"))
  assert.deepEqual(chat.tasks, both.tasks)
  assert.equal(chat.messages.length, both.messages.length + 2)
  const updated = step(chat, delivery(both.tasks[1]))
  assert.deepEqual(updated.tasks[0], first.tasks[0])
  assert.equal(updated.tasks[1].attempt, 2)
})

test("replaying saved commands restores the same pending result", () => {
  const log = [start, control("take"), submit, submit]
  const restored = run(...JSON.parse(JSON.stringify(log)))
  assert.deepEqual(restored, run(...log))
  assert.equal(restored.tasks[0].phase, "review")
  assert.equal(restored.tasks[0].history.length, 3)
})

test("repeated incomplete evidence escalates instead of starting a third attempt", () => {
  const retry = step(first, submit)
  const blocked = step(retry, { ...delivery(retry.tasks[0]), checks: [0, 0] })
  assert.equal(blocked.tasks[0].phase, "review")
  assert.equal(blocked.tasks[0].owner, "you")
  assert.equal(blocked.tasks[0].attempt, 2)
})
