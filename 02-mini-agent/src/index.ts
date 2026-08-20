import { runAgent } from "./agent.js";
import { MockModelClient, OpenAIModelClient } from "./model.js";
import type { AgentTraceEvent } from "./types.js";

const args = process.argv.slice(2);
const useRealModel = args.includes("--real");
const userInput =
  args.filter((arg) => !arg.startsWith("--")).join(" ") ||
  "帮我找一个支持分页、批量选择和虚拟滚动的 React 表格组件";

function printTrace(event: AgentTraceEvent) {
  const labels = {
    model: "Model",
    tool: "Tool",
    result: "Result",
    final: "Final",
    error: "Error",
  } as const;

  console.log(`[Step ${event.step}] [${labels[event.type]}] ${event.message}`);
}

async function main() {
  const apiKey = process.env.OPENAI_API_KEY;
  const modelName = process.env.OPENAI_MODEL ?? "gpt-5.6";

  if (useRealModel && !apiKey) {
    throw new Error("使用 --real 时必须设置 OPENAI_API_KEY");
  }

  const modelClient = useRealModel
    ? new OpenAIModelClient(modelName, apiKey as string)
    : new MockModelClient();

  console.log(`Mode: ${useRealModel ? `OpenAI ${modelName}` : "offline mock"}`);
  console.log(`User: ${userInput}\n`);

  const result = await runAgent(userInput, modelClient, { logger: printTrace });

  console.log(`\n完成：${result.steps} 个模型步骤，调用工具 ${result.toolNames.length} 次。`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
