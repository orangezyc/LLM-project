import { describe, expect, it } from "vitest";
import { runComponentAgentGraph } from "./component-agent-graph";

const noDelay = async () => undefined;

describe("Component Agent LangGraph", () => {
  it("需求搜索路径：搜索后查询 Props 和示例", async () => {
    const result = await runComponentAgentGraph(
      "帮我找一个支持分页、批量选择和虚拟滚动的 React 表格组件",
      { sleep: noDelay },
    );

    expect(result.path).toEqual(["classify", "search", "get_props", "get_example", "generate_answer"]);
    expect(result.componentName).toBe("DataTable");
    expect(result.toolCount).toBe(3);
    expect(result.answer).toContain("推荐 DataTable");
  });

  it("指定组件路径：跳过搜索直接查询 Props", async () => {
    const result = await runComponentAgentGraph("DataTable 有哪些属性？", { sleep: noDelay });

    expect(result.path).toEqual(["classify", "get_props", "generate_answer"]);
    expect(result.toolCount).toBe(1);
    expect(result.props).toContain("virtual");
    expect(result.answer).toContain("pagination");
  });

  it("未知组件路径：工具失败后进入 fallback", async () => {
    const result = await runComponentAgentGraph("UnknownTable 有哪些属性？", { sleep: noDelay });

    expect(result.path).toEqual(["classify", "get_props", "fallback"]);
    expect(result.toolCount).toBe(1);
    expect(result.error).toBe("未找到组件：UnknownTable");
    expect(result.answer).toContain("请检查组件名称");
  });
});
