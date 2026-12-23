"""Test double for AnswerPush: records each send synchronously. No thread, no network."""


class SpyPush:
    def __init__(self):
        self.sent: list = []
        self.answers: list = []

    def send(self, target, status: str, answer: dict | None = None) -> None:
        self.sent.append((target, status))
        self.answers.append(answer)
