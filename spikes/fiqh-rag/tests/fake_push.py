"""Test double for AnswerPush: records each send synchronously. No thread, no network."""


class SpyPush:
    def __init__(self):
        self.sent: list = []

    def send(self, target, status: str) -> None:
        self.sent.append((target, status))
