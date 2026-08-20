export interface ComponentProp {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

export interface ComponentDocument {
  name: string;
  framework: "react" | "vue";
  description: string;
  documentUrl: string;
  features: string[];
  props: ComponentProp[];
  example: string;
}

export const componentDocuments: ComponentDocument[] = [
  {
    name: "DataTable",
    framework: "react",
    description: "适合大数据列表，支持分页、批量选择和虚拟滚动。",
    documentUrl: "/components/data-table",
    features: ["分页", "批量选择", "虚拟滚动", "排序", "筛选"],
    props: [
      {
        name: "pagination",
        type: "PaginationConfig",
        required: false,
        description: "分页配置。",
      },
      {
        name: "rowSelection",
        type: "RowSelectionConfig",
        required: false,
        description: "行选择和批量操作配置。",
      },
      {
        name: "virtual",
        type: "boolean",
        required: false,
        description: "是否启用虚拟滚动。",
      },
    ],
    example: "<DataTable pagination={{ pageSize: 20 }} rowSelection={{}} virtual />",
    // example: "<DataTable testValue />",
  },
  {
    name: "BasicTable",
    framework: "react",
    description: "适合小数据量的基础表格，支持分页和排序。",
    documentUrl: "/components/basic-table",
    features: ["分页", "排序"],
    props: [
      {
        name: "pagination",
        type: "boolean",
        required: false,
        description: "是否显示分页器。",
      },
    ],
    example: "<BasicTable pagination />",
  },
  {
    name: "VirtualTable",
    framework: "vue",
    description: "Vue 大数据表格，支持虚拟滚动。",
    documentUrl: "/components/virtual-table",
    features: ["虚拟滚动", "排序"],
    props: [
      {
        name: "virtual",
        type: "boolean",
        required: false,
        description: "是否启用虚拟滚动。",
      },
    ],
    example: '<VirtualTable :virtual="true" />',
  },
];
