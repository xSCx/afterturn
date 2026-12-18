// The prototype records only fixture IDs and commands. Replay never calls a CLI.
const Afterturn = (() => {
  const examples = [
    {
      id: "csv", title: "修复 CSV 导出丢行",
      request: "把 CSV 导出漏掉最后一行的问题交给 Codex。先别提交。",
      plan: "我会分别检查文件末尾有换行符和没有换行符的情况。",
      checks: ["末尾有换行符", "末尾无换行符"],
      instruction: "两种文件结尾一起测",
      followup: "还缺末尾没有换行符的用例。我已请 Codex 在原会话补测。",
      result: "两种结尾都保留了最后一行。变更留在工作区，尚未提交。"
    },
    {
      id: "search", title: "排查搜索结果重复",
      request: "再开一个独立任务，查一下翻页时为什么会出现重复结果。只读检查。",
      plan: "我会核对两页的结果和分页位置，只查原因。",
      checks: ["复现跨页重复", "定位分页边界"],
      instruction: "同时核对前后两页的游标",
      followup: "已复现重复，还没确认边界条件。我已请 Codex 对照两页的游标。",
      result: "下一页又包含了上一页的最后一条记录。建议从游标之后开始读取。没有修改文件。"
    }
  ]

  const status = {
    running: "执行中", review: "待验收", done: "已验收", cancelled: "已取消"
  }

  function initial() {
    return { tasks: [], messages: [] }
  }

  // Commands target a specific task and attempt. Old completions cannot
  // satisfy a new attempt, even when the native session has been reused.
  function step(state, cmd) {
    const sample = examples.find(item => item.id === cmd.id)
    if (!sample) return state
    const prev = state.tasks.find(task => task.id === cmd.id)
    const messages = [...state.messages]
    const say = (speaker, text) => messages.push({ id: cmd.id, speaker, text })
    const task = prev ? { ...prev, history: [...prev.history] } : {
      id: cmd.id, harness: "codex", session: "demo-" + cmd.id, attempt: 1,
      phase: "running", owner: "agy", guided: false, passed: [], history: []
    }

    if (cmd.type === "delegate") {
      if (prev) return state
      say("you", sample.request)
      say("agy", "已交给 Codex。" + sample.plan)
      task.history.push("agy 派发任务，Codex 开始执行")
    } else if (!prev || cmd.attempt !== prev.attempt) {
      return state
    } else if (cmd.type === "ask") {
      say("you", "「" + sample.title + "」进展如何？")
      const report = {
        running: task.attempt === 2 ? "Codex 正在补齐第二项证据。"
          : task.guided ? "Codex 已收到你的补充要求，正在核对两项证据。" : "Codex 正在核对第一项。",
        review: "证据已送达，等你决定是否交回验收。",
        done: sample.result, cancelled: "任务已取消，已收到的证据仍可查看。"
      }
      say("agy", report[task.phase])
    } else if (["done", "cancelled"].includes(task.phase)) {
      return state
    } else if (cmd.type === "cancel") {
      task.phase = "cancelled"
      task.history.push("你取消了任务")
      say("agy", "「" + sample.title + "」已取消。迟到的结果不会重新开启任务。")
    } else if (cmd.type === "take" && task.owner === "agy") {
      task.owner = "you"
      task.history.push("你接管了原会话，自动验收暂停")
      say("agy", "你已接管「" + sample.title + "」。收到结果后我会等你交回。")
    } else if (cmd.type === "steer" && task.owner === "you" && task.phase === "running"
               && task.attempt === 1 && !task.guided) {
      task.guided = true
      task.history.push("你对 Codex 说「" + sample.instruction + "」")
    } else if (cmd.type === "return" && task.owner === "you") {
      task.owner = "agy"
      task.history.push("你把会话交回 agy")
      if (task.phase === "running") say("agy", "已接手「" + sample.title + "」。我会继续核对结果。")
    } else if (cmd.type === "deliver" && task.phase === "running") {
      if (cmd.session !== task.session || cmd.harness !== task.harness) return state
      // Only predeclared evidence IDs from the mock adapter are accepted.
      const checks = cmd.checks
      if (!Array.isArray(checks) || !checks.every(i => Number.isInteger(i) && sample.checks[i])) return state
      task.passed = [...new Set(checks)]
      task.phase = "review"
      task.history.push("Codex 交付第 " + task.attempt + " 轮结果")
    } else {
      return state
    }

    // Deterministic stand-in for the coordinator's review, never a real inference.
    if (task.phase === "review" && task.owner === "agy") {
      if (sample.checks.every((_, i) => task.passed.includes(i))) {
        task.phase = "done"
        task.history.push("agy 已核对全部证据")
        say("agy", "已验收。" + sample.result)
      } else if (task.attempt === 1 && task.passed.includes(0)) {
        task.attempt++
        task.phase = "running"
        task.history.push("agy 要求补充证据，继续原会话")
        say("agy", sample.followup)
      } else {
        task.owner = "you"
        task.history.push("证据仍不完整，暂停并交给你")
        say("agy", "「" + sample.title + "」缺少验收证据。我已暂停自动重试，等你决定。")
      }
    }
    return {
      tasks: prev ? state.tasks.map(item => item === prev ? task : item) : [...state.tasks, task],
      messages
    }
  }

  function delivery(task) {
    return {
      type: "deliver", id: task.id, attempt: task.attempt,
      harness: task.harness, session: task.session, checks: task.attempt === 1 && !task.guided ? [0] : [0, 1]
    }
  }

  return { examples, status, initial, step, delivery }
})()

if (typeof module !== "undefined") module.exports = Afterturn
