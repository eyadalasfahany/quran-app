"""One lock for the search steps that use shared indexes (vector search, keyword search, window scoring).

Branches run in parallel threads. Neither Qdrant's local mode nor bm25s promises thread safety, and on 3 Dec 2026 one
threaded run returned a different fifth passage for one branch (not reproduced in 800 further threaded searches;
float noise was measured at 5e-17 and ruled out). These steps take milliseconds, so running them one at a time costs
nothing and removes the doubt; the model calls stay parallel."""

import threading

NUMERIC = threading.Lock()
