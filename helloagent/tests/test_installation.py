import unittest

import hello_agents
from hello_agents import Message, calculate


class InstallationTest(unittest.TestCase):
    def test_pinned_framework_version(self) -> None:
        self.assertEqual(hello_agents.__version__, "0.1.1")

    def test_message_serialization(self) -> None:
        message = Message("hello", role="user")
        self.assertEqual(message.to_dict(), {"role": "user", "content": "hello"})

    def test_read_only_calculator_tool(self) -> None:
        self.assertEqual(calculate("2 + 3 * 4"), "14")


if __name__ == "__main__":
    unittest.main()
