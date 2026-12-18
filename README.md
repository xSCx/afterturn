# Afterturn

A local-first design for one ongoing conversation across multiple agent harnesses. The offline prototype simulates Antigravity delegating to Codex, reviewing evidence and asking for a follow-up.

**只跟一个主 Agent 聊天，把具体工作交给不同的 Agent。** 你可以继续聊别的事，也可以随时进入某个任务，直接告诉执行它的 Agent 该怎么做。

比如你请 agy 让 Codex 修复 CSV 导出丢行。Codex 交回一份通过的测试，但它只测了末尾有换行符的文件。agy 发现遗漏，回到原来的 Codex 会话要求补测。这时，你已经在和它讨论第二个问题了。

**当前是设计原型。** 两个案例和回复都是预设的。演示不联网，不调用模型，不读取你的仓库，也不会执行命令。

![离线原型。Codex 在原会话补测 CSV，另一个任务正在排查重复结果。](docs/preview.png)

## 试一遍

下载仓库后直接用浏览器打开 [prototype/index.html](prototype/index.html)。也可以在 macOS 终端执行以下命令。

```sh
git clone https://github.com/xSCx/afterturn.git
cd afterturn
open prototype/index.html
```

- **让 agy 自己跟进。** 点击「模拟 Codex 交付」。第一轮缺一项证据，agy 会要求补测。点击「模拟补充证据」，观察验收结果。
- **中途接管。** 重新开始，点击「接管会话」，让 Codex 一起测两种结尾。模拟交付后，任务停在「待验收」。交回 agy 后，第一轮就能通过。
- **同时推进两件事。** 点击「另查搜索结果重复」，切换两项任务，试着问进度或取消其中一项。

演示只在当前浏览器保存操作记录。允许本地存储时，刷新可以继续。点击「重新开始」只重置这个演示。

## 设计与进度

[产品设计](docs/product.md) 讲清主对话、任务详情、接管和验收分别解决什么问题。[技术设计](docs/architecture.md) 说明怎样连接原生会话、避免重复派活，以及断线时如何恢复。

- [x] 离线验证并行任务、补测、接管、取消和事件重放。
- [ ] 在临时样例仓库接通一个只读 Codex 会话，验证中断和恢复。
- [ ] 让 agy 实际派发任务，收到结果后自动验收，记录每次唤醒的原因。
- [ ] 验证权限边界和崩溃恢复，再开放独立工作区写入。

## 运行测试

使用 Node.js 22 或更高版本，无需安装依赖。

```sh
node --test tests/*.test.js
```

测试覆盖原型的状态变化。两个 CLI 的兼容性和真实模型的验收质量仍待验证。
