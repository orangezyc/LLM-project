import { z } from "zod";

import { componentDocuments } from "./mock-data.js";
import type { FunctionToolDefinition } from "./types.js";

const searchComponentDocsSchema = z
  .object({
    query: z.string().min(1),
    framework: z.enum(["react", "vue"]),
  })
  .strict();

const getComponentPropsSchema = z
  .object({
    componentName: z.string().min(1),
  })
  .strict();

const getComponentExampleSchema = z
  .object({
    componentName: z.string().min(1),
  })
  .strict();

export const toolDefinitions: FunctionToolDefinition[] = [
  {
    type: "function",
    name: "search_component_docs",
    description:
      "只读查询组件库文档。当用户需要选择 React 或 Vue 组件、比较组件能力时使用。",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "用户需要的组件能力，例如分页、批量选择和虚拟滚动。",
        },
        framework: {
          type: "string",
          enum: ["react", "vue"],
          description: "目标前端框架。",
        },
      },
      required: ["query", "framework"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "get_component_props",
    description: "只读查询指定组件的属性。找到候选组件后，用它确认具体能力和配置方式。",
    parameters: {
      type: "object",
      properties: {
        componentName: {
          type: "string",
          description: "要查询的组件名称，例如 DataTable。",
        },
      },
      required: ["componentName"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "get_component_example",
    description: "只读查询指定组件的最小使用示例。确认组件和属性后，用它获取示例代码。",
    parameters: {
      type: "object",
      properties: {
        componentName: {
          type: "string",
          description: "要查询示例的组件名称，例如 DataTable。",
        },
      },
      required: ["componentName"],
      additionalProperties: false,
    },
    strict: true,
  },
];

function searchComponentDocs(input: z.infer<typeof searchComponentDocsSchema>) {
  const ranked = componentDocuments
    .filter((component) => component.framework === input.framework)
    .map((component) => ({
      component,
      score: component.features.filter((feature) => input.query.includes(feature)).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score);

  return {
    components: ranked.map(({ component, score }) => ({
      name: component.name,
      description: component.description,
      documentUrl: component.documentUrl,
      matchedFeatures: component.features.filter((feature) =>
        input.query.includes(feature),
      ),
      score,
    })),
  };
}

function getComponentProps(input: z.infer<typeof getComponentPropsSchema>) {
  const component = componentDocuments.find(
    (candidate) => candidate.name === input.componentName,
  );

  if (!component) {
    throw new Error(`未找到组件：${input.componentName}`);
  }

  return {
    componentName: component.name,
    description: component.description,
    props: component.props,
  };
}

function getComponentExample(input: z.infer<typeof getComponentExampleSchema>) {
  const component = componentDocuments.find(
    (candidate) => candidate.name === input.componentName,
  );

  if (!component) {
    throw new Error(`未找到组件：${input.componentName}`);
  }

  return {
    componentName: component.name,
    example: component.example,
  };
}

export async function executeTool(name: string, rawArguments: string): Promise<string> {
  let parsedArguments: unknown;

  // 关键节点 4：查看 Function Calling 传来的原始 JSON 参数。
  // 工具参数解析前，观察 name、rawArguments。
  // debugger;
  try {
    parsedArguments = JSON.parse(rawArguments);
  } catch {
    throw new Error(`工具 ${name} 的参数不是有效 JSON`);
  }

  switch (name) {
    case "search_component_docs": {
      const input = searchComponentDocsSchema.parse(parsedArguments);
      return JSON.stringify({ ok: true, data: searchComponentDocs(input) });
    }
    case "get_component_props": {
      const input = getComponentPropsSchema.parse(parsedArguments);
      return JSON.stringify({ ok: true, data: getComponentProps(input) });
    }
    case "get_component_example": {
      const input = getComponentExampleSchema.parse(parsedArguments);
      return JSON.stringify({ ok: true, data: getComponentExample(input) });
    }
    default:
      throw new Error(`未知工具：${name}`);
  }
}
