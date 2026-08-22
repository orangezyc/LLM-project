# HelloAgent 第七章实践

独立学习项目，严格使用第七章指定的 `hello-agents==0.1.1`，Python 版本为 3.12。

## 初始化

```bash
cd '/Users/zyk/Documents/ChatGPT/AI项目/LLM-project/helloagent'
source .venv/bin/activate
python --version
python -m pip install -r requirements.txt
```

## 验证安装

```bash
python main.py
python -m unittest discover -s tests -v
```

最小验证不调用大模型，因此不需要 API Key。进入 LLM 和 Agent 实践时，再复制环境变量模板：

```bash
cp .env.example .env
```

只在本地 `.env` 中填写真实 Key，不要提交到 Git。

## 第七章主线

1. 框架整体架构与核心模块
2. `Message` 与 `Config`
3. `HelloAgentsLLM`
4. `Agent` 抽象基类
5. `SimpleAgent` 与 `ReActAgent`
6. 工具基类与 `ToolRegistry`
7. 自定义工具和完整测试
