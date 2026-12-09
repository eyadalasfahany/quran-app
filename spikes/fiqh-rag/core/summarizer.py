"""Step 5e: the machine summary at the top of an answer (developer, 3 Dec 2026; research in the learning log).

Written only from the final shown quotes (after the quote check and the grader), neutral (it reports each
madhhab's view and never prefers one; a preference stated in a quote is attributed to its scholar), in the
approved order (agreement, disagreement, each madhhab's view, evidence). A madhhab's view comes only from its
own books; what a book reports of other scholars is not summarized (developer, 4 Dec 2026). Attribute first, then generate: each
sentence names its quotes and madhhabs before its text. Code checks the citations; a judge checks each sentence
against its cited quotes (partial support fails). Any failure drops the whole summary: only the quotes are shown."""

from langchain_core.language_models import BaseChatModel

from core.fiqh_state import asked
from core.numbered_quotes import as_text, befores_of, books_of, numbered_quotes
from core.progress import progress
from core.summary import Summary
from core.summary_check import summary_problems
from core.support_verdict import SupportVerdict
from core.tool_caller import ToolCaller

# Fast mode: the sentence before a quote is context, to know who speaks (core/quote_before.py, 9 Dec 2026)
WRITE_CONTEXT = (
    "قبل بعض النصوص جملة «قبله» من الكتاب نفسه، للسياق فقط: لا تلخّصها ولا تستند إليها، واعرف منها قائل النص. "
    "إن كان النص قولًا أو حجةً لغير أهل مذهب الكتاب يحكيها ليردّ عليها، فلا تنسبه إلى مذهب الكتاب."
)
JUDGE_CONTEXT = (
    "قبل بعض النصوص جملة «قبله» للسياق فقط. لا تكون الجملة مدعومة بما في «قبله» وحده. "
    "وإن بيّنت «قبله» أن النص قولُ غير أهل مذهب الكتاب أو حجتُهم، فالجملة التي تنسبه إلى مذهب الكتاب غير مدعومة.\n"
)

# A madhhab's view comes only from its own books (developer, 4 Dec 2026): one line, shared by both prompts
OWN_BOOKS = "قد يحكي كتاب مذهبٍ أقوال غير أهل مذهبه من العلماء أو المذاهب الأخرى: لا تذكر قول مذهب إلا من كتب ذلك المذهب، ولا تنسب إلى مذهب ما يحكيه كتابه عن غيرهم، ولا تلخّص ما يحكيه الكتاب عن غير أهل مذهبه."

WRITE = """السؤال: {question}

فيما يلي النصوص التي وجدناها في كتب المذاهب والفتاوى، مرقمة، ومع كل نص الكتب التي جاء منها.
اكتب ملخصًا قصيرًا محايدًا لما تقوله هذه النصوص فقط، بهذا الترتيب: ما اتفقت عليه المذاهب إن وُجد، ثم ما اختلفت فيه، ثم قول كل مذهب، ثم أبرز الأدلة.
لكل جملة: اذكر أولًا أرقام النصوص التي تستند إليها، ثم المذاهب التي تتكلم عنها، ثم نص الجملة.
لا تذكر شيئًا ليس في النصوص التي تستند إليها الجملة، ولا تضف شيئًا من عندك.
لا ترجّح قولًا على قول؛ وإن رجّح عالمٌ قولًا في النص فانسب الترجيح إليه.
{own_books}
خذ قول المذهب وأدلته مما يقرره الكتاب قولًا لأهل مذهبه أو لإمامه أو لأصحابه، كقوله: عندنا، مذهبنا، قال أصحابنا، ولنا، قال مالك، المذهب، الصحيح من المذهب. أما ما يذكره الكتاب من قول المخالف أو حجته ليردّ عليه، أو ما يعدّده من أسماء من وافق القول، فليس قولًا للمذهب ولا دليلًا له.
لا تنقل ضمائر الكتاب مثل «أصحابنا» و«عندنا»؛ اكتب اسم المذهب. ولا تُعِد في جملة ما قلته في جملة قبلها.
فكرة واحدة في كل جملة، بعبارة قريبة من ألفاظ النصوص. اذكر كل مذهب له نص هنا. لا تكتب أرقام النصوص داخل نص الجملة.

{quotes}"""

# Fast mode (ADR 0114, decision 6): the quotes are the nearest ones with evidence, not every madhhab's view, so the
# summary reports what each text says and names it, and never states a ruling of its own.
FAST_WRITE = """السؤال: {question}

فيما يلي أقرب النصوص التي وجدناها إلى السؤال في كتب المذاهب والفتاوى، مرقمة، ومع كل نص مذهبه وكتابه أو المفتي.
هذه النصوص ليست كل أقوال المذاهب: لا تقل إن المذاهب اتفقت أو اختلفت، ولا تنسب إلى مذهب ليس له نص هنا شيئًا.
{own_books}
اكتب ملخصًا قصيرًا لما تقوله هذه النصوص فقط. ابدأ كل جملة بذكر مصدرها، مثل: في كتاب كذا (مذهبه): ... أو: في فتوى فلان: ...
لكل جملة: اذكر أولًا أرقام النصوص التي تستند إليها، ثم نص الجملة.
لا تذكر شيئًا ليس في النصوص التي تستند إليها الجملة، ولا تضف شيئًا من عندك، ولا تصدر حكمًا من عندك.
لا ترجّح قولًا على قول؛ وإن رجّح عالمٌ قولًا في النص فانسب الترجيح إليه. وإن ذكر النص دليلًا فانسبه إلى من ذكره.
لا تنقل ضمائر الكتاب مثل «أصحابنا» و«عندنا»؛ اكتب اسم المذهب. ولا تُعِد في جملة ما قلته في جملة قبلها.
فكرة واحدة في كل جملة، بعبارة قريبة من ألفاظ النصوص. لا تكتب أرقام النصوص داخل نص الجملة.
{context_rule}

{quotes}"""

