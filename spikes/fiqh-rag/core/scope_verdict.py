"""The scope check's answer: whether the question is fiqh, and if not, the short reply the tab gives (ADR 0109)."""

from pydantic import BaseModel, Field


class ScopeVerdict(BaseModel):
    is_fiqh: bool = Field(description="true إذا كان السؤال فقهيًا أو لم تكن متأكدًا؛ false إذا كان خارج القسم")
    reply: str = Field(default="", description="رد قصير مهذب بلغة السؤال إذا كان خارج القسم، وفارغ إذا كان فقهيًا")
