# Afterturn

[English](README.md) · **简体中文**

本地优先的多 Agent 任务协调层。通过一个主会话向不同的 Agent 分派工作，独立跟踪每项任务，直到结果通过验收。

[架构设计](docs/architecture.md) · [交互设计](docs/product.md) · [运行原型](docs/prototype.md) · [cmux 接入](docs/cmux.md)

> **项目状态**　已支持读取 cmux 会话状态。任务归类和验收由用户手动完成，Antigravity 与 Codex 的直接调度仍在设计中。

## 架构

Afterturn 将任务状态保存在对话之外。每个 Agent 使用自己的运行环境（Harness），保留原生会话、工具和权限。协调层负责记录交付条件、关联执行结果，并在需要验收或人工决定时唤醒主会话。

![目标架构。Antigravity 通过 ACP 和 MCP 连接 Afterturn，后者通过 App Server 管理独立的 Codex 工作会话。](docs/runtime.svg)

首个集成目标是用 [Antigravity CLI](https://antigravity.google/docs/ide/extensions/acp/) 协调多个 [Codex App Server](https://learn.chatgpt.com/docs/app-server) 会话。一次请求可以拆成多项任务，每项任务可以在同一原生会话里执行多轮。用户接管其中一项时，其余任务可以继续。

## 项目概览

项目按目标组织任务。每个目标有一位负责人和明确的达成条件。概览显示正在推进的目标数、执行中的任务数、已验收进度和待处理的决定。

任务验收进度按已验收任务占全部任务的比例计算。取消任务不会提高进度。所有任务验收通过后，仍需负责人确认目标是否达成。

[查看项目概览](docs/overview.png) · [查看状态模型](prototype/projects.js)

## 可靠性

执行结束和验收通过是两个独立事件。如果测试命令成功退出，却只覆盖了两项验收条件中的一项，任务仍未完成。协调层会保留已有结果，要求原会话补测。

| 场景 | 当前状态机的处理方式 |
| --- | --- |
| 多任务并行 | 从完整任务列表生成进度，优先列出需要用户处理的事项 |
| 结果重复或迟到 | 校验任务、会话和执行轮次，拒绝过期结果 |
| 用户中途接管 | 保留执行结果，暂停自动验收，交回后继续 |
| 在另一工作区作出决定 | 按原消息对应的任务和轮次执行，拒绝重复操作 |
| 刷新界面 | 重放本地操作记录，恢复尚未处理的任务和决定 |

[离线原型](docs/prototype.md)可以演示上述行为。原生进程中断、跨进程恢复和权限控制还需要接入真实会话验证。

## 本地运行

下面的命令打开独立预览。它只使用示例数据，不连接 cmux。

```sh
git clone https://github.com/xSCx/afterturn.git
cd afterturn
open cmux/web/index.html
```

最后一条命令适用于 macOS。其他系统可在浏览器中打开 `cmux/web/index.html`，无需启动服务、安装依赖或配置模型凭据。

[cmux 接入指南](docs/cmux.md)介绍真实状态读取、命令行和工作区接入。[交互原型](docs/prototype.md)单独演示派活和验收流程。
