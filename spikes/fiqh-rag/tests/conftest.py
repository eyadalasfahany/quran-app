"""Tests never send traces to LangSmith: they run before core/config.py loads .env, and load_dotenv does not
override a variable that is already set. (Before this, the graph tests showed up there as one-letter questions.)"""

import os

os.environ["LANGSMITH_TRACING"] = "false"
os.environ["LANGCHAIN_TRACING_V2"] = "false"
