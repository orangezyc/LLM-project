export type AgentMode = "demo" | "live";

export type AgentEvent =
  | { type: "meta"; mode: AgentMode; model: string }
  | { type: "step"; step: number; message: string; at: number }
  | {
      type: "tool_call";
      step: number;
      callId: string;
      name: string;
      arguments: Record<string, unknown>;
      at: number;
    }
  | {
      type: "tool_result";
      step: number;
      callId: string;
      name: string;
      result: unknown;
      durationMs: number;
      at: number;
    }
  | { type: "text_delta"; delta: string }
  | { type: "done"; steps: number; toolCount: number; durationMs: number }
  | { type: "error"; message: string };

export type EmitAgentEvent = (event: AgentEvent) => void;
