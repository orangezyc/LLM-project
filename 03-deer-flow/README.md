# DeerFlow 工程化学习

仓库地址：https://github.com/bytedance/deer-flow

这一阶段不从头逐行阅读。先运行项目，再沿着一次用户请求追踪：

```text
前端事件 -> API/协议 -> Agent Runtime -> Tool/Skill -> 状态更新 -> 流式结果
```

## 工程化检查清单

- [ ] 前后端如何定义事件和数据契约
- [ ] Agent 如何注册并选择 Skills/Tools
- [ ] 子 Agent 如何创建和退出
- [ ] Memory 如何保存和检索
- [ ] 长上下文如何压缩
- [ ] Sandbox 如何隔离文件和命令
- [ ] 人工确认在哪里发生
- [ ] Trace 和错误如何记录
- [ ] 测试如何覆盖非确定性行为
- [ ] 本地开发和生产部署如何区分

等第二阶段 Mini Agent 可以稳定运行后，再克隆 DeerFlow 到本目录下的 `source/`。
