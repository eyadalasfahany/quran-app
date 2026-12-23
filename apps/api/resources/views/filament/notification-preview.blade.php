<div class="taybah-notification-preview" style="display:flex;flex-direction:column;gap:12px">
    <div dir="rtl" lang="ar" style="border-radius:14px;padding:12px 14px;background:rgba(160,124,51,0.10)">
        <div style="font-weight:600">{{ $titleAr !== '' ? $titleAr : 'عنوان تجريبي' }}</div>
        <div style="margin-top:4px;white-space:pre-line">{{ $bodyAr !== '' ? $bodyAr : 'نص تجريبي في سطر أو سطرين.' }}</div>
    </div>
    <div dir="ltr" lang="en" style="border-radius:14px;padding:12px 14px;background:rgba(160,124,51,0.10)">
        <div style="font-weight:600">{{ $titleEn !== '' ? $titleEn : 'Sample title' }}</div>
        <div style="margin-top:4px;white-space:pre-line">{{ $bodyEn !== '' ? $bodyEn : 'Sample text, one or two lines.' }}</div>
    </div>
</div>
