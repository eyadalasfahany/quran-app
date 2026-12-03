"""Step 5e: the machine summary at the top of an answer (developer, 3 Dec 2026; research in the learning log).

Written only from the final shown quotes (after the quote check and the grader), neutral (it reports each
madhhab's view and never prefers one; a preference stated in a quote is attributed to its scholar), in the
approved order (agreement, disagreement, each madhhab's view, evidence). Attribute first, then generate: each
sentence names its quotes and madhhabs before its text. Code checks the citations; a judge checks each sentence
against its cited quotes (partial support fails). Any failure drops the whole summary: only the quotes are shown."""

from langchain_core.language_models import BaseChatModel

from core.numbered_quotes import as_text, numbered_quotes
from core.progress import progress
from core.summary import Summary
from core.summary_check import summary_problems
from core.support_verdict import SupportVerdict
from core.tool_caller import ToolCaller

WRITE = """السؤال: {question}

فيما يلي النصوص التي وجدناها في كتب المذاهب والفتاوى، مرقمة، ومع كل نص مذهبه.
اكتب ملخصًا قصيرًا محايدًا لما تقوله هذه النصوص فقط، بهذا الترتيب: ما اتفقت عليه المذاهب إن وُجد، ثم ما اختلفت فيه، ثم قول كل مذهب، ثم أبرز الأدلة.
لكل جملة: اذكر أولًا أرقام النصوص التي تستند إليها، ثم المذاهب التي تتكلم عنها، ثم نص الجملة.
لا تذكر شيئًا ليس في النصوص التي تستند إليها الجملة، ولا تضف شيئًا من عندك.
لا ترجّح قولًا على قول؛ وإن رجّح عالمٌ قولًا في النص فانسب الترجيح إليه.
فكرة واحدة في كل جملة، بعبارة قريبة من ألفاظ النصوص. اذكر كل مذهب له نص هنا. لا تكتب أرقام النصوص داخل نص الجملة.

{quotes}"""

JUDGE = """فيما يلي جمل ملخص، ومع كل جملة النصوص التي تستند إليها.
الجملة مدعومة فقط إذا كان كل ما فيها موجودًا في نصوصها المذكورة معها (بالمعنى لا باللفظ).
إن كان بعضها مدعومًا وبعضها لا فهي غير مدعومة. وإن نسبت قولًا أو ترجيحًا إلى مذهب أو عالم والنص لا يذكر ذلك فهي غير مدعومة.
اذكر أرقام الجمل غير المدعومة، وأعد قائمة فارغة إن كانت كلها مدعومة.

{sentences}"""


class Summarizer:
    def __init__(self, writer: BaseChatModel, judge: BaseChatModel):
        self.writer, self.judge = ToolCaller(writer, Summary), ToolCaller(judge, SupportVerdict)

    def summarize(self, state: dict) -> dict:
        numbered = numbered_quotes(state["branches"])
        if not numbered:
            return {}
        progress("summarize")
        summary, error = self.writer.call(WRITE.format(question=state["question"], quotes=as_text(numbered)))
        if summary is None:
            return {"summary_error": error or "summarizer made no tool call"}
        if problems := summary_problems(summary, numbered):
            return {"summary_error": "; ".join(problems), "summary_draft": summary}
        blocks = [
            f"جملة {i}: {s.text}\nنصوصها:\n{as_text(numbered, set(s.cites))}"
            for i, s in enumerate(summary.sentences, 1)
        ]
        progress("judge")
        verdict, error = self.judge.call(JUDGE.format(sentences="\n\n---\n\n".join(blocks)))
        if verdict is None:
            return {"summary_error": f"judge did not run: {error or 'no tool call'}", "summary_draft": summary}
        bad = sorted({n for n in verdict.unsupported if 1 <= n <= len(summary.sentences)})
        if bad:
            return {"summary_error": f"judge: sentences {bad} not fully supported", "summary_draft": summary}
        return {"summary": summary}
