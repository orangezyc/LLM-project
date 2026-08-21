import OpenAI from "openai";
import { componentDocuments } from "./component-data";
import { executeTool, toolDefinitions } from "./tools";
import type { EmitAgentEvent } from "./types";

const INSTRUCTIONS = `
你是 Component Scout，一名严谨的前端组件顾问。
只根据工具返回的数据回答，不要编造组件、Props 或代码。
需要推荐时先搜索；用户明确指定组件时可直接查询 Props 或示例。
根据问题动态选择必要工具，不重复查询。最终回答说明选择理由、关键配置，并在需要时给出示例。
`.trim();

const sleep = (duration: number) => new Promise((resolve) => setTimeout(resolve, duration));

function safeArguments(raw: string) {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new Error("模型返回了无效的工具参数");
  }
}

async function emitText(text: string, emit: EmitAgentEvent) {
  for (const delta of text.match(/.{1,8}/gu) ?? [text]) {
    emit({ type: "text_delta", delta });
    await sleep(20);
  }
}

async function runDemoTool(
  step: number,
  name: string,
  args: Record<string, unknown>,
  emit: EmitAgentEvent,
) {
  const callId = `demo-${step}-${name}`;
  emit({ type: "step", step, message: "模型规划下一步", at: Date.now() });
  await sleep(260);
  emit({ type: "tool_call", step, callId, name, arguments: args, at: Date.now() });
  const startedAt = Date.now();
  await sleep(360);
  const result = await executeTool(name, args);
  emit({
    type: "tool_result",
    step,
    callId,
    name,
    result,
    durationMs: Date.now() - startedAt,
    at: Date.now(),
  });
  return result;
}

export async function runDemoAgent(question: string, emit: EmitAgentEvent) {
  const startedAt = Date.now();
  let step = 1;
  let toolCount = 0;
  const explicitComponent = componentDocuments.find((component) =>
    question.toLowerCase().includes(component.name.toLowerCase()),
  );

  if (explicitComponent && /属性|props|配置/i.test(question)) {
    const result = await runDemoTool(step, "get_component_props", { componentName: explicitComponent.name }, emit);
    toolCount += 1;
    const props = (result as { props: Array<{ name: string }> }).props.map((prop) => prop.name);
    await emitText(`${explicitComponent.name} 的关键属性包括 ${props.join("、")}。这些配置来自组件文档，可直接用于页面实现。`, emit);
  } else if (explicitComponent && /示例|代码|怎么用/i.test(question)) {
    const result = await runDemoTool(step, "get_component_example", { componentName: explicitComponent.name }, emit);
    toolCount += 1;
    const data = result as { componentName: string; example: string };
    await emitText(`${data.componentName} 的最小示例：\n\n${data.example}`, emit);
  } else {
    const framework = /vue/i.test(question) ? "vue" : "react";
    const searchResult = await runDemoTool(step, "search_component_docs", { query: question, framework }, emit);
    toolCount += 1;
    step += 1;
    const candidates = (searchResult as { components: Array<{ name: string }> }).components;

    if (candidates.length === 0) {
      await emitText("当前文档库没有找到完全匹配的组件。建议放宽功能条件，或补充目标框架和数据规模。", emit);
    } else {
      const componentName = candidates[0].name;
      const propsResult = await runDemoTool(step, "get_component_props", { componentName }, emit);
      toolCount += 1;
      step += 1;
      const exampleResult = await runDemoTool(step, "get_component_example", { componentName }, emit);
      toolCount += 1;
      const props = (propsResult as { props: Array<{ name: string }> }).props.map((prop) => prop.name);
      const example = (exampleResult as { example: string }).example;
      await emitText(`推荐 ${componentName}。它与当前需求的匹配度最高，关键配置为 ${props.join("、")}。\n\n示例：\n${example}`, emit);
    }
  }

  emit({ type: "done", steps: step, toolCount, durationMs: Date.now() - startedAt });
}

export async function runLiveAgent(
  question: string,
  apiKey: string,
  model: string,
  emit: EmitAgentEvent,
) {
  const client = new OpenAI({ apiKey });
  const input: Array<Record<string, unknown>> = [{ role: "user", content: question }];
  const startedAt = Date.now();
  let toolCount = 0;

  for (let step = 1; step <= 6; step += 1) {
    emit({ type: "step", step, message: "请求模型并等待决策", at: Date.now() });

    const stream = await client.responses.create({
      model,
      instructions: INSTRUCTIONS,
      input: input as never,
      tools: toolDefinitions as never,
      stream: true,
    });

    let completedResponse: { output: Array<Record<string, unknown>> } | undefined;

    for await (const event of stream) {
      if (event.type === "response.output_text.delta") {
        emit({ type: "text_delta", delta: event.delta });
      } else if (event.type === "response.completed") {
        completedResponse = event.response as unknown as { output: Array<Record<string, unknown>> };
      } else if (event.type === "error") {
        throw new Error(event.message || "模型流式响应失败");
      }
    }

    if (!completedResponse) throw new Error("模型响应未正常完成");

    input.push(...completedResponse.output);
    const toolCalls = completedResponse.output.filter((item) => item.type === "function_call");

    if (toolCalls.length === 0) {
      emit({ type: "done", steps: step, toolCount, durationMs: Date.now() - startedAt });
      return;
    }

    for (const item of toolCalls) {
      const name = String(item.name);
      const callId = String(item.call_id);
      const args = safeArguments(String(item.arguments));
      emit({ type: "tool_call", step, callId, name, arguments: args, at: Date.now() });
      const toolStartedAt = Date.now();
      let output: unknown;

      try {
        output = { ok: true, data: await executeTool(name, args) };
      } catch (error) {
        output = { ok: false, error: error instanceof Error ? error.message : "工具执行失败" };
      }

      toolCount += 1;
      emit({
        type: "tool_result",
        step,
        callId,
        name,
        result: output,
        durationMs: Date.now() - toolStartedAt,
        at: Date.now(),
      });
      input.push({ type: "function_call_output", call_id: callId, output: JSON.stringify(output) });
    }
  }

  throw new Error("Agent 超过最大执行步数：6");
}
