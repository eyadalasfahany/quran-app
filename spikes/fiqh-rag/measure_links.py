"""Measures the link curves of plan §5 on the whole library. No API, no model, no thresholds chosen here.

- Quran (Tanzil simple text), n = 3..8: matches per 1,000 passages, the share of matched runs that sit in two or more
  places (ambiguous, no link), split runs (one unique run crossing ayat).
- Hadith (the app's nineteen collections, one document per hadith), n = 6..14, runs aligned inside one hadith: the same
  counts. A hadith place is (collection, stored number), so a hadith copied into two collections is two places.
- Document frequency: for every linked run, the hadith holding its first n-gram (bands), and the library passages
  holding it (bands). The hadith n-gram distribution is measured before the cap.
- Writes links/measure_report.json (counts and keys only) and links/round1_candidates.jsonl (seeded sample per stratum,
  real text: a data file, git-ignored).

MEASURE_MAX_SPREAD is a ceiling for the measurement, not a threshold. Without it the hadith side is not feasible: at
n = 6 on 1,000 passages the uncapped index gives 4.35 M runs (28 s) against 187 k with the ceiling (1.6 s). The codebase
cap (core/link_thresholds.py MAX_HADITH_SPREAD) is reported beside it and is not changed here.

With --sample N --seed S the library is a seeded uniform random sample of N passages (Algorithm R, one pass); every count
and per-1,000 rate is then a sample estimate, and the report records the sample size, seed and total passages.

Usage: .venv/bin/python measure_links.py [--sample N --seed S | --limit N] [--out-dir DIR] [--only all|quran|hadith]
"""

import argparse
import json
from collections import Counter
from fractions import Fraction
from itertools import chain
from pathlib import Path

from core.candidate_rows import CandidateRows
from core.candidate_sampler import CandidateSampler
from core.corpus_text import CorpusText
from core.document_frequency import DocumentFrequency
from core.duplicate_texts import DuplicateTexts
from core.hadith_corpus import HadithCorpus
from core.hadith_matcher import HadithMatcher
from core.library_passages import LibraryPassages
from core.link_thresholds import MAX_HADITH_SPREAD
from core.linked_run import LinkedRun
from core.match_counter import MatchCounter
from core.match_result import MatchResult
from core.measure_bands import SHARE_BAND, SPREAD_BAND
from core.phase_clock import PhaseClock
from core.quran_corpus import QuranCorpus
from core.quran_matcher import QuranMatcher
from core.spread_lookup import SpreadLookup
from core.spread_profile import SpreadProfile
from core.word_spans import word_spans
from core.word_vocabulary import WordVocabulary

ROOT = Path(__file__).resolve().parent
LIBRARY = ROOT / "data/library/passages.jsonl"
QURAN_NS = tuple(range(3, 9))
HADITH_NS = tuple(range(6, 15))
MEASURE_MAX_SPREAD = 1000
SEED = 20261208
PER_STRATUM = 40
MEMORY_LIMIT_MB = 8 * 1024
CHECK_EVERY = 20000


def build_corpora(clock: PhaseClock) -> dict:
    with clock.phase("corpora: vocabulary, duplicates, Quran keys"):
        vocab = WordVocabulary()
        quran = list(QuranCorpus())
        hadith = list(HadithCorpus())
        duplicates = DuplicateTexts()
        for e in chain(quran, hadith):
            ids = tuple(vocab.id_of(w.word, add=True) for w in word_spans(e.text))
            if e.collection != "quran" and ids:
                duplicates.add(ids)
        quran_matcher = QuranMatcher(vocab, quran, min_words=min(QURAN_NS))
        quran_keys = {n: quran_matcher.keys_of_length(n) for n in HADITH_NS}
        text = CorpusText(chain(quran, hadith))
        print(
            f"corpora: {len(quran)} ayat, {len(hadith)} hadith in {len({e.collection for e in hadith})} collections, "
            f"{len(vocab)} search words, {text.duplicate_keys} repeated (collection, number) keys",
            flush=True,
        )
    return {
        "vocab": vocab,
        "quran": quran,
        "hadith": hadith,
        "duplicates": duplicates,
        "quran_keys": quran_keys,
        "text": text,
    }


