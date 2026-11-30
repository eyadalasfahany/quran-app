<?php

declare(strict_types=1);

use App\Domains\Announcements\Rules\ValidVerseKey;

function verseKeyFails(mixed $value): bool
{
    $failed = false;
    (new ValidVerseKey)->validate('verse_key', $value, function () use (&$failed): void {
        $failed = true;
    });

    return $failed;
}

it('accepts keys inside the surah counts', function (string $key): void {
    expect(verseKeyFails($key))->toBeFalse();
})->with(['1:1', '1:7', '2:286', '114:6']);

it('rejects unknown surahs, ayahs past the count and malformed keys', function (mixed $key): void {
    expect(verseKeyFails($key))->toBeTrue();
})->with(['115:1', '0:1', '1:8', '1:0', '2:287', '2', '2:', 'a:b', '2:255 ', null]);
