<?php

declare(strict_types=1);
use App\Domains\Duas\Services\DuaReferenceDisplay;

// The approved grade rule (ADR 0105): grades and graders go, book titles stay. References only; no dua or hadith text.
it('removes widened grade forms and graders but keeps book titles', function (): void {
    $pattern = (string) config('duas.reference.grade_pattern');

    expect(DuaReferenceDisplay::display('مسلم: ١، صحيح (الألباني). الترمذي: ٢', $pattern))->toBe('مسلم: ١، الترمذي: ٢')
        ->and(DuaReferenceDisplay::display('حسن صحيح (الألباني). أبو داود: ٣', $pattern))->toBe('أبو داود: ٣')
        ->and(DuaReferenceDisplay::display('صحيح الإسناد (أحمد شاكر). مسند أحمد: ٤', $pattern))->toBe('مسند أحمد: ٤')
        ->and(DuaReferenceDisplay::display('[١] صحيح مقطوع (الألباني). أبو داود: ٥', $pattern))->toBe('أبو داود: ٥')
        ->and(DuaReferenceDisplay::display('صحيح مسلم: ٦', $pattern))->toBe('صحيح مسلم: ٦')
        ->and(DuaReferenceDisplay::display('صحيح الجامع: ٧', $pattern))->toBe('صحيح الجامع: ٧');
});

it('removes a grader written without brackets but never a numbered book reference', function (): void {
    $pattern = (string) config('duas.reference.grade_pattern');

    expect(DuaReferenceDisplay::display('صحيح من قبل الحاكم. النسائي: ٢٠٢', $pattern))->toBe('النسائي: ٢٠٢')
        ->and(DuaReferenceDisplay::display('صحيح أحمد شاكر. عمدة التفسير: ١/٨٦٥', $pattern))->toBe('عمدة التفسير: ١/٨٦٥')
        ->and(DuaReferenceDisplay::display('صحيح ابن حبان: ٣/٢٥٣', $pattern))->toBe('صحيح ابن حبان: ٣/٢٥٣');
});
