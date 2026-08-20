import assert from "node:assert/strict";
import test from "node:test";

import { executeTool } from "./tools.js";

test("搜索 React 组件时 DataTable 排名第一", async () => {
  const output = await executeTool(
    "search_component_docs",
    JSON.stringify({
      query: "分页、批量选择和虚拟滚动",
      framework: "react",
    }),
  );
  const parsed = JSON.parse(output);

  assert.equal(parsed.ok, true);
  assert.equal(parsed.data.components[0].name, "DataTable");
  assert.equal(parsed.data.components[0].score, 3);
});

test("工具拒绝 Schema 之外的参数", async () => {
  await assert.rejects(
    executeTool(
      "get_component_props",
      JSON.stringify({ componentName: "DataTable", mutate: true }),
    ),
  );
});

test("查询 DataTable 时返回组件示例", async () => {
  const output = await executeTool(
    "get_component_example",
    JSON.stringify({ componentName: "DataTable" }),
  );
  const parsed = JSON.parse(output);

  assert.equal(parsed.ok, true);
  assert.equal(parsed.data.componentName, "DataTable");
  assert.match(parsed.data.example, /<DataTable/);
  assert.match(parsed.data.example, /virtual/);
});

test("示例工具拒绝 Schema 之外的参数", async () => {
  await assert.rejects(
    executeTool(
      "get_component_example",
      JSON.stringify({ componentName: "DataTable", mutate: true }),
    ),
  );
});

test("未知工具不会被执行", async () => {
  await assert.rejects(executeTool("delete_everything", "{}"), /未知工具/);
});
