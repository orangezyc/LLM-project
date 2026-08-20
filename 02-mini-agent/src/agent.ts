import { executeTool, toolDefinitions } from "./tools.js";
import type {
  AgentRunResult,
  AgentTraceEvent,
  ModelClient,
  ModelInputItem,
} from "./types.js";

export interface AgentOptions {
  maxSteps?: number;
  maxConsecutiveToolErrors?: number;
  logger?: (event: AgentTraceEvent) => void;
}

export async function runAgent(
  userInput: string,
  modelClient: ModelClient,
  options: AgentOptions = {},
): Promise<AgentRunResult> {
  const maxSteps = options.maxSteps ?? 5;
  const maxConsecutiveToolErrors = options.maxConsecutiveToolErrors ?? 3;
  const trace: AgentTraceEvent[] = [];
  const toolNames: string[] = [];
  const input: ModelInputItem[] = [{ role: "user", content: userInput }];
  let consecutiveToolErrors = 0;

  const record = (event: AgentTraceEvent) => {
    trace.push(event);
    options.logger?.(event);
  };

  for (let step = 1; step <= maxSteps; step++) {
    record({ step, type: "model", message: "调用模型" });

    // 关键节点 1：查看本轮发送给模型的完整上下文。
    // 模型调用前，观察 step、input、toolDefinitions。
    // debugger;
    const turn = await modelClient.createTurn(input, toolDefinitions);

    // Responses API 返回的 reasoning 和 function_call 项也必须进入下一轮上下文。
    input.push(...turn.outputItems);

    if (turn.toolCalls.length === 0) {
      if (!turn.finalText?.trim()) {
        throw new Error("模型既没有返回最终答案，也没有请求工具");
      }

      // 关键节点 6：模型不再调用工具，Agent 即将返回最终答案。
      // 返回最终答案前，观察 turn.finalText。
      // debugger;
      record({ step, type: "final", message: turn.finalText });
      return { answer: turn.finalText, steps: step, toolNames, trace };
    }

    for (const toolCall of turn.toolCalls) {
      toolNames.push(toolCall.name);
      record({
        step,
        type: "tool",
        message: `${toolCall.name} ${toolCall.arguments}`,
      });

      try {
        // 关键节点 3：查看模型选中的工具名称和参数。
        // 工具执行前，观察 toolCall.name、toolCall.arguments。
        // debugger;
        const output = await executeTool(toolCall.name, toolCall.arguments);
        consecutiveToolErrors = 0;
        // 关键节点 5：查看工具输出如何作为 function_call_output 回填上下文。
        // 工具结果回填前，观察 output 和当前 input。
        // debugger;
        input.push({
          type: "function_call_output",
          call_id: toolCall.callId,
          output,
        });
        record({ step, type: "result", message: output });
      } catch (error) {
        consecutiveToolErrors += 1;
        const message = error instanceof Error ? error.message : "工具执行失败";
        input.push({
          type: "function_call_output",
          call_id: toolCall.callId,
          output: JSON.stringify({ ok: false, error: message }),
        });
        record({ step, type: "error", message });

        if (consecutiveToolErrors >= maxConsecutiveToolErrors) {
          throw new Error(`工具连续失败 ${consecutiveToolErrors} 次，停止执行`);
        }
      }
    }
  }

  throw new Error(`Agent 超过最大执行步数：${maxSteps}`);
}
