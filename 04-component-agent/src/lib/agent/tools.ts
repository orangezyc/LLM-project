import { z } from "zod";
import { componentDocuments } from "./component-data";

const searchSchema = z.object({
  query: z.string().min(1),
  framework: z.enum(["react", "vue"]),
}).strict();

const componentSchema = z.object({
  componentName: z.string().min(1),
}).strict();

export const toolDefinitions = [
  {
    type: "function",
    name: "search_component_docs",
    description: "按框架和功能需求只读搜索组件文档，用于推荐或比较组件。",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "用户需要的功能，例如分页、批量选择、虚拟滚动" },
        framework: { type: "string", enum: ["react", "vue"], description: "目标前端框架" },
      },
      required: ["query", "framework"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "get_component_props",
    description: "只读查询明确组件的 Props 和配置方式。",
    parameters: {
      type: "object",
      properties: {
        componentName: { type: "string", description: "组件名称，例如 DataTable" },
      },
      required: ["componentName"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "get_component_example",
    description: "只读查询明确组件的最小代码示例。",
    parameters: {
      type: "object",
      properties: {
        componentName: { type: "string", description: "组件名称，例如 DataTable" },
      },
      required: ["componentName"],
      additionalProperties: false,
    },
    strict: true,
  },
] as const;

function findComponent(componentName: string) {
  const component = componentDocuments.find(
    (candidate) => candidate.name.toLowerCase() === componentName.toLowerCase(),
  );

  if (!component) throw new Error(`未找到组件：${componentName}`);
  return component;
}

export async function executeTool(name: string, rawArguments: unknown) {
  if (name === "search_component_docs") {
    const input = searchSchema.parse(rawArguments);
    const components = componentDocuments
      .filter((component) => component.framework === input.framework)
      .map((component) => ({
        component,
        score: component.features.filter((feature) => input.query.includes(feature)).length,
      }))
      .filter(({ score }) => score > 0)
      .sort((left, right) => right.score - left.score)
      .map(({ component, score }) => ({
        name: component.name,
        description: component.description,
        documentUrl: component.documentUrl,
        matchedFeatures: component.features.filter((feature) => input.query.includes(feature)),
        score,
      }));

    return { components };
  }

  const input = componentSchema.parse(rawArguments);
  const component = findComponent(input.componentName);

  if (name === "get_component_props") {
    return { componentName: component.name, description: component.description, props: component.props };
  }

  if (name === "get_component_example") {
    return { componentName: component.name, example: component.example, documentUrl: component.documentUrl };
  }

  throw new Error(`未知工具：${name}`);
}
