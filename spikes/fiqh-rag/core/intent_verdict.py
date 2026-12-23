"""The intent call's answer (ADR 0114): is the question fiqh, does it continue the earlier questions, the question
rewritten to stand alone, and the sections the asker named. Code decides what is used (core/intent_check.py)."""

from typing import Literal

from pydantic import BaseModel, Field

Section = Literal["hanafi", "maliki", "shafii", "hanbali", "fatwas"]


class IntentVerdict(BaseModel):
    is_fiqh: bool = Field(description="true إذا كان السؤال فقهيًا أو لم تكن متأكدًا؛ false إذا كان خارج القسم")
    reply: str = Field(default="", description="رد قصير مهذب بلغة السؤال إذا كان خارج القسم، وفارغ إذا كان فقهيًا")
    related: bool = Field(
        default=False,
        description="true فقط إذا كان السؤال متابعة لا تُفهم إلا بالأسئلة السابقة؛ false إذا كان موضوعًا آخر",
    )
    question: str = Field(
        default="", description="إذا كان related = true: السؤال معادًا صياغته ليكون مكتفيًا بذاته؛ وإلا فارغ"
    )
    sections: list[Section] = Field(
        default_factory=list,
        description="المذاهب التي سمّاها السائل صراحة، أو fatwas إذا طلب فتوى صراحة؛ قائمة فارغة إذا لم يسمِّ شيئًا",
    )
