// The prototype records only fixture IDs and commands. Replay never calls a CLI.
const Afterturn = (() => {
  function sample(id, title, topic, checks, result) {
    return {
      id, title, topic, checks, result, request: title,
      instruction: "一并确认「" + checks[1] + "」",
      progress: "正在核对「" + checks[0] + "」",
      remaining: "还需核对「" + checks[1] + "」"
    }
  }

  const examples = [
    {
      id: "csv", title: "修复 CSV 导出丢行",
      request: "把 CSV 导出漏掉最后一行的问题交给 Codex。先别提交。",
      topic: "CSV 导出", progress: "正在修复丢行问题", remaining: "还差无换行符的用例",
      checks: ["末尾有换行符", "末尾无换行符"],
      instruction: "两种文件结尾一起测",
      result: "丢行已修复，两种结尾均通过测试，尚未提交。"
    },
    {
      id: "search", title: "排查搜索结果重复",
      request: "再开一个独立任务，查一下翻页时为什么会出现重复结果。只读检查。",
      topic: "搜索重复", progress: "正在排查翻页重复的原因", remaining: "已复现，原因待确认",
      checks: ["复现跨页重复", "定位分页边界"],
      instruction: "同时核对前后两页的游标",
      result: "下一页重复包含上一页的末条记录。未改代码。"
    },
    sample("headers", "核对字段顺序", "字段顺序", ["字段名称一致", "列顺序一致"], "列名和顺序与原表一致。"),
    sample("encoding", "验证中文编码", "中文编码", ["中文可读", "特殊符号保留"], "中文和特殊符号均可正常读取。"),
    sample("sort", "检查同分排序", "同分排序", ["重复查询顺序一致", "翻页边界稳定"], "同分记录顺序稳定。"),
    sample("filter", "复查筛选条件", "结果筛选", ["时间范围一致", "标签未丢失"], "翻页保留了全部筛选条件。"),
    sample("roles", "核对角色权限", "角色权限", ["访客只读", "编辑可写"], "访客和编辑的权限符合预期。"),
    sample("audit", "检查操作历史", "操作历史", ["关联操作者", "关联修改时间"], "修改记录可追溯到操作人和时间。"),
    sample("links", "检查站内链接", "站内链接", ["页面可达", "锚点有效"], "站内页面和锚点均可访问。"),
    sample("nav", "验证移动端导航", "移动导航", ["目录可展开", "文章可定位"], "移动端目录可正常定位文章。"),
    sample("snippet", "复核入门命令", "入门命令", ["依赖说明完整", "示例可运行"], "入门命令与示例一致。"),
    sample("copy", "检查代码复制", "代码复制", ["换行保留", "缩进保留"], "多行代码复制后保留格式。")
  ]

  const status = {
    running: "执行中", review: "待验收", done: "已验收", cancelled: "已取消"
  }

  function initial() {
    return { tasks: [], messages: [] }
  }

  // The fixture supplies the requested items explicitly. The real service
  // will need to check coverage against the original user message as well.
  function newTask(id) {
    return {
      id, harness: "codex", session: "demo-" + id, attempt: 1,
      phase: "running", owner: "agy", guided: false, passed: [],
      history: ["agy 派发任务，Codex 开始执行"]
    }
  }

  function progress(task) {
    const sample = examples.find(item => item.id === task.id)
    switch (task.phase) {
      case "review": return task.blocked ? "缺少验收结果，请决定是否重试" : "结果已到，请交回验收"
      case "done": return sample.result
      case "cancelled": return "已取消"
      case "running": return task.attempt === 1 ? sample.progress : sample.remaining
    }
  }

  // A snapshot comes from the complete task list, never the selected chat.
  function brief(tasks) {
    const order = { review: 0, running: 1, done: 2, cancelled: 3 }
    return [...tasks].sort((a, b) => order[a.phase] - order[b.phase]).map(task => {
      const sample = examples.find(item => item.id === task.id)
      const report = progress(task)
      return (task.phase === "review" ? "需要你处理 · " : "") + sample.topic + "，" + report + (report.endsWith("。") ? "" : "。")
    }).join("\n")
  }

  // Commands target a specific task and attempt. Old completions cannot
  // satisfy a new attempt, even when the native session has been reused.
  function step(state, cmd) {
    if (cmd.type === "batch") {
      if (state.tasks.length) return state
      const tasks = ["csv", "search"].map(newTask)
      return { tasks, messages: [
        { speaker: "you", text: "修复 CSV 导出丢行，先别提交。再查查搜索翻页为什么重复，只查原因。" },
        { speaker: "agy", text: "两项都在处理。导出只修不提交，搜索只查原因。" }
      ] }
    }
    if (cmd.type === "ask" && state.tasks.length) {
      return { ...state, messages: [...state.messages,
        { speaker: "you", text: "现在进展如何？" }, { speaker: "agy", text: brief(state.tasks) }
      ] }
    }
    const sample = examples.find(item => item.id === cmd.id)
    if (!sample) return state
    const prev = state.tasks.find(task => task.id === cmd.id)
    const messages = [...state.messages]
    const say = (speaker, text) => messages.push({ id: cmd.id, speaker, text })
    const task = prev ? { ...prev, history: [...prev.history] } : newTask(cmd.id)

    if (cmd.type === "delegate") {
      if (prev) return state
      say("you", sample.request)
      say("agy", progress(task) + "。")
    } else if (!prev || cmd.attempt !== prev.attempt) {
      return state
    } else if (cmd.type === "explain") {
      say("you", sample.topic + "是怎么处理的？")
      say("agy", task.history.join("。") + "。")
      return { ...state, messages }
    } else if (["done", "cancelled"].includes(task.phase)) {
      return state
    } else if (cmd.type === "cancel") {
      task.phase = "cancelled"
      task.history.push("你取消了任务")
      say("agy", "已取消。")
    } else if (cmd.type === "take" && task.owner === "agy") {
      task.owner = "you"
      task.history.push("你接管了原会话，自动验收暂停")
    } else if (cmd.type === "steer" && task.owner === "you" && task.phase === "running"
               && task.attempt === 1 && !task.guided) {
      task.guided = true
      task.history.push("你对 Codex 说「" + sample.instruction + "」")
    } else if (cmd.type === "resolve" && task.phase === "review" && cmd.session === task.session) {
      // A decision in the conversation belongs to its original task, even
      // when a different workspace is now selected. Check before consuming it.
      const action = task.blocked ? "retry" : "return"
      if (cmd.action !== action) return state
      const resolved = step(state, { type: action, id: task.id, attempt: task.attempt })
      if (resolved === state) return state
      const after = resolved.tasks.find(item => item.id === task.id)
      if (after.phase !== "running") return resolved
      const text = task.blocked ? "已恢复执行。" : sample.remaining + "，正在补充。"
      return { ...resolved, messages: [...resolved.messages, { speaker: "agy", id: task.id, text }] }
    } else if (cmd.type === "retry" && task.blocked && task.phase === "review") {
      task.blocked = false
      task.owner = "agy"
      task.phase = "running"
      task.attempt++
      task.history.push("你同意再试一轮")
    } else if (cmd.type === "return" && task.owner === "you" && !task.blocked) {
      task.owner = "agy"
      task.history.push("你把会话交回 agy")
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
        say("agy", sample.result)
      } else if (task.attempt === 1 && task.passed.includes(0)) {
        task.attempt++
        task.phase = "running"
        task.history.push("agy 要求原会话补充「" + sample.checks[1] + "」")
      } else {
        task.owner = "you"
        task.blocked = true
        task.history.push("证据仍不完整，暂停并交给你")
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

  return { examples, status, initial, newTask, step, delivery, brief, progress }
})()

if (typeof module !== "undefined") module.exports = Afterturn
