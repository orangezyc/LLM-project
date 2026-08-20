export interface FunctionToolDefinition {
  type: "function";
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  strict: true;
}

export interface ModelInputItem {
  role?: "user" | "assistant" | "system";
  content?: string;
  type?: string;
  call_id?: string;
  output?: string;
  [key: string]: unknown;
}

export interface ModelOutputItem extends Record<string, unknown> {
  type: string;
}

export interface ToolCall {
  callId: string;
  name: string;
  arguments: string;
}

export interface ModelTurn {
  outputItems: ModelOutputItem[];
  finalText?: string;
  toolCalls: ToolCall[];
}

export interface ModelClient {
  createTurn(
    input: ModelInputItem[],
    tools: FunctionToolDefinition[],
  ): Promise<ModelTurn>;
}

export interface AgentTraceEvent {
  step: number;
  type: "model" | "tool" | "result" | "final" | "error";
  message: string;
}

export interface AgentRunResult {
  answer: string;
  steps: number;
  toolNames: string[];
  trace: AgentTraceEvent[];
}
