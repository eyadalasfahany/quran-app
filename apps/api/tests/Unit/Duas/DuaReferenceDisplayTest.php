<?php

declare(strict_types=1);

use App\Domains\Duas\Services\DuaReferenceDisplay;

// Placeholder pattern: never a real grade word (ADR 0105).
const DUA_TEST_GRADE_PATTERN = '/^GRADETERM\.?$/u';

it('returns null for an empty reference', function (): void {
    expect(DuaReferenceDisplay::display('', DUA_TEST_GRADE_PATTERN))->toBeNull();
});

it('drops the grade sentence and keeps the first sentence without a trailing separator', function (): void {
    expect(DuaReferenceDisplay::display("FIXTURE source 1. GRADETERM.\nFIXTURE tail", DUA_TEST_GRADE_PATTERN))
        ->toBe('FIXTURE source 1. FIXTURE tail');
});

it('removes every matching sentence', function (): void {
    expect(DuaReferenceDisplay::display('GRADETERM. FIXTURE one. GRADETERM.', DUA_TEST_GRADE_PATTERN))
        ->toBe('FIXTURE one');
});

it('returns null when the only sentence is a grade', function (): void {
    expect(DuaReferenceDisplay::display('GRADETERM.', DUA_TEST_GRADE_PATTERN))->toBeNull();
});

it('returns the reference as received when no sentence matches', function (): void {
    expect(DuaReferenceDisplay::display('FIXTURE source 1. FIXTURE grade word inline.', DUA_TEST_GRADE_PATTERN))
        ->toBe('FIXTURE source 1. FIXTURE grade word inline.');
});

it('matches a trimmed sentence after a line break', function (): void {
    expect(DuaReferenceDisplay::display("FIXTURE one\n GRADETERM.", DUA_TEST_GRADE_PATTERN))->toBe('FIXTURE one');
});

it('never matches a term inside a longer sentence', function (): void {
    expect(DuaReferenceDisplay::display('GRADETERMX.', DUA_TEST_GRADE_PATTERN))->toBe('GRADETERMX.');
});

it('never returns a grade sentence in its output', function (): void {
    for ($run = 0; $run < 60; $run++) {
        $sentences = [];

        for ($index = 0; $index < 4; $index++) {
            $sentences[] = mt_rand(0, 1) === 1 ? 'GRADETERM.' : 'FIXTURE part '.$index;
        }

        $reference = implode(mt_rand(0, 1) === 1 ? '. ' : "\n", $sentences);
        $display = DuaReferenceDisplay::display($reference, DUA_TEST_GRADE_PATTERN);

        if ($display !== null) {
            expect($display)->not->toContain('GRADETERM');
        }
    }
});
