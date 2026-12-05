"""Model sentence breaks inside long unpunctuated stretches (core/sentences.py), computed once at build time.

The model is CAMeL-BERT NoPnx-NP from AraSEG (MIT, MBZUAI, https://github.com/mbzuai-nlp/araseg), chosen by a blind test
on 5 Dec 2026. Its inference is ported from AraSEG (camelbert/model.py, commit 9f37441e). Offsets are stored in their
own cache (.cache/breaks.sqlite), keyed by model, revision and the exact text: they hold no source text.
"""

import json
import re

import numpy as np
import regex

from core.config import ROOT
from core.store import Store

MODEL = "MBZUAI/sentseg-camelbert-NoPnx-NP"
REVISION = "3abc439817b30c436a0d2b098992c0389df23763"  # pinned Hugging Face commit
MAX_LENGTH = 512
STRIDE = 64
BATCH = 16
SAVE_EVERY = 200  # stretches per model call; each call's breaks are stored before the next
BREAKS_FILE = ROOT / ".cache" / "breaks.sqlite"
IGNORE = -100
_TOKEN = re.compile(r"\S+")
_PNX = regex.compile(r"[\p{P}\p{S}]+")  # AraSEG's remove_pnx (utils/data.py)


def model_words(text: str) -> list[tuple[str, int]]:
    """(word, end offset of its token) for every word the model sees. Punctuation-only tokens give no word."""
    words = []
    for m in _TOKEN.finditer(text):
        for piece in _PNX.sub("", m[0]).split():
            words.append((piece, m.end()))
    return words


def _breaks_from_labels(text: str, labels: list[int]) -> list[int]:
    """Offsets in `text` where a model word labelled 1 ends a sentence. The last model word never gives a break."""
    words = model_words(text)
    if len(labels) != len(words):
        raise ValueError(f"{len(labels)} labels for {len(words)} model words")
    return sorted({end for (_, end), label in zip(words[:-1], labels) if label == 1})


# --- ported from AraSEG camelbert/model.py (MIT, MBZUAI), commit 9f37441e ---


def tokenize_words(tokenizer, words: list[str]) -> tuple[list[int], list[int | None]]:
    enc = tokenizer(words, is_split_into_words=True, add_special_tokens=False)
    return enc["input_ids"], enc.word_ids()


def last_subtokens(word_ids: list[int | None]) -> dict[int, int]:
    """Word index -> index of its last subtoken."""
    return {w: t for t, w in enumerate(word_ids) if w is not None}


def token_to_word_logits(logits: np.ndarray, word_ids: list[int | None], n_words: int) -> np.ndarray:
    out = np.zeros((n_words, logits.shape[-1]), dtype=np.float32)
    for w, t in last_subtokens(word_ids).items():
        out[w] = logits[t]
    return out


def strided_logits(
    model, tokenizer, docs_ids: list[list[int]], max_length: int, stride: int, batch_size: int, device
) -> list[np.ndarray]:
    """Token logits for each sequence; windows overlap by ``stride`` tokens and are averaged.

    Not in AraSEG: windows are sorted by length and each batch is padded to its own longest window instead of
    ``max_length`` (dynamic padding, as Hugging Face's DataCollatorWithPadding does). Padding is masked, so the logits
    are the same; checked on 120 stretches, identical breaks (2,588), about 26% faster on CPU (5 Dec 2026)."""
    import torch

    inner = max_length - 2
    if not 0 <= stride < inner:
        raise ValueError(f"stride must be in [0, {inner})")
    cls, sep, pad = tokenizer.cls_token_id, tokenizer.sep_token_id, tokenizer.pad_token_id
    n_labels = model.config.num_labels
    sums = [np.zeros((len(ids), n_labels), np.float32) for ids in docs_ids]
    counts = [np.zeros(len(ids), np.float32) for ids in docs_ids]
    windows = []
    for d, ids in enumerate(docs_ids):
        start = 0
        while start < len(ids):
            end = min(start + inner, len(ids))
            windows.append((d, start, end))
            if end == len(ids):
                break
            start += inner - stride
    windows.sort(key=lambda w: w[2] - w[1])
    model.eval()
    for b in range(0, len(windows), batch_size):
        batch = windows[b : b + batch_size]
        ids = [[cls] + docs_ids[d][s:e] + [sep] for d, s, e in batch]
        longest = max(len(x) for x in ids)
        mask = [[1] * len(x) + [0] * (longest - len(x)) for x in ids]
        ids = [x + [pad] * (longest - len(x)) for x in ids]
        with torch.no_grad():
            logits = (
                model(input_ids=torch.tensor(ids, device=device), attention_mask=torch.tensor(mask, device=device))
                .logits.float()
                .cpu()
                .numpy()
            )
        for (d, s, e), lg in zip(batch, logits):
            sums[d][s:e] += lg[1 : 1 + e - s]
            counts[d][s:e] += 1
    return [s / np.maximum(c, 1)[:, None] for s, c in zip(sums, counts)]


# --- end of the port ---


class Segmenter:
    def __init__(self, store_path=BREAKS_FILE):
        self.store = Store(store_path)
        self.tokenizer = None
        self.model = None
        self.device = None

    def breaks(self, stretches: list[str]) -> list[list[int]]:
        """For each stretch: the offsets inside it where the model ends a sentence. Only misses reach the model,
        SAVE_EVERY at a time."""
        keys = [Store.key(MODEL, REVISION, text) for text in stretches]
        values: dict[str, list[int]] = {}
        missing: dict[str, str] = {}
        for key, text in zip(keys, stretches):
            if key in values or key in missing:
                continue
            cached = self.store.get(key)
            if cached is None:
                missing[key] = text
            else:
                values[key] = json.loads(cached)
        todo = list(missing.items())
        for i in range(0, len(todo), SAVE_EVERY):  # saved as it goes: an interrupted build loses at most one chunk
            chunk = todo[i : i + SAVE_EVERY]
            for (key, _), offsets in zip(chunk, self._predict([text for _, text in chunk])):
                self.store.put(key, json.dumps(offsets))
                values[key] = offsets
            print(
                f"  segmenter: {min(i + SAVE_EVERY, len(todo))}/{len(todo)} stretches run through the model", flush=True
            )
        return [list(values[key]) for key in keys]

    def _load(self) -> None:
        if self.model is not None:
            return
        import torch
        from transformers import AutoModelForTokenClassification, AutoTokenizer

        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.tokenizer = AutoTokenizer.from_pretrained(MODEL, revision=REVISION)
        self.model = AutoModelForTokenClassification.from_pretrained(MODEL, revision=REVISION).to(self.device).eval()

    def _predict(self, texts: list[str]) -> list[list[int]]:
        """Model breaks (offsets) for each text, one batch."""
        self._load()
        words = [model_words(text) for text in texts]
        encoded = [tokenize_words(self.tokenizer, [w for w, _ in ws]) if ws else ([], []) for ws in words]
        logits = strided_logits(
            self.model, self.tokenizer, [ids for ids, _ in encoded], MAX_LENGTH, STRIDE, BATCH, self.device
        )
        out = []
        for text, ws, (_, word_ids), lg in zip(texts, words, encoded, logits):
            wl = token_to_word_logits(lg, word_ids, len(ws))
            labels = (wl.argmax(-1) == 1).astype(int).tolist()
            out.append(_breaks_from_labels(text, labels))
        return out