JUDGE = """فيما يلي نصوص مرقمة، ثم جمل ملخص، ومع كل جملة أرقام النصوص التي تستند إليها.
احكم على كل جملة بنصوصها المذكورة معها فقط، لا بغيرها من النصوص.
الجملة مدعومة فقط إذا كان كل ما فيها موجودًا في نصوصها المذكورة معها (بالمعنى لا باللفظ).
إن كان بعضها مدعومًا وبعضها لا فهي غير مدعومة. وإن نسبت قولًا أو ترجيحًا إلى مذهب أو عالم والنص لا يذكر ذلك فهي غير مدعومة.
وإن نسبت إلى مذهب قولًا أو دليلًا يحكيه النص عن غير أهل ذلك المذهب فهي غير مدعومة، ولو كان النص من كتب ذلك المذهب.
وإن جعلت حجة المخالف التي يذكرها الكتاب ليردّ عليها دليلًا للمذهب، أو جعلت قائمة من وافق القول دليلًا، فهي غير مدعومة.
{context_rule}اذكر أرقام الجمل غير المدعومة، وأعد قائمة فارغة إن كانت كلها مدعومة.

النصوص:
{quotes}

الجمل:
{sentences}"""


class Summarizer:
    fast = False  # the detailed prompt unless built for fast mode

    def __init__(self, writer: BaseChatModel, judge: BaseChatModel, fast: bool = False):
        # One try each: a slow summary is dropped, never retried (the answer is shown without it).
        self.writer, self.judge = ToolCaller(writer, Summary, attempts=1), ToolCaller(judge, SupportVerdict, attempts=1)
        self.fast = fast  # ADR 0114: fast mode's prompt, and each quote's book given to the writer and the judge

    def summarize(self, state: dict) -> dict:
        """The summary is optional: if writing or checking it fails in any way (even a lost connection), the answer
        is still shown, with its quotes and without a summary."""
        try:
            return self._summarize(state)
        except Exception as error:  # noqa: BLE001 (any failure only drops the summary)
            return {"summary_error": f"summary not written: {type(error).__name__}: {str(error)[:150]}"}

    def _summarize(self, state: dict) -> dict:
        numbered = numbered_quotes(state["branches"])
        if not numbered:
            return {}
        progress("summarize")
        books = books_of(numbered, state["branches"]) if self.fast else None
        before = befores_of(numbered, state["branches"]) if self.fast else None
        prompt = FAST_WRITE if self.fast else WRITE
        summary, error = self.writer.call(
            prompt.format(
                question=asked(state),
                quotes=as_text(numbered, books=books, before=before),
                own_books=OWN_BOOKS,
                context_rule=WRITE_CONTEXT,
            )
        )
        if summary is None:
            return {"summary_error": error or "summarizer made no tool call"}
        if problems := summary_problems(summary, numbered):
            return {"summary_error": "; ".join(problems), "summary_draft": summary}
        progress("judge")
        bad, error = self.unsupported(summary, numbered, books, before)
        if bad is None:
            return {"summary_error": f"judge did not run: {error}", "summary_draft": summary}
        if bad:
            return {"summary_error": f"judge: sentences {bad} not fully supported", "summary_draft": summary}
        return {"summary": summary}

    def unsupported(
        self,
        summary: Summary,
        numbered: list,
        books: dict[int, str] | None = None,
        before: dict[int, str] | None = None,  # fast mode: the sentence before each quote (core/quote_before.py)
    ) -> tuple[list[int] | None, str | None]:
        """The judge alone (also used by eval_judge.py): the numbers of the sentences its cited quotes do not fully
        support, or (None, error). Each cited quote is given once and each sentence names its quotes by number:
        repeating the quotes under every sentence made the prompt grow with sentences x quotes (4 Dec 2026)."""
        cited = {n for s in summary.sentences for n in s.cites}
        lines = [
            f"جملة {i} (تستند إلى {''.join(f'[{n}]' for n in s.cites)}): {s.text}"
            for i, s in enumerate(summary.sentences, 1)
        ]
        quotes = as_text(numbered, cited, books, before)
        rule = JUDGE_CONTEXT if before else ""
        verdict, error = self.judge.call(JUDGE.format(quotes=quotes, sentences="\n".join(lines), context_rule=rule))
        if verdict is None:
            return None, error or "no tool call"
        return sorted({n for n in verdict.unsupported if 1 <= n <= len(summary.sentences)}), None
