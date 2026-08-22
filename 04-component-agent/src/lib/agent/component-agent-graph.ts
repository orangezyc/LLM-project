import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { componentDocuments } from "./component-data";
import { executeTool } from "./tools";
import type { EmitAgentEvent } from "./types";

type Intent = "recommend" | "props" | "example";
type Framework = "react" | "vue";

// Agent 工作流的共享数据对象
const ComponentAgentState = Annotation.Root({
  question: Annotation<string>(),
  intent: Annotation<Intent>(),
  framework: Annotation<Framework>(),
  componentName: Annotation<string | null>(),
  props: Annotation<string[]>(),
  example: Annotation<string | null>(),
  answer: Annotation<string>(),
  error: Annotation<string | null>(),
  step: Annotation<number>(),
  toolCount: Annotation<number>(),
  path: Annotation<string[]>({ // path 用来记录经过了哪些节点：例如：["recommend", "props", "example"]
    reducer: (current, update) => [...current, ...update],
    default: () => [],
  }),
});

export type ComponentAgentGraphState = typeof ComponentAgentState.State;

interface GraphOptions {
  emit?: EmitAgentEvent;
  sleep?: (duration: number) => Promise<void>;
}

interface ToolRunResult {
  data?: Record<string, unknown>;
  error?: string;
  step: number;
  toolCount: number;
}

const noopEmit: EmitAgentEvent = () => undefined;
const defaultSleep = (duration: number) => new Promise<void>((resolve) => setTimeout(resolve, duration));

function extractRequestedComponent(question: string) {
  const known = componentDocuments.find((component) =>
    question.toLowerCase().includes(component.name.toLowerCase()),
  );
  if (known) return known.name;

  return question.match(/\b([A-Z][A-Za-z0-9]*(?:Table|Grid|List))\b/)?.[1] ?? null;
}

