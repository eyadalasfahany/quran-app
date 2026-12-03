"""The search branches: every madhhab is always searched, plus fatwas. Each maps to the labels that pick its passages."""

BRANCHES = {
    "hanafi": {"madhhab": "hanafi"},
    "maliki": {"madhhab": "maliki"},
    "shafii": {"madhhab": "shafii"},
    "hanbali": {"madhhab": "hanbali"},
    "fatwas": {"source_type": "fatwa"},
}
