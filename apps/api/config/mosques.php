<?php

declare(strict_types=1);

return [

    /*
    | JSON file that mosques:import loads into the mosques table (ADR 0122).
    | The API reads the table, not this file. Empty means the monthly import has no source.
    | On Railway the file lives on the volume. The public Overpass server is not used.
    | An empty name may already have been filled from Wikidata when the extract was prepared.
    */
    'extract' => env('MOSQUES_EXTRACT_PATH'),

    'radius_m' => 1500,

    'limit' => 50,

    'cache_seconds' => 600,

];
