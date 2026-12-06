"""Step 5e: the machine summary at the top of an answer (developer, 3 Dec 2026; research in the learning log).

Written only from the final shown quotes (after the quote check and the grader), neutral (it reports each
madhhab's view and never prefers one; a preference stated in a quote is attributed to its scholar), in the
approved order (agreement, disagreement, each madhhab's view, evidence). A madhhab's view comes only from its
own books; what a book reports of other scholars is not summarized (developer, 4 Dec 2026). Attribute first, then generate: each
sentence names its quotes and madhhabs before its text. Code checks the citations; a judge checks each sentence
against its cited quotes (partial support fails). Any failure drops the whole summary: only the quotes are shown."""

from langchain_core.language_models import BaseChatModel

from core.fiqh_state import asked
from core.numbered_quotes import as_text, numbered_quotes
from core.progress import progress
from core.summary import Summary
from core.summary_check import summary_problems
from core.support_verdict import SupportVerdict
from core.tool_caller import ToolCaller

WRITE = """السؤال: {question}

فيما يلي النصوص التي وجدناها في كتب المذاهب والفتاوى، مرقمة، ومع كل نص الكتب التي جاء منها.
اكتب ملخصًا قصيرًا محايدًا لما تقوله هذه النصوص فقط، بهذا الترتيب: ما اتفقت عليه المذاهب إن وُجد، ثم ما اختلفت فيه، ثم قول كل مذهب، ثم أبرز الأدلة.
لكل جملة: اذكر أولًا أرقام النصوص التي تستند إليها، ثم المذاهب التي تتكلم عنها، ثم نص الجملة.
لا تذكر شيئًا ليس في النصوص التي تستند إليها الجملة، ولا تضف شيئًا من عندك.
لا ترجّح قولًا على قول؛ وإن رجّح عالمٌ قولًا في النص فانسب الترجيح إليه.
قد يحكي كتاب مذهبٍ أقوال غير أهل مذهبه من العلماء أو المذاهب الأخرى: لا تذكر قول مذهب إلا من كتب ذلك المذهب، ولا تنسب إلى مذهب ما يحكيه كتابه عن غيرهم، ولا تلخّص ما يحكيه الكتاب عن غير أهل مذهبه.
خذ قول المذهب وأدلته مما يقرره الكتاب قولًا لأهل مذهبه أو لإمامه أو لأصحابه، كقوله: عندنا، مذهبنا، قال أصحابنا، ولنا، قال مالك، المذهب، الصحيح من المذهب. أما ما يذكره الكتاب من قول المخالف أو حجته ليردّ عليه، أو ما يعدّده من أسماء من وافق القول، فليس قولًا للمذهب ولا دليلًا له.
لا تنقل ضمائر الكتاب مثل «أصحابنا» و«عندنا»؛ اكتب اسم المذهب. ولا تُعِد في جملة ما قلته في جملة قبلها.
فكرة واحدة في كل جملة، بعبارة قريبة من ألفاظ النصوص. اذكر كل مذهب له نص هنا. لا تكتب أرقام النصوص داخل نص الجملة.

{quotes}"""

JUDGE = """فيما يلي نصوص مرقمة، ثم جمل ملخص، ومع كل جملة أرقام النصوص التي تستند إليها.
احكم على كل جملة بنصوصها المذكورة معها فقط، لا بغيرها من النصوص.
الجملة مدعومة فقط إذا كان كل ما فيها موجودًا في نصوصها المذكورة معها (بالمعنى لا باللفظ).
إن كان بعضها مدعومًا وبعضها لا فهي غير مدعومة. وإن نسبت قولًا أو ترجيحًا إلى مذهب أو عالم والنص لا يذكر ذلك فهي غير مدعومة.
وإن نسبت إلى مذهب قولًا أو دليلًا يحكيه النص عن غير أهل ذلك المذهب فهي غير مدعومة، ولو كان النص من كتب ذلك المذهب.
وإن جعلت حجة المخالف التي يذكرها الكتاب ليردّ عليها دليلًا للمذهب، أو جعلت قائمة من وافق القول دليلًا، فهي غير مدعومة.
اذكر أرقام الجمل غير المدعومة، وأعد قائمة فارغة إن كانت كلها مدعومة.

النصوص:
{quotes}

الجمل:
{sentences}"""


class Summarizer:
    def __init__(self, writer: BaseChatModel, judge: BaseChatModel):
        # One try each: a slow summary is dropped, never retried (the answer is shown without it).
        self.writer, self.judge = ToolCaller(writer, Summary, attempts=1), ToolCaller(judge, SupportVerdict, attempts=1)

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
        summary, error = self.writer.call(WRITE.format(question=asked(state), quotes=as_text(numbered)))
        if summary is None:
            return {"summary_error": error or "summarizer made no tool call"}
        if problems := summary_problems(summary, numbered):
            return {"summary_error": "; ".join(problems), "summary_draft": summary}
        progress("judge")
        bad, error = self.unsupported(summary, numbered)
        if bad is None:
            return {"summary_error": f"judge did not run: {error}", "summary_draft": summary}
        if bad:
            return {"summary_error": f"judge: sentences {bad} not fully supported", "summary_draft": summary}
        return {"summary": summary}

    def unsupported(self, summary: Summary, numbered: list) -> tuple[list[int] | None, str | None]:
        """The judge alone (also used by eval_judge.py): the numbers of the sentences its cited quotes do not fully
        support, or (None, error). Each cited quote is given once and each sentence names its quotes by number:
        repeating the quotes under every sentence made the prompt grow with sentences x quotes (4 Dec 2026)."""
        cited = {n for s in summary.sentences for n in s.cites}
        lines = [
            f"جملة {i} (تستند إلى {''.join(f'[{n}]' for n in s.cites)}): {s.text}"
            for i, s in enumerate(summary.sentences, 1)
        ]
        verdict, error = self.judge.call(JUDGE.format(quotes=as_text(numbered, cited), sentences="\n".join(lines)))
        if verdict is None:
            return None, error or "no tool call"
        return sorted({n for n in verdict.unsupported if 1 <= n <= len(summary.sentences)}), None
