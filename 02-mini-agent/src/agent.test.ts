import assert from "node:assert/strict";
import test from "node:test";

import { runAgent } from "./agent.js";
import { MockModelClient } from "./model.js";
import type { ModelClient, ModelTurn } from "./types.js";

test("Mock Agent 完成三次工具调用后返回答案", async () => {
  const result = await runAgent(
    "帮我找一个支持分页、批量选择和虚拟滚动的 React 表格组件",
    new MockModelClient(),
  );

  assert.equal(result.steps, 4);
  assert.deepEqual(result.toolNames, [
    "search_component_docs",
    "get_component_props",
    "get_component_example",
  ]);
  assert.match(result.answer, /DataTable/);
});

test("Mock 模型使用示例工具的实际结果生成最终答案", async () => {
  const model = new MockModelClient();
  const turn = await model.createTurn(
    [
      { role: "user", content: "给我一个组件示例" },
      { type: "function_call_output", call_id: "search", output: "{}" },
      { type: "function_call_output", call_id: "props", output: "{}" },
      {
        type: "function_call_output",
        call_id: "example",
        output: JSON.stringify({
          ok: true,
          data: {
            componentName: "CustomTable",
            example: "<CustomTable dynamic />",
          },
        }),
      },
    ],
  );

  assert.match(turn.finalText ?? "", /CustomTable/);
  assert.match(turn.finalText ?? "", /<CustomTable dynamic \/>/);
});

test("Agent 达到最大步数后终止", async () => {
  const endlessModel: ModelClient = {
    async createTurn(): Promise<ModelTurn> {
      return {
        outputItems: [
          {
            type: "function_call",
            call_id: "endless",
            name: "search_component_docs",
            arguments: "{}",
          },
        ],
        toolCalls: [
          {
            callId: "endless",
            name: "search_component_docs",
            arguments: JSON.stringify({ query: "分页", framework: "react" }),
          },
        ],
      };
    },
  };

  await assert.rejects(
    runAgent("一直搜索", endlessModel, { maxSteps: 2 }),
    /最大执行步数：2/,
  );
});

test("工具连续失败达到上限后终止", async () => {
  const invalidToolModel: ModelClient = {
    async createTurn(): Promise<ModelTurn> {
      return {
        outputItems: [
          {
            type: "function_call",
            call_id: "invalid",
            name: "missing_tool",
            arguments: "{}",
          },
        ],
        toolCalls: [
          {
            callId: "invalid",
            name: "missing_tool",
            arguments: "{}",
          },
        ],
      };
    },
  };

  await assert.rejects(
    runAgent("调用错误工具", invalidToolModel, {
      maxSteps: 5,
      maxConsecutiveToolErrors: 2,
    }),
    /连续失败 2 次/,
  );
});
