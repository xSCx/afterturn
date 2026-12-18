function preview() {
  const entries = [
    ["orders", "Atlas · 导出", "修复 CSV 文件末行丢失", "codex", "running"],
    ["cols", "Atlas · 导出", "核对列名与顺序", "codex", "idle"],
    ["filter", "Atlas · 搜索", "定位翻页结果重复的原因", "antigravity", "ready"],
    ["lookup", "Atlas · 搜索", "检查相同分数的排序规则", "codex", "idle"],
    ["roles", "Atlas · 权限", "确认访客仅可读取", "codex", "closed"],
    ["orbit", "Orbit · 文档", "核对移动端文档导航", "antigravity", "running"],
    ["index", "Orbit · 文档", "排查索引更新延迟", "codex", "ready"],
    ["console", "Orbit · 文档", "Terminal", "", "running"]
  ].map(([id, group, title, harness, status], index) => ({
    id, group, title, harness, status, tab: "sample-" + id, workspace: group,
    type: harness ? "agent" : "terminal", source: index < 2 ? "Chief" : "cmux",
    pending: id === "filter" ? 1 : 0, paused: false, queued: 0, updated: 1
  }))
  const task = (id, accepted = false) => ({ id, title: entries.find(e => e.id === id).title, accepted: accepted ? 1 : null })
  const projects = [
    { id: "atlas", name: "Atlas 数据平台", goals: [
      { id: "export", title: "导出文件与原始记录一致", lead: "Nova", tasks: [task("orders"), task("cols", true)] },
      { id: "result", title: "搜索翻页没有重复记录", lead: "Iris", tasks: [task("filter"), task("lookup")] },
      { id: "access", title: "访客只能读取公开数据", lead: "Reed", tasks: [task("roles", true)], accepted: true }
    ] },
    { id: "orbit", name: "Orbit 文档站", goals: [
      { id: "navigation", title: "移动端可以访问所有章节", lead: "Eden", tasks: [task("orbit")] }
    ] }
  ]
  return { preview: true, entries, projects, time: Date.now(), workspaces: 4, issues: [] }
}

if (typeof module !== "undefined") module.exports = preview