export function createComponentAgentGraph(options: GraphOptions = {}) {
  const emit = options.emit ?? noopEmit;
  const sleep = options.sleep ?? defaultSleep;
  // 所有工具调用都经过 runTool()。
  // 它是 LangGraph 和原有工具系统之间的桥梁：
  // LangGraph 节点
  //   ↓
  // runTool()
  //   ↓
  // executeTool()
  //   ↓
  // tools.ts
  //   ↓
  // component-data.ts

  const runTool = async (
    state: ComponentAgentGraphState,
    name: string,
    args: Record<string, unknown>,
  ): Promise<ToolRunResult> => {
    const step = state.step + 1;
    const callId = `graph-${step}-${name}`;
    // 同时它把执行过程通过 emit() 发给前端：
    emit({ type: "step", step, message: "LangGraph 执行下一个节点", at: Date.now() });
    await sleep(260);
    emit({ type: "tool_call", step, callId, name, arguments: args, at: Date.now() });
    const startedAt = Date.now();
    await sleep(360);

    try {
      const data = await executeTool(name, args) as Record<string, unknown>;
      emit({
        type: "tool_result",
        step,
        callId,
        name,
        result: data,
        durationMs: Date.now() - startedAt,
        at: Date.now(),
      });
      return { data, step, toolCount: state.toolCount + 1 };
    } catch (error) {
      const message = error instanceof Error ? error.message : "工具执行失败";
      emit({
        type: "tool_result",
        step,
        callId,
        name,
        result: { ok: false, error: message },
        durationMs: Date.now() - startedAt,
        at: Date.now(),
      });
      return { error: message, step, toolCount: state.toolCount + 1 };
    }
  };

// 第一个节点：classify
  const classify = (state: ComponentAgentGraphState) => {
    const componentName = extractRequestedComponent(state.question);
    const intent: Intent = /示例|代码|怎么用/i.test(state.question)
      ? "example"
      : /属性|props|配置/i.test(state.question)
        ? "props"
        : "recommend";

    // 识别用户意图
    // 识别组件名称
    // 识别 React 或 Vue
    return {
      intent,
      componentName,
      framework: /vue/i.test(state.question) ? "vue" as const : "react" as const,
      path: ["classify"],
    };
  };

  const search = async (state: ComponentAgentGraphState) => {
    const run = await runTool(state, "search_component_docs", {
      query: state.question,
      framework: state.framework,
    });
    const components = run.data?.components as Array<{ name: string }> | undefined;
    // 搜索成功后把第一个组件写入 State：
    return {
      componentName: components?.[0]?.name ?? null,
      error: run.error ?? (components?.length ? null : "当前文档库没有找到匹配的组件"),
      step: run.step,
      toolCount: run.toolCount,
      path: ["search"],
    };
  };

  const getProps = async (state: ComponentAgentGraphState) => {
    const run = await runTool(state, "get_component_props", {
      componentName: state.componentName,
    });
    const props = run.data?.props as Array<{ name: string }> | undefined;

    return {
      props: props?.map((prop) => prop.name) ?? [],
      error: run.error ?? null,
      step: run.step,
      toolCount: run.toolCount,
      path: ["get_props"],
    };
  };

  const getExample = async (state: ComponentAgentGraphState) => {
    const run = await runTool(state, "get_component_example", {
      componentName: state.componentName,
    });

    return {
      example: typeof run.data?.example === "string" ? run.data.example : null,
      error: run.error ?? null,
      step: run.step,
      toolCount: run.toolCount,
      path: ["get_example"],
    };
  };

  // 生成答案节点
  const generateAnswer = (state: ComponentAgentGraphState) => {
    let text: string;
    if (state.intent === "props") {
      text = `${state.componentName} 的关键属性包括 ${state.props.join("、")}。这些配置来自组件文档，可直接用于页面实现。`;
    } else if (state.intent === "example") {
      text = `${state.componentName} 的最小示例：\n\n${state.example}`;
    } else {
      text = `推荐 ${state.componentName}。它与当前需求的匹配度最高，关键配置为 ${state.props.join("、")}。\n\n示例：\n${state.example}`;
    }

    return { answer: text, path: ["generate_answer"] };
  };

  const fallback = (state: ComponentAgentGraphState) => ({
    answer: `${state.error ?? "组件查询失败"}。请检查组件名称，或补充目标框架和功能需求。`,
    path: ["fallback"],
  });

  // 条件边决定下一步
  // 这就是 LangGraph 的 Conditional Edge。
  const routeAfterClassify = (state: ComponentAgentGraphState) => {
    if (state.intent === "recommend") return "search";
    return state.intent === "example" ? "get_example" : "get_props";
  };
  const routeAfterSearch = (state: ComponentAgentGraphState) => state.error ? "fallback" : "get_props";
/**
 * 根据组件代理图状态确定路由后的路径
 * @param state - 组件代理图状态对象，包含错误信息和意图等字段
 * @returns 返回路由路径字符串，可能是"fallback"、"get_example"或"generate_answer"
 */


// 成功和失败分支
  const routeAfterProps = (state: ComponentAgentGraphState) => {
  // 如果状态中存在错误信息，则返回"fallback"路径
    if (state.error) return "fallback";
  // 根据意图返回不同路径：如果是"recommend"意图则返回"get_example"，否则返回"generate_answer"
    return state.intent === "recommend" ? "get_example" : "generate_answer";
  };
  const routeAfterExample = (state: ComponentAgentGraphState) => state.error ? "fallback" : "generate_answer";

  return new StateGraph(ComponentAgentState)
    .addNode("classify", classify)
    .addNode("search", search)
    .addNode("get_props", getProps)
    .addNode("get_example", getExample)
    .addNode("generate_answer", generateAnswer)
    .addNode("fallback", fallback)
    .addEdge(START, "classify")
    .addConditionalEdges("classify", routeAfterClassify, ["search", "get_props", "get_example"]) 
    //从哪个节点出发、使用哪个函数判断、允许跳转到哪些节点
    .addConditionalEdges("search", routeAfterSearch, ["get_props", "fallback"])
    .addConditionalEdges("get_props", routeAfterProps, ["get_example", "generate_answer", "fallback"])
    .addConditionalEdges("get_example", routeAfterExample, ["generate_answer", "fallback"])
    .addEdge("generate_answer", END)
    .addEdge("fallback", END)
    .compile();
}

export async function runComponentAgentGraph(question: string, options: GraphOptions = {}) {
  const graph = createComponentAgentGraph(options);
  return graph.invoke({
    question,
    intent: "recommend",
    framework: "react",
    componentName: null,
    props: [],
    example: null,
    answer: "",
    error: null,
    step: 0,
    toolCount: 0,
    path: [],
  });
}
