# Component Scout

一个面向前端组件选型的可视化 AI Agent。用户描述框架和功能需求后，Agent 会动态搜索组件文档、核对 Props、获取代码示例，并在页面右侧实时展示执行轨迹。

## 面试展示点

- Next.js App Router 全栈架构，API Key 只存在服务端。
- 基于 OpenAI Responses API 的多轮 Function Calling。
- Demo 模式使用 LangGraph StateGraph 编排节点、状态和条件边。
- `search_component_docs`、`get_component_props`、`get_component_example` 三个只读工具。
- 使用 Zod 校验用户输入和模型生成的工具参数。
- SSE 事件流同时推送文本、模型步骤、工具调用、工具结果和耗时。
- 最大执行步数限制、工具错误回填和用户主动取消。
- 无 Key 自动使用确定性 Demo Agent，便于离线面试演示。
- 桌面双栏执行工作台与移动端响应式布局。

## 架构

```text
Browser Client
  └─ POST /api/agent
       ├─ Demo Agent（无 Key）
       │    └─ LangGraph
       │         ├─ classify
       │         ├─ search / get_props / get_example
       │         ├─ generate_answer
       │         └─ fallback
       └─ Live Agent（有 Key）
            ├─ OpenAI Responses API
            ├─ function_call
            ├─ executeTool + Zod
            ├─ function_call_output
            └─ 循环直到最终答案

Server-Sent Events
  ├─ meta
  ├─ step
  ├─ tool_call
  ├─ tool_result
  ├─ text_delta
  ├─ done
  └─ error
```

## 本地运行

```bash
npm install
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。没有 API Key 时自动进入 Demo Mode，三个示例问题都可以完整运行。

## 使用真实模型

复制环境变量模板：

```bash
cp .env.example .env.local
```

只在本地的 `.env.local` 中填写：

```env
OPENAI_API_KEY=你的真实Key
OPENAI_MODEL=gpt-5.6
```

重新启动开发服务器后，页面右上角会从 `Demo mode` 变为 `Live model`。不要将真实 Key 写入源码或提交到 Git。

## 验证

```bash
npm test
npm run lint
npm run build
```

`npm test` 覆盖三条 LangGraph 路径：需求搜索、指定组件直查、未知组件 fallback。

## 关键目录

```text
src/
├── app/
│   ├── api/agent/route.ts    # SSE Agent API
│   ├── agent-workbench.tsx   # 交互页面与流解析
│   ├── globals.css           # 视觉系统和响应式布局
│   └── page.tsx
└── lib/agent/
    ├── component-data.ts     # 演示文档数据
    ├── component-agent-graph.ts      # Demo LangGraph 工作流
    ├── component-agent-graph.test.ts # 三条路径测试
    ├── run-agent.ts          # Demo 图入口与 Live Agent Loop
    ├── tools.ts              # Tool Schema 与执行器
    └── types.ts              # SSE 事件协议
```

Function Calling 流程参考：[OpenAI 官方文档](https://developers.openai.com/api/docs/guides/function-calling/)。流式响应参考：[Streaming API responses](https://developers.openai.com/api/docs/guides/streaming-responses/)。
