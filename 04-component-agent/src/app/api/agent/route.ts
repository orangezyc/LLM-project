import { z } from "zod";
import { runDemoAgent, runLiveAgent } from "@/lib/agent/run-agent";
import type { AgentEvent } from "@/lib/agent/types";

export const runtime = "nodejs";

const requestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
}).strict();

export async function POST(request: Request) {
  let message: string;

  try {
    const body = requestSchema.parse(await request.json());
    message = body.message;
  } catch {
    return Response.json({ error: "请输入 1 到 2000 个字符的问题" }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || "gpt-5.6";
  const mode = apiKey ? "live" : "demo";

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const emit = (event: AgentEvent) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };

      void (async () => {
        try {
          emit({ type: "meta", mode, model: apiKey ? model : "deterministic-demo" });
          if (apiKey) {
            await runLiveAgent(message, apiKey, model, emit);
          } else {
            await runDemoAgent(message, emit);
            // await runDemoAgent(
            //   "DataTable 有哪些属性？",
            //   把事件发送给前端,
            // );
            
          }
        } catch (error) {
          emit({ type: "error", message: error instanceof Error ? error.message : "Agent 执行失败" });
        } finally {
          controller.close();
        }
      })();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
