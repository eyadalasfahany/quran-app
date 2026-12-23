<?php

declare(strict_types=1);

use App\Support\Der\DerReader;

it('reads a short and a long-form element and then reports the end', function (): void {
    $reader = new DerReader("\x04\x02ab".("\x04\x81\x80".str_repeat('c', 128)));

    expect($reader->expect(0x04))->toBe('ab')
        ->and($reader->expect(0x04))->toBe(str_repeat('c', 128))
        ->and($reader->isAtEnd())->toBeTrue();
});

it('refuses DER the reader cannot read with certainty', function (string $der): void {
    expect(fn () => (new DerReader($der))->next())->toThrow(InvalidArgumentException::class);
})->with([
    'indefinite length' => ["\x30\x80\x00\x00"],
    'non-minimal long length' => ["\x04\x81\x05hello"],
    'length longer than the data' => ["\x04\x05ab"],
    'long length with no length bytes' => ["\x04\x84"],
    'high-tag-number form' => ["\x1F\x01a"],
    'one byte only' => ["\x04"],
]);

it('refuses an element with an unexpected tag', function (): void {
    expect(fn () => (new DerReader("\x04\x01a"))->expect(0x02))->toThrow(InvalidArgumentException::class);
});
