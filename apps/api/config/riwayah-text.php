<?php

declare(strict_types=1);

/**
 * Riwayah text packs (ADR 0100). The inputs are the committed King Fahd Complex files under resources/riwayah-text/ (text,
 * font and ayah map, verified against manifest.json). The riwayat list is the only place a riwayah is named: adding one means
 * its files and one entry here.
 */
return [
    'path' => resource_path('riwayah-text'),
    'source_code' => 'itqan-riwayah-text',
    'riwayat' => [
        'shubah' => ['name' => "Shu'bah", 'name_ar' => 'شعبة'],
        'warsh' => ['name' => 'Warsh', 'name_ar' => 'ورش'],
        'qalun' => ['name' => 'Qalun', 'name_ar' => 'قالون'],
    ],
];
