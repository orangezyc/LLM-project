"use client";

import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import type { AgentEvent, AgentMode } from "@/lib/agent/types";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

type TraceEvent = Exclude<AgentEvent, { type: "text_delta" } | { type: "meta" }>;

const suggestions = [
  "帮我找一个支持分页、批量选择和虚拟滚动的 React 表格组件",
  "DataTable 有哪些属性？",
  "给我一个 VirtualTable 的使用示例",
];

const toolLabels: Record<string, string> = {
  search_component_docs: "搜索组件文档",
  get_component_props: "读取组件属性",
  get_component_example: "获取代码示例",
};

function parseSseBlock(block: string) {
  const data = block
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .join("");
  return data ? (JSON.parse(data) as AgentEvent) : null;
}

function TraceCard({ event, index }: { event: TraceEvent; index: number }) {
  const at = "at" in event
    ? new Date(event.at).toLocaleTimeString("zh-CN", {
        hour12: false,
        minute: "2-digit",
        second: "2-digit",
      })
    : "";
  let title = "Agent 状态";
  let body = "";

  if (event.type === "step") {
    title = `Step ${event.step} · 模型决策`;
    body = event.message;
  } else if (event.type === "tool_call") {
    title = toolLabels[event.name] || event.name;
    body = JSON.stringify(event.arguments, null, 2);
  } else if (event.type === "tool_result") {
    title = `${toolLabels[event.name] || event.name} · 完成`;
    body = JSON.stringify(event.result, null, 2);
  } else if (event.type === "done") {
    title = "任务完成";
    body = `${event.steps} 个模型步骤 · ${event.toolCount} 次工具调用 · ${event.durationMs}ms`;
  } else if (event.type === "error") {
    title = "执行失败";
    body = event.message;
  }

  return (
    <article className={`trace-item ${event.type}`}>
      <span className="trace-node">{String(index + 1).padStart(2, "0")}</span>
      <div className="trace-card">
        <div className="trace-card-head">
          <span className="trace-kind">{event.type.replace("_", " ")}</span>
          <span className="trace-time">
            {event.type === "tool_result" ? `${event.durationMs}ms · ` : ""}{at}
          </span>
        </div>
        <div className="trace-card-body">
          <strong>{title}</strong>
          {event.type === "tool_call" || event.type === "tool_result" ? <pre>{body}</pre> : <p>{body}</p>}
        </div>
      </div>
    </article>
  );
}

export function AgentWorkbench() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState<AgentMode>("demo");
  const [model, setModel] = useState("deterministic-demo");
  const controllerRef = useRef<AbortController | null>(null);
  const conversationEndRef = useRef<HTMLDivElement | null>(null);
  const traceEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  useEffect(() => {
    traceEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [trace]);

  const appendAssistantDelta = (delta: string) => {
    setMessages((current) => {
      const next = [...current];
      const last = next[next.length - 1];
      if (last?.role === "assistant") {
        next[next.length - 1] = { ...last, content: last.content + delta };
      }
      return next;
    });
  };

  const submitMessage = async (message: string) => {
    const value = message.trim();
    if (!value || running) return;

    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setTrace([]);
    setInput("");
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", content: value },
      { id: crypto.randomUUID(), role: "assistant", content: "" },
    ]);

    try {
      
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: value }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) throw new Error("Agent 服务暂时不可用");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        debugger
        const { value: chunk, done } = await reader.read();
        buffer += decoder.decode(chunk, { stream: !done });
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() || "";

        for (const block of blocks) {
          const event = parseSseBlock(block);
          if (!event) continue;
debugger
          if (event.type === "meta") {
            setMode(event.mode);
            setModel(event.model);
          } else if (event.type === "text_delta") {
            appendAssistantDelta(event.delta);
          } else {
            setTrace((current) => [...current, event]);
            if (event.type === "error") appendAssistantDelta(`执行失败：${event.message}`);
          }
        }

        if (done) break;
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        appendAssistantDelta(error instanceof Error ? error.message : "请求失败");
      }
    } finally {
      setRunning(false);
      controllerRef.current = null;
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitMessage(input);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitMessage(input);
    }
  };

  const stop = () => {
    controllerRef.current?.abort();
    setRunning(false);
  };

  return (
    <main className="workbench">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">CS</span>
          <div>
            <div className="brand-name">Component Scout</div>
            <div className="brand-subtitle">Agent execution workbench</div>
          </div>
        </div>
        <div className="topbar-meta">
          <span className={`mode-pill ${mode}`}>
            <i className="mode-dot" /> {mode === "live" ? "Live model" : "Demo mode"}
          </span>
          <span className="status-pill">{model}</span>
        </div>
      </header>

      <div className="workspace-grid">
        <section className="conversation-panel">
          <div className="conversation-scroll">
            {messages.length === 0 ? (
              <div className="hero">
                <div className="eyebrow">Transparent agent decisions</div>
                <h1>选组件，<br />别再靠<em>猜。</em></h1>
                <p className="hero-copy">
                  描述你的框架、数据规模和交互需求。Agent 会检索文档、核对 Props、获取示例，
                  并把每一步决策实时展示在右侧。
                </p>
                <div className="prompt-grid">
                  {suggestions.map((suggestion, index) => (
                    <button className="prompt-card" key={suggestion} onClick={() => void submitMessage(suggestion)}>
                      <span className="prompt-index">0{index + 1}</span>
                      <span>{suggestion}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="messages">
                {messages.map((message, index) => (
                  <article className={`message ${message.role}`} key={message.id}>
                    <div className="message-label">{message.role === "user" ? "You" : "Component Scout"}</div>
                    <div className="message-bubble">
                      {message.content || (running && index === messages.length - 1 ? (
                        <span className="thinking-line" aria-label="Agent 正在思考">
                          <i /><i /><i /> Agent 正在执行
                        </span>
                      ) : "")}
                    </div>
                  </article>
                ))}
                <div ref={conversationEndRef} />
              </div>
            )}
          </div>

          <div className="composer-shell">
            <form className="composer" onSubmit={handleSubmit}>
              <textarea
                aria-label="向 Agent 提问"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="例如：推荐一个支持大数据虚拟滚动的 React 表格…"
                rows={2}
              />
              {running ? (
                <button className="send-button stop" type="button" onClick={stop}>停止</button>
              ) : (
                <button className="send-button" type="submit" disabled={!input.trim()}>运行 Agent</button>
              )}
            </form>
            <p className="composer-note">Enter 发送 · Shift + Enter 换行 · Demo 模式无需 API Key</p>
          </div>
        </section>

        <aside className="trace-panel">
          <div className="trace-header">
            <div>
              <div className="eyebrow">Live trace</div>
              <h2 className="trace-title">执行轨迹</h2>
            </div>
            <span className="trace-count">{trace.length}</span>
          </div>
          <div className="trace-list">
            {trace.length === 0 ? (
              <div className="trace-empty">
                <div>
                  <div className="trace-orbit" />
                  <h3>等待任务</h3>
                  <p>模型步骤、工具参数、返回结果与耗时会按发生顺序出现在这里。</p>
                </div>
              </div>
            ) : (
              <>
                {trace.map((event, index) => (
                  <TraceCard event={event} index={index} key={`${event.type}-${index}`} />
                ))}
                <div ref={traceEndRef} />
              </>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