def scan(kind: str, n: int, matcher, library: LibraryPassages, clock: PhaseClock, lookup=None, profile=None):
    counter = MatchCounter()
    keys = matcher.index.keys()
    df = DocumentFrequency(n, keys)
    linked: list[LinkedRun] = []
    for i in range(len(library)):
        ids = library.words(i)
        for c in counter.add(matcher.candidates(ids)):
            key = hash(tuple(ids[c.start : c.start + n]))
            spread = lookup.documents(ids[c.start : c.start + n], key) if lookup else None
            linked.append(LinkedRun(c.kind, n, i, c.start, c.end, c.pieces, key, spread))
        df.add_passage(ids)
        if i % CHECK_EVERY == 0:
            clock.check()
    for run in linked:
        run.library_df = df.count(run.start_key)
    return MatchResult(kind, n, counter.summary(), linked, len(keys), profile)


def measure_quran(corpora: dict, library: LibraryPassages, clock: PhaseClock, n: int) -> MatchResult:
    with clock.phase(f"quran n={n}"):
        matcher = QuranMatcher(corpora["vocab"], corpora["quran"], min_words=n)
        return scan("quran", n, matcher, library, clock)


def measure_hadith(corpora: dict, library: LibraryPassages, clock: PhaseClock, n: int) -> MatchResult:
    with clock.phase(f"hadith n={n}"):
        matcher = HadithMatcher(
            corpora["vocab"],
            corpora["hadith"],
            skip_keys=corpora["quran_keys"][n],
            min_words=n,
            max_spread=None,  # uncapped first: the distribution of every hadith n-gram
        )
        profile = SpreadProfile(matcher.index, MEASURE_MAX_SPREAD).summary()
        matcher.index.cap_spread(MEASURE_MAX_SPREAD)
        return scan("hadith", n, matcher, library, clock, lookup=SpreadLookup(matcher.index), profile=profile)


def strata(quran: dict, hadith: dict, every: list[LinkedRun], total: int) -> list[tuple[str, list[LinkedRun]]]:
    out: list[tuple[str, list[LinkedRun]]] = []
    for n in QURAN_NS:
        if n in quran:
            out.append((f"quran_n{n}", quran[n]))
    for n in HADITH_NS:
        if n in hadith:
            out.append((f"hadith_n{n}", hadith[n]))
    all_hadith = [r for runs in hadith.values() for r in runs]
    for label in SPREAD_BAND.labels:
        out.append((f"spread_{label}", [r for r in all_hadith if SPREAD_BAND.label_of(r.spread) == label]))
    for label in SHARE_BAND.labels:
        out.append(
            (f"share_{label}", [r for r in every if SHARE_BAND.label_of(Fraction(r.library_df, total)) == label])
        )
    out.append(("split_runs", [r for runs in quran.values() for r in runs if len(r.pieces) > 1]))
    return out


def write_candidates(path: Path, picks, corpora: dict, library: LibraryPassages, clock: PhaseClock) -> None:
    rows = CandidateRows(corpora["text"], len(library))
    wanted = sorted({run.passage for _, run in picks})
    texts: dict[int, str] = {}
    with clock.phase("candidate texts"), LIBRARY.open("rb") as f:
        for i in wanted:
            texts[i] = library.text(f, i)
    with path.open("w", encoding="utf-8") as out:
        for stratum, run in picks:
            i = run.passage
            row = rows.row(stratum, run, library.passage_ids[i], library.books[i], texts[i])
            out.write(json.dumps(row, ensure_ascii=False) + "\n")


