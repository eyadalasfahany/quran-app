<?php

declare(strict_types=1);

use App\Domains\Quiz\Data\QuizBankRow;
use App\Domains\Quiz\Exceptions\QuizBankException;
use App\Domains\Quiz\Services\QuestionPicker;

/*
| The picker's rules (ADR 0140), on invented rows with placeholder text only. Totals are shrunk through config; the rules are not.
*/

/**
 * @param  list<string>  $answers  the first one is right
 */
function quizPickerRow(string $key, string $bank, string $topic, int $level, ?string $text, array $answers): QuizBankRow
{
    return new QuizBankRow(
        key: $key,
        bank: $bank,
        topic: $topic,
        level: $level,
        text: $text,
        answers: array_map(
            fn (string $answer, int $index): array => ['answer' => $answer, 't' => $index === 0 ? 1 : 0],
            $answers,
            array_keys($answers),
        ),
        link: null,
    );
}

/**
 * @return list<QuizBankRow>
 */
function quizPickerRows(): array
{
    return [
        quizPickerRow('al-test-a/1/1', 'tafseer', 'al-test-a', 1, 'سؤال تجريبي ١', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('al-test-a/1/2', 'tafseer', 'al-test-a', 1, 'سؤال تجريبي ٢', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('al-test-b/1/1', 'tafseer', 'al-test-b', 1, 'سؤال تجريبي ٣', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('al-test-b/1/2', 'tafseer', 'al-test-b', 1, '   ', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('al-test-a/1/3', 'tafseer', 'al-test-a', 1, 'سؤال تجريبي ٤', ['جواب ١', 'جواب ١', 'جواب ٣']),
        quizPickerRow('al-test-a/1/4', 'tafseer', 'al-test-a', 1, 'سؤال تجريبي ٥', ['جواب ١', 'جواب ٢']),
        quizPickerRow('al-test-a/1/5', 'tafseer', 'al-test-a', 1, 'سؤال تجريبي ١', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('al-test-a/1/6', 'tafseer', 'al-test-a', 1, 'سؤال تجريبي ٦', ['جواب ٤', 'جواب ٥', 'جواب ٦']),
        quizPickerRow('al-test-a/2/1', 'tafseer', 'al-test-a', 2, 'سؤال تجريبي ٧', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('al-test-b/2/1', 'tafseer', 'al-test-b', 2, 'سؤال تجريبي ٨', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('hadith01/1/1', 'hadith', 'hadith01', 1, 'سؤال تجريبي ٩', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('hadith01/2/1', 'hadith', 'hadith01', 2, 'سؤال تجريبي ١٠', ['جواب ١', 'جواب ٢', 'جواب ٣']),
    ];
}

beforeEach(function (): void {
    config([
        'quiz.categories' => [
            ['slug' => 'tafsir', 'name_ar' => 'التفسير', 'total' => 4, 'bank' => 'tafseer', 'sections' => null],
            ['slug' => 'hadith', 'name_ar' => 'الحديث', 'total' => 2, 'bank' => null, 'sections' => ['hadith01']],
        ],
        'quiz.level_shares' => [1 => 50, 2 => 50],
    ]);
});

it('skips broken rows and exact duplicates, and counts each reason', function (): void {
    $result = app(QuestionPicker::class)->pick(quizPickerRows());

    expect($result['skipped'])->toBe([
        'empty field' => 1,
        'repeated option' => 1,
        'not three options with one right answer' => 1,
        'exact duplicate' => 1,
    ]);
});

it('treats two options that differ only by vowel marks as repeated', function (): void {
    config(['quiz.categories' => []]);
    $rows = [
        quizPickerRow('al-test-a/1/1', 'tafseer', 'al-test-a', 1, 'سؤال تجريبي', ['جَواب', 'جواب', 'جواب ٣']),
    ];

    $result = app(QuestionPicker::class)->pick($rows);

    expect($result['skipped'])->toBe(['repeated option' => 1]);
});

it('takes turns over the topics and keeps the bank order inside a topic', function (): void {
    $result = app(QuestionPicker::class)->pick(quizPickerRows());
    $keys = array_map(fn (array $pick): string => $pick['row']->key, array_values(array_filter(
        $result['picks'],
        fn (array $pick): bool => $pick['category'] === 1,
    )));

    // Level 1 needs 2 of 4 (50%): one from al-test-a, then one from al-test-b, although al-test-a has more rows.
    expect($keys)->toBe(['al-test-a/1/1', 'al-test-b/1/1', 'al-test-a/2/1', 'al-test-b/2/1']);
});

it('keeps the category order, then the level order, then the pick order', function (): void {
    config([
        'quiz.categories' => [
            ['slug' => 'tafsir', 'name_ar' => 'التفسير', 'total' => 2, 'bank' => 'tafseer', 'sections' => null],
            ['slug' => 'hadith', 'name_ar' => 'الحديث', 'total' => 2, 'bank' => null, 'sections' => ['hadith01']],
        ],
    ]);

    $rows = [
        quizPickerRow('hadith01/2/1', 'hadith', 'hadith01', 2, 'سؤال تجريبي ٧', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('hadith01/1/1', 'hadith', 'hadith01', 1, 'سؤال تجريبي ٨', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('al-test-a/2/1', 'tafseer', 'al-test-a', 2, 'سؤال تجريبي ٩', ['جواب ١', 'جواب ٢', 'جواب ٣']),
        quizPickerRow('al-test-a/1/1', 'tafseer', 'al-test-a', 1, 'سؤال تجريبي ١٠', ['جواب ١', 'جواب ٢', 'جواب ٣']),
    ];

    $picks = app(QuestionPicker::class)->pick($rows)['picks'];

    expect(array_map(fn (array $pick): array => [$pick['category'], $pick['row']->key], $picks))->toBe([
        [1, 'al-test-a/1/1'],
        [1, 'al-test-a/2/1'],
        [2, 'hadith01/1/1'],
        [2, 'hadith01/2/1'],
    ]);
});

it('refuses when a level cannot fill its share', function (): void {
    $rows = [
        quizPickerRow('hadith01/1/1', 'hadith', 'hadith01', 1, 'سؤال تجريبي ١١', ['جواب ١', 'جواب ٢', 'جواب ٣']),
    ];

    app(QuestionPicker::class)->pick($rows);
})->throws(QuizBankException::class);
