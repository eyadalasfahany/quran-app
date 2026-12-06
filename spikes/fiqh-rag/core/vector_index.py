"""Passage embeddings in a folder of plain files, searched exactly, with each passage's citation labels.

Files: `vectors.f32` (raw float32, row-major, each vector L2-normalised, appended by `add`), `labels.jsonl` (one JSON
object per vector, in file order, only the LABELS keys, appended by `add`), `rows.json` (the row numbers in file order,
written at close) and `meta.json` (written at close; a folder without it is not a built index).

The search is the same exact cosine search Qdrant's local mode runs: vectors are normalised, so the score is the dot
product, and every row is scored. It replaces Qdrant's local mode because that mode loads a collection by reading
every row into Python lists and then copies them into a float64 array: for the library (131,735 vectors x 2,048) that
is over 13 GB, and the kernel killed the process. Here the vectors stay on disk as a memory-mapped float32 file (about
1.1 GB) and are scored in chunks, so resident memory stays small. Production still plans a Qdrant server (build log).
"""

import json
from pathlib import Path

import numpy as np

from core.serial import NUMERIC
from core.top_rows import top_rows

LABELS = ("madhhab", "source_type", "source", "book", "chapter")  # filterable fields
VECTORS_FILE = "vectors.f32"
LABELS_FILE = "labels.jsonl"
ROWS_FILE = "rows.json"
META_FILE = "meta.json"
FORMAT = 1
CHUNK = 8192  # rows scored at a time


class VectorIndex:
    def __init__(self, path: Path):
        self.path = Path(path)
        self._vec_out = None  # open while writing
        self._label_out = None
        self._dims = 0
        self._row_numbers: list[int] = []
        self._vectors = None  # opened for search on first use, released by close()
        self._labels: dict[str, np.ndarray] | None = None
        self._rows: np.ndarray | None = None

    def build(self, rows: list[tuple[int, list[float], dict]]) -> None:
        """rows: (row number, vector, labels). Replaces whatever the folder holds."""
        self.create(len(rows[0][1]))
        self.add(rows)
        self.close()

    def create(self, size: int) -> None:
        """Empties the folder's index files and starts a new index of vectors of this size."""
        self._release()
        self._finish_writing()
        self.path.mkdir(parents=True, exist_ok=True)
        for name in (VECTORS_FILE, LABELS_FILE, ROWS_FILE, META_FILE):
            (self.path / name).unlink(missing_ok=True)
        # kept open on purpose: `add` may be called many times, and `close` finishes the files
        self._vec_out = open(self.path / VECTORS_FILE, "wb")  # noqa: SIM115
        self._label_out = open(self.path / LABELS_FILE, "w", encoding="utf-8")  # noqa: SIM115
        self._dims = size
        self._row_numbers = []

    def add(self, rows: list[tuple[int, list[float], dict]]) -> None:
        """Appends rows (row number, vector, labels) to the index started by `create`."""
        if not rows:
            return
        if self._vec_out is None:
            raise RuntimeError("add() needs create() first")
        for row, vector, labels in rows:
            vec = np.asarray(vector, dtype=np.float32)
            if vec.shape != (self._dims,):
                raise ValueError(f"row {row} has {vec.shape[0]} dimensions, the index has {self._dims}")
            norm = np.linalg.norm(vec)
            if norm > 0:
                vec = vec / norm  # a zero vector is stored as zeros (score 0)
            self._vec_out.write(vec.astype(np.float32).tobytes())
            self._label_out.write(json.dumps({k: labels[k] for k in LABELS}, ensure_ascii=False) + "\n")
            self._row_numbers.append(int(row))

    def search(self, vector: list[float], k: int, **labels: str) -> list[tuple[int, float]]:
        """(row, score) for the top k, best first, optionally filtered by labels, e.g. madhhab="hanbali"."""
        allowed = self.mask(**labels) if labels else None
        scores = self.scores(vector)
        rows = self.row_numbers()
        return [(int(rows[pos]), float(scores[pos])) for pos in top_rows(scores, allowed, k)]

    def scores(self, vector: list[float]) -> np.ndarray:
        """The cosine score of every stored vector, in file order (position i is the i-th vector written)."""
        with NUMERIC:  # see core/serial.py
            self._open()
            q = self._unit(vector)
            count = self._rows.shape[0]
            out = np.zeros(count, dtype=np.float32)
            for start in range(0, count, CHUNK):
                stop = min(start + CHUNK, count)
                out[start:stop] = np.asarray(self._vectors[start:stop]) @ q
            return out

    def mask(self, **labels: str) -> np.ndarray:
        """Boolean per file position: whether the vector's labels match every given label (all True with none)."""
        unknown = sorted(set(labels) - set(LABELS))
        if unknown:
            raise ValueError(f"unknown label {unknown}; the labels are {LABELS}")
        with NUMERIC:  # see core/serial.py
            self._open()
            mask = np.ones(self._rows.shape[0], dtype=bool)
            for key, val in labels.items():
                mask &= self._labels[key] == val
            return mask

    def row_numbers(self) -> np.ndarray:
        """The passage row of each file position (a refused passage has no vector, so positions and rows differ)."""
        with NUMERIC:  # see core/serial.py
            self._open()
            return self._rows

    def _unit(self, vector: list[float]) -> np.ndarray:
        """The query as a unit vector, refused when it has the wrong size or is zero."""
        q = np.asarray(vector, dtype=np.float32)
        if q.shape != (self._dims,):
            raise ValueError(f"query has {q.shape[0]} dimensions, the index has {self._dims}")
        norm = np.linalg.norm(q)
        if norm == 0:
            raise ValueError("the query vector is zero")
        return q / norm

    def close(self) -> None:
        """Finishes writing (rows and meta files) and releases the memory map."""
        if self._vec_out is not None:
            self._finish_writing()
        self._release()

    def _finish_writing(self) -> None:
        if self._vec_out is None:
            return
        self._vec_out.close()
        self._label_out.close()
        self._vec_out = self._label_out = None
        (self.path / ROWS_FILE).write_text(json.dumps(self._row_numbers))
        meta = {"dims": self._dims, "count": len(self._row_numbers), "distance": "cosine", "format": FORMAT}
        (self.path / META_FILE).write_text(json.dumps(meta))

    def _release(self) -> None:
        self._vectors = self._labels = self._rows = None

    def _open(self) -> None:
        if self._vectors is not None:
            return
        meta_file = self.path / META_FILE
        if not meta_file.exists():
            raise FileNotFoundError(f"{self.path} holds no built vector index (no {META_FILE}); run build_index.py")
        meta = json.loads(meta_file.read_text())
        if meta["format"] != FORMAT or meta["distance"] != "cosine":
            raise ValueError(f"{self.path} has an unsupported vector index format: {meta}")
        dims, count = meta["dims"], meta["count"]
        self._dims = dims
        self._rows = np.asarray(json.loads((self.path / ROWS_FILE).read_text()), dtype=np.int64)
        columns: dict[str, list[str]] = {k: [] for k in LABELS}
        with open(self.path / LABELS_FILE, encoding="utf-8") as f:
            for line in f:
                obj = json.loads(line)
                for k in LABELS:
                    columns[k].append(obj[k])
        self._labels = {k: np.array(v, dtype=object) for k, v in columns.items()}  # no padding to the longest label
        if count:
            self._vectors = np.memmap(self.path / VECTORS_FILE, dtype=np.float32, mode="r", shape=(count, dims))
        else:
            self._vectors = np.zeros((0, dims), dtype=np.float32)  # an empty file cannot be mapped