def main() -> None:
    p = argparse.ArgumentParser()
    group = p.add_mutually_exclusive_group()
    group.add_argument("--limit", type=int, default=None, help="first N library passages only (a smoke test)")
    group.add_argument("--sample", type=int, default=None, help="a seeded uniform random sample of N passages")
    p.add_argument("--seed", type=int, default=SEED, help="seed of the passage sample (with --sample)")
    p.add_argument("--out-dir", type=Path, default=ROOT / "links")
    p.add_argument("--only", choices=["all", "quran", "hadith"], default="all")
    opts = p.parse_args()
    opts.out_dir.mkdir(parents=True, exist_ok=True)
    clock = PhaseClock(MEMORY_LIMIT_MB)

    corpora = build_corpora(clock)
    with clock.phase("library: tokenise"):
        library = LibraryPassages.load(LIBRARY, corpora["vocab"], limit=opts.limit, sample=opts.sample, seed=opts.seed)
    print(
        f"library: {len(library)} of {library.total_passages} passages"
        + (f" (sample, seed {library.seed})" if library.sample_size else "")
        + f", {len(library.ids)} words",
        flush=True,
    )

    quran_results: dict[int, MatchResult] = {}
    hadith_results: dict[int, MatchResult] = {}
    if opts.only in ("all", "quran"):
        for n in QURAN_NS:
            quran_results[n] = measure_quran(corpora, library, clock, n)
    if opts.only in ("all", "hadith"):
        for n in HADITH_NS:
            hadith_results[n] = measure_hadith(corpora, library, clock, n)

    quran = {n: r.linked for n, r in quran_results.items()}
    hadith = {n: r.linked for n, r in hadith_results.items()}
    every = [r for runs in chain(quran.values(), hadith.values()) for r in runs]
    spread_counts = Counter(SPREAD_BAND.label_of(r.spread) for runs in hadith.values() for r in runs)
    share_counts = Counter(SHARE_BAND.label_of(Fraction(r.library_df, len(library))) for r in every)

    all_strata = strata(quran, hadith, every, len(library))
    with clock.phase("sample"):
        picks = CandidateSampler(SEED, PER_STRATUM).sample(all_strata)
    write_candidates(opts.out_dir / "round1_candidates.jsonl", picks, corpora, library, clock)

    report = {
        "library": {
            "passages": len(library),
            "total_passages": library.total_passages,
            "words": len(library.ids),
            "sample": {"size": library.sample_size, "seed": library.seed, "rates_are": "sample estimates"}
            if library.sample_size
            else None,
        },
        "quran": {"ayat": len(corpora["quran"]), "n": {n: r.summary for n, r in quran_results.items()}},
        "hadith": {
            "entries": len(corpora["hadith"]),
            "collections": len({e.collection for e in corpora["hadith"]}),
            "duplicate_texts": corpora["duplicates"].summary(),
            "n": {
                n: {**r.summary, "index_ngrams": r.index_ngrams, "spread_profile": r.profile}
                for n, r in hadith_results.items()
            },
            "linked_by_spread_band": {label: spread_counts[label] for label in SPREAD_BAND.labels},
        },
        "linked_by_share_band": {label: share_counts[label] for label in SHARE_BAND.labels},
        "strata": {
            name: {"population": len(pop), "sampled": sum(1 for s, _ in picks if s == name)} for name, pop in all_strata
        },
        "parameters": {
            "quran_n": list(QURAN_NS),
            "hadith_n": list(HADITH_NS),
            "measure_max_spread": MEASURE_MAX_SPREAD,
            "codebase_max_hadith_spread": MAX_HADITH_SPREAD,
            "sample_size": library.sample_size,
            "sample_seed": library.seed,
            "per_stratum": PER_STRATUM,
            "context_words": 8,
        },
        "phases": clock.phases,
        "peak_rss_mb": round(clock.peak_mb()),
        "api_calls": 0,
    }
    (opts.out_dir / "measure_report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print_table(report, quran_results, hadith_results, len(library))


def print_table(report: dict, quran_results: dict, hadith_results: dict, total: int) -> None:
    cols = "{:<8}{:>4}{:>11}{:>11}{:>11}{:>10}{:>12}{:>9}{:>12}"
    print(cols.format("kind", "n", "runs", "linked", "ambig %", "amb share", "links/1000", "split", "linked/1000"))
    for kind, results in (("quran", quran_results), ("hadith", hadith_results)):
        for n, r in results.items():
            s = r.summary
            print(
                cols.format(
                    kind,
                    n,
                    s["runs"],
                    s["linked_runs"],
                    f"{s['ambiguous_share']:.1%}",
                    s["ambiguous_runs"],
                    s["links_per_1000_passages"],
                    s["split_runs"],
                    s["linked_runs_per_1000_passages"],
                )
            )
    print("\nlinked hadith runs by spread band (documents holding the first n-gram):")
    print("  " + "  ".join(f"{k}: {v}" for k, v in report["hadith"]["linked_by_spread_band"].items()))
    print(f"linked runs by library share band (passages holding the first n-gram, of {total}):")
    print("  " + "  ".join(f"{k}: {v}" for k, v in report["linked_by_share_band"].items()))
    if report["library"]["sample"]:
        sample = report["library"]["sample"]
        print(
            f"\nSAMPLE: {sample['size']} of {report['library']['total_passages']} passages, seed {sample['seed']}: "
            "every count and per-1,000 rate is a sample estimate"
        )
    print("\ncandidate strata (population, sampled):")
    print("  " + "  ".join(f"{k}: {v['population']}/{v['sampled']}" for k, v in report["strata"].items()))
    print(f"\npeak RSS {report['peak_rss_mb']} MB; API calls 0")


if __name__ == "__main__":
    main()
