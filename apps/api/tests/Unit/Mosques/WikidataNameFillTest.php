<?php

declare(strict_types=1);

use App\Domains\Mosques\Services\WikidataNameFill;

it('fills an empty name from the wikidata mosque on the same building', function (): void {
    $rows = (new WikidataNameFill)->fill(
        [[
            'id' => 'way/156232836',
            'name_ar' => null,
            'name' => null,
            'lat' => 30.0582194,
            'lng' => 31.4878875,
        ]],
        [[
            'id' => 'Q138136495',
            'name_ar' => null,
            'name' => 'Ahmed Afify Mosque',
            'lat' => 30.058165,
            'lng' => 31.4879698,
        ]],
    );

    expect($rows)->toHaveCount(1)
        ->and($rows[0]['name'])->toBe('Ahmed Afify Mosque')
        ->and($rows[0]['name_ar'])->toBeNull();
});

it('writes an arabic wikidata label onto a mosque that already has an english name', function (): void {
    $rows = (new WikidataNameFill)->fill(
        [[
            'id' => 'way/156265941',
            'name_ar' => null,
            'name' => 'Al Hedaya',
            'lat' => 30.061,
            'lng' => 31.498,
        ]],
        [[
            'id' => 'Q-hidaya',
            'name_ar' => 'مسجد الهداية',
            'name' => 'Al Hidaya Mosque',
            'lat' => 30.06105,
            'lng' => 31.49805,
        ]],
    );

    expect($rows[0]['name_ar'])->toBe('مسجد الهداية')
        ->and($rows[0]['name'])->toBe('Al Hedaya');
});

it('prefers the arabic wikidata label and does not replace an arabic name openstreetmap already has', function (): void {
    $rows = (new WikidataNameFill)->fill(
        [
            [
                'id' => 'named',
                'name_ar' => 'مسجد بلال بن رباح',
                'name' => 'Al Belal',
                'lat' => 30.0582407,
                'lng' => 31.4909793,
            ],
            [
                'id' => 'empty',
                'name_ar' => null,
                'name' => '  ',
                'lat' => 30.0651011,
                'lng' => 31.4936113,
            ],
        ],
        [[
            'id' => 'Q-rehab',
            'name_ar' => 'مسجد نادى الرحاب مصعب بن عمير',
            'name' => 'Musab ibn Umayr',
            'lat' => 30.0651118,
            'lng' => 31.4935856,
        ]],
    );

    expect($rows[0]['name_ar'])->toBe('مسجد بلال بن رباح')
        ->and($rows[1]['name_ar'])->toBe('مسجد نادى الرحاب مصعب بن عمير')
        ->and($rows[1]['name'])->toBe('Musab ibn Umayr');
});

it('does not add a wikidata mosque that is not on an openstreetmap building', function (): void {
    $rows = (new WikidataNameFill)->fill(
        [[
            'id' => 'way/1',
            'name_ar' => null,
            'name' => null,
            'lat' => 30.0585,
            'lng' => 31.492,
        ]],
        [[
            'id' => 'Q-far',
            'name_ar' => 'مسجد بعيد',
            'name' => null,
            'lat' => 30.07,
            'lng' => 31.51,
        ]],
    );

    expect($rows)->toHaveCount(1)
        ->and($rows[0]['name'])->toBeNull()
        ->and($rows[0]['name_ar'])->toBeNull();
});

it('gives one wikidata name to the nearer of two empty buildings', function (): void {
    $rows = (new WikidataNameFill)->fill(
        [
            [
                'id' => 'far',
                'name_ar' => null,
                'name' => null,
                'lat' => 30.0587,
                'lng' => 31.4884,
            ],
            [
                'id' => 'near',
                'name_ar' => null,
                'name' => null,
                'lat' => 30.05822,
                'lng' => 31.48789,
            ],
        ],
        [[
            'id' => 'Q138136495',
            'name_ar' => null,
            'name' => 'Ahmed Afify Mosque',
            'lat' => 30.058165,
            'lng' => 31.4879698,
        ]],
    );

    expect($rows[0]['name'])->toBeNull()
        ->and($rows[1]['name'])->toBe('Ahmed Afify Mosque');
});
