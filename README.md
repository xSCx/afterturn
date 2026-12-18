# Afterturn

A local-first design for one ongoing conversation across multiple agent harnesses. The offline prototype simulates Antigravity delegating to Codex, reviewing evidence and asking for a follow-up.

**只跟一个主 Agent 聊天，把具体工作交给不同的 Agent。** 你可以继续聊别的事，也可以随时进入某个任务，直接告诉执行它的 Agent 该怎么做。

比如你一句话交代两件事，修好 CSV 导出、查清搜索翻页重复的原因。你问一次进度，就能看到两项结果和还没做完的部分。补测由 agy 跟进，只有需要你决定的事项才留在主对话里等你处理。

**当前是设计原型。** 两个案例和回复都是预设的。演示不联网，不调用模型，不读取你的仓库，也不会执行命令。

![两个工作区共用一个主对话。用户正在查看 CSV，仍可直接交回搜索任务。](docs/preview.png)

## 试一遍

下载仓库后直接用浏览器打开 [prototype/index.html](prototype/index.html)。也可以在 macOS 终端执行以下命令。

```sh
git clone https://github.com/xSCx/afterturn.git
cd afterturn
open prototype/index.html
```

- **让 agy 自己跟进。** 点击「模拟 Codex 交付」。第一轮缺一项证据，agy 会要求补测。主对话保持安静。点「全部进度」看缺项，点「追问」了解过程，再模拟补充证据。
- **中途接管。** 点击「接管会话」，让 Codex 一起测两种结尾。模拟交付后，切换到另一个工作区。原任务的「交回验收」仍在主对话里，点一下就能完成验收。
- **同时推进两件事。** 点左侧工作区切换任务。在右侧选「会话记录」查看经过。取消其中一项，再问「全部进度」，另一项仍会继续。

演示只在当前浏览器保存操作记录。允许本地存储时，刷新可以继续。点击「重新开始」只重置这个演示。

## 设计与进度

[产品设计](docs/product.md) 讲清主对话、任务详情、接管和验收分别解决什么问题。[技术设计](docs/architecture.md) 说明怎样连接原生会话、避免重复派活，以及断线时如何恢复。

- [x] 离线验证多项任务汇总、消息内操作、补测、接管、取消和事件重放。
- [ ] 在临时样例仓库接通一个只读 Codex 会话，验证中断和恢复。
- [ ] 让 agy 实际派发任务，收到结果后自动验收，记录每次唤醒的原因。
- [ ] 验证权限边界和崩溃恢复，再开放独立工作区写入。

## 运行测试

使用 Node.js 22 或更高版本，无需安装依赖。

```sh
node --test tests/*.test.js
```

测试覆盖原型的状态变化。两个 CLI 的兼容性和真实模型的验收质量仍待验证。
