# Mini Agent

一个不依赖 Agent 框架的 TypeScript CLI，用最少代码跑通完整工具调用循环：

```text
用户输入 -> 模型选择工具 -> 应用校验并执行 -> 结果返回模型 -> 最终回答
```

项目默认使用离线 Mock，因此没有 API Key 也可以观察三次工具调用。配置 OpenAI API Key 后，可以切换到真实 Responses API。

## 目录

```text
src/
├── agent.ts       # Agent Loop 与终止条件
├── index.ts       # CLI 入口
├── mock-data.ts   # 模拟组件库
├── model.ts       # Mock/OpenAI 模型适配器
├── tools.ts       # 三个只读工具与参数校验
├── types.ts       # 核心类型
└── *.test.ts      # Agent Loop 和工具测试
```

## 安装与运行

```bash
npm install
npm run demo
```

`npm run demo` 会先把 TypeScript 编译到 `dist/`，然后用普通 Node.js 执行，不依赖 `node --import`。

传入自己的问题：

```bash
npm run demo -- "帮我找一个支持分页、批量选择和虚拟滚动的 React 表格组件"
```

Mock 会依次执行：

```text
search_component_docs -> get_component_props -> get_component_example -> 最终回答
```

## 使用真实模型

项目已经提供本地 `.env` 和可提交的 `.env.example`。只在 `.env` 中填入自己的密钥：

```env
OPENAI_API_KEY=你的真实Key
OPENAI_MODEL=gpt-5.6
```

然后直接运行：

```bash
npm run real -- "帮我找一个支持分页和虚拟滚动的 React 表格组件"
```

只有显式传入 `--real` 才会调用真实 API，避免误产生费用。

真实模型会根据问题动态选择工具，不保证每次调用全部三个工具：

```bash
npm run real -- "DataTable 有哪些属性？"
npm run real -- "给我一个 VirtualTable 的使用示例"
```

## 验证

```bash
npm run typecheck
npm test
```

## 断点调试

用 VS Code 或 Cursor 单独打开本目录，在 TypeScript 源码中设置断点，然后打开“运行和调试”，选择 `Debug Mini Agent (Mock)` 并按 F5。调试器会先编译代码，再通过 Source Map 停在对应的 TypeScript 行。

在 `.env` 填好 Key 后，可以选择 `Debug Mini Agent (Real)` 调试真实模型调用。

也可以从终端启动 Node 调试端口：

```bash
npm run debug:mock
```

看到 `// debugger listening` 后，用编辑器的 Node Attach 调试器或 Chrome DevTools 连接。

项目实现了以下终止条件：

- 模型返回最终答案。
- 达到最大执行步数。
- 工具连续失败达到上限。
- 模型既没有回答也没有调用工具。

参考：[OpenAI Function Calling 官方文档](https://developers.openai.com/api/docs/guides/function-calling/)
