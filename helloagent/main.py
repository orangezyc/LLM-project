import hello_agents
from hello_agents import Message, calculate


def main() -> None:
    message = Message("开始学习第七章", role="user")
    result = calculate("2 + 3 * 4")

    print(f"HelloAgents version: {hello_agents.__version__}")
    print(f"Message: {message}")
    print(f"Calculator result: {result}")
    print("HelloAgents 项目初始化成功。")


if __name__ == "__main__":
    main()
