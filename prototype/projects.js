// A project owns a fixed scope in this prototype. Only recorded events
// change progress. Task completion never implies acceptance of a goal.
const Projects = (() => {
  const flow = typeof module === "undefined" ? Afterturn : require("./workflow")
  const catalog = [
    {
      id: "atlas", name: "Atlas 数据平台",
      goals: [
        { id: "export", title: "保证导出数据完整", lead: "Nova", tasks: ["csv", "headers", "encoding"],
          criterion: "导出文件与原表逐行、逐列一致，包含末行和特殊字符。" },
        { id: "results", title: "定位翻页重复的原因", lead: "Iris", tasks: ["search", "sort", "filter"],
          criterion: "复现跨页重复，确认根因并排除排序与筛选的影响。" },
        { id: "access", title: "验证角色权限与审计记录", lead: "Reed", tasks: ["roles", "audit"],
          criterion: "访客只读，编辑可写，变更可以追溯。" }
      ],
      completed: ["headers", "encoding", "sort", "roles", "audit"],
      handed: ["filter"], accepted: ["access"]
    },
    {
      id: "orbit", name: "Orbit 文档站",
      goals: [
        { id: "navigation", title: "确保读者能找到目标章节", lead: "Sage", tasks: ["links", "nav"],
          criterion: "桌面与移动端均能从目录直接到达对应章节。" },
        { id: "quickstart", title: "让入门示例可直接运行", lead: "Eden", tasks: ["snippet", "copy"],
          criterion: "按文档复制命令能运行示例，无需手动修正格式。" }
      ],
      completed: ["links"], handed: [], accepted: []
    }
  ]

  function seed(project, legacy) {
    const tasks = project.goals.flatMap(goal => goal.tasks.map(id => {
      const old = legacy?.tasks.find(task => task.id === id)
      if (old) return old
      const task = flow.newTask(id)
      if (project.completed.includes(id) || project.handed.includes(id)) {
        task.passed = [0, 1]
        task.phase = project.completed.includes(id) ? "done" : "review"
        task.owner = task.phase === "done" ? "agy" : "you"
        if (task.owner === "you") task.history.push("你接管了原会话，自动验收暂停")
        task.history.push("Codex 交付第 1 轮结果")
        if (task.phase === "done") task.history.push("负责人已核对两项证据")
      }
      return task
    }))
    return {
      project: project.id, tasks, accepted: [...project.accepted],
      messages: legacy?.messages ?? [{ speaker: "agy", text: summary(project, tasks) }]
    }
  }

  function count(tasks) {
    const counts = { total: tasks.length, running: 0, done: 0, review: 0, cancelled: 0 }
    for (const task of tasks) counts[task.phase]++
    return counts
  }

  function overview(state) {
    const project = catalog.find(p => p.id === state.project)
    const goals = project.goals.map(goal => {
      const tasks = goal.tasks.map(id => state.tasks.find(task => task.id === id))
      const stats = count(tasks)
      const accepted = state.accepted.includes(goal.id)
      const ready = !accepted && stats.done === stats.total
      const phase = accepted ? "done" : ready ? "ready" : stats.review ? "review"
        : stats.running ? "running" : "cancelled"
      return { ...goal, tasks, stats, phase }
    })
    return {
      ...project, goals, stats: count(state.tasks),
      active: goals.filter(g => g.stats.running > 0).length,
      achieved: goals.filter(g => g.phase === "done").length
    }
  }

  function summary(project, tasks) {
    const stats = count(tasks)
    const waiting = stats.review ? "，" + stats.review + " 项等你处理" : ""
    return project.name + " · " + project.goals.length + " 个目标，" + stats.running +
      " 项任务执行中，" + stats.done + " 项已验收" + waiting + "。"
  }

  function step(state, cmd) {
    if (cmd.project !== state.project) return state
    if (cmd.type === "acceptGoal") {
      const goal = overview(state).goals.find(g => g.id === cmd.goal)
      if (goal?.phase !== "ready" || cmd.lead !== goal.lead) return state
      return { ...state, accepted: [...state.accepted, goal.id],
        messages: [...state.messages, { speaker: "agy", text: "目标已达成 · " + goal.title }] }
    }
    if (cmd.type === "ask") {
      const view = overview(state)
      const lines = view.goals.map(g => {
        const info = []
        if (g.phase === "done") info.push("目标已达成")
        else if (g.phase === "ready") info.push("等待负责人验收")
        else {
          if (g.stats.review) info.push(g.stats.review + " 项等你处理")
          if (g.stats.running) info.push(g.stats.running + " 项执行中")
          if (g.stats.cancelled) info.push(g.stats.cancelled + " 项已取消")
          info.push("已验收 " + g.stats.done + "/" + g.stats.total)
        }
        return g.title + " · " + info.join("，")
      })
      return { ...state, messages: [...state.messages,
        { speaker: "you", text: "现在进展如何？" }, { speaker: "agy", text: lines.join("\n") }] }
    }
    if (!state.tasks.some(t => t.id === cmd.id)) return state
    const next = flow.step(state, cmd)
    if (next === state) return state
    return { ...state, ...next }
  }

  return { catalog, seed, overview, step }
})()

if (typeof module !== "undefined") module.exports = Projects
