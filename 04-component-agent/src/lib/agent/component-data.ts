export interface ComponentDocument {
  name: string;
  framework: "react" | "vue";
  description: string;
  documentUrl: string;
  features: string[];
  props: Array<{ name: string; type: string; description: string }>;
  example: string;
}

export const componentDocuments: ComponentDocument[] = [
  {
    name: "DataTable",
    framework: "react",
    description: "适合大数据列表，支持分页、批量选择、排序、筛选和虚拟滚动。",
    documentUrl: "/components/data-table",
    features: ["分页", "批量选择", "虚拟滚动", "排序", "筛选"],
    props: [
      { name: "pagination", type: "PaginationConfig", description: "分页配置" },
      { name: "rowSelection", type: "RowSelectionConfig", description: "行选择和批量操作" },
      { name: "virtual", type: "boolean", description: "是否启用虚拟滚动" },
    ],
    example: "<DataTable pagination={{ pageSize: 20 }} rowSelection={{}} virtual />",
  },
  {
    name: "BasicTable",
    framework: "react",
    description: "轻量基础表格，适合数据量较小、交互简单的业务页面。",
    documentUrl: "/components/basic-table",
    features: ["分页", "排序"],
    props: [
      { name: "pagination", type: "boolean", description: "是否显示分页器" },
      { name: "sortable", type: "boolean", description: "是否允许排序" },
    ],
    example: "<BasicTable pagination sortable />",
  },
  {
    name: "VirtualTable",
    framework: "vue",
    description: "面向 Vue 大数据场景的高性能表格，支持虚拟滚动。",
    documentUrl: "/components/virtual-table",
    features: ["虚拟滚动", "排序"],
    props: [
      { name: "virtual", type: "boolean", description: "是否启用虚拟滚动" },
      { name: "rowHeight", type: "number", description: "固定行高" },
    ],
    example: '<VirtualTable :virtual="true" :row-height="44" />',
  },
];
