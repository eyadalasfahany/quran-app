<?php

declare(strict_types=1);

use Laravel\Pulse\Recorders\SlowOutgoingRequests;
use Tests\TestCase;

uses(TestCase::class);

it('keeps the metals key out of Pulse slow outgoing request records', function (): void {
    $patterns = config('pulse.recorders.'.SlowOutgoingRequests::class.'.ignore');

    $matches = array_filter(
        $patterns,
        fn (string $pattern): bool => preg_match($pattern, 'https://api.metals.dev/v1/latest?api_key=x&currency=USD&unit=g') === 1,
    );

    expect($matches)->not->toBeEmpty();
});
