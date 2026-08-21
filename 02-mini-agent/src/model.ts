import OpenAI from "openai";

import type {
  FunctionToolDefinition,
  ModelClient,
  ModelInputItem,
  ModelOutputItem,
  ModelTurn,
} from "./types.js";

const DEFAULT_INSTRUCTIONS = `
你是前端组件顾问。
优先使用提供的只读工具查询事实，不要编造组件能力。
根据用户意图动态选择工具：需要推荐时先搜索候选组件；用户明确指定组件时可以直接查询。
需要确认配置时查询组件属性，需要代码时查询组件示例。不要重复调用已经得到结果的工具。
根据工具返回的真实数据用中文回答；如果没有匹配结果，要明确说明。
`.trim();

interface MockExampleResult {
  ok: true;
  data: {
    componentName: string;
    example: string;
  };
}

function parseMockExampleResult(item: ModelInputItem | undefined): MockExampleResult {
  if (typeof item?.output !== "string") {
    throw new Error("Mock 示例工具缺少输出");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(item.output);
  } catch {
    throw new Error("Mock 示例工具输出不是有效 JSON");
  }

  const result = parsed as Partial<MockExampleResult>;
  if (
    result.ok !== true ||
    typeof result.data?.componentName !== "string" ||
    typeof result.data.example !== "string"
  ) {
    throw new Error("Mock 示例工具输出结构不正确");
  }

  return result as MockExampleResult;
}

export class OpenAIModelClient implements ModelClient {
  private readonly client: OpenAI;

  constructor(
    private readonly model: string,
    apiKey: string,
  ) {
    this.client = new OpenAI({ apiKey });
  }

  async createTurn(
    input: ModelInputItem[],
    tools: FunctionToolDefinition[],
  ): Promise<ModelTurn> {
    const response = await this.client.responses.create({
      model: this.model,
      instructions: DEFAULT_INSTRUCTIONS,
      input: input as never,
      tools: tools as never,
    });

    const outputItems = response.output as unknown as ModelOutputItem[];
    const toolCalls = response.output.flatMap((item) => {
      if (item.type !== "function_call") {
        return [];
      }

      return [
        {
          callId: item.call_id,
          name: item.name,
          arguments: item.arguments,
        },
      ];
    });

    return {
      outputItems,
      finalText: response.output_text || undefined,
      toolCalls,
    };
  }
}

export class MockModelClient implements ModelClient {
  async createTurn(input: ModelInputItem[]): Promise<ModelTurn> {
    const toolResults = input.filter((item) => item.type === "function_call_output");

    // 关键节点 2：Mock 模型根据已有工具结果数量决定下一步。
    // Mock 模型做决策前，观察 toolResults.length。
    // debugger;
    if (toolResults.length === 0) {
      const item: ModelOutputItem = {
        type: "function_call",
        call_id: "mock-search-1",
        name: "search_component_docs",
        arguments: JSON.stringify({
          query: "分页、批量选择和虚拟滚动",
          framework: "react",
        }),
      };

      return {
        outputItems: [item],
        toolCalls: [
          {
            callId: "mock-search-1",
            name: "search_component_docs",
            arguments: String(item.arguments),
          },
        ],
      };
    }

    if (toolResults.length === 1) {
      const item: ModelOutputItem = {
        type: "function_call",
        call_id: "mock-props-1",
        name: "get_component_props",
        arguments: JSON.stringify({ componentName: "DataTable" }),
      };

      return {
        outputItems: [item],
        toolCalls: [
          {
            callId: "mock-props-1",
            name: "get_component_props",
            arguments: String(item.arguments),
          },
        ],
      };
    }

    if (toolResults.length === 2) {
      const item: ModelOutputItem = {
        type: "function_call",
        call_id: "mock-example-1",
        name: "get_component_example",
        arguments: JSON.stringify({ componentName: "DataTable" }),
      };

      return {
        outputItems: [item],
        toolCalls: [
          {
            callId: "mock-example-1",
            name: "get_component_example",
            arguments: String(item.arguments),
          },
        ],
      };
    }
    // 与真实模型一样，从 function_call_output 中读取工具返回的数据。
    const exampleResult = parseMockExampleResult(toolResults[2]);
    return {
      outputItems: [],
      finalText: `推荐使用 ${exampleResult.data.componentName}：通过 pagination 配置分页，rowSelection 配置批量选择，并将 virtual 设置为 true 开启虚拟滚动。示例：${exampleResult.data.example}`,
      toolCalls: [],
    };
  }
}
