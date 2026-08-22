import OpenAI from "openai";
import { runComponentAgentGraph } from "./component-agent-graph";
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


export async function runDemoAgent(question: string, emit: EmitAgentEvent) {
  const startedAt = Date.now();
// 1. 把问题交给 LangGraph
  const result = await runComponentAgentGraph(question, { emit });
  // 2. 把最终答案流式发送给页面
  await emitText(result.answer, emit);
// 3. 发送 done 结束事件
  emit({
    type: "done",
    steps: result.step,
    toolCount: result.toolCount,
    durationMs: Date.now() - startedAt,
  });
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
