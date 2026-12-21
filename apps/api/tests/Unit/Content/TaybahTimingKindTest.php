<?php

declare(strict_types=1);

use App\Domains\Content\Enums\TaybahTimingKind;
use App\Domains\Content\Enums\TaybahTimingSource;
use Tests\TestCase;

uses(TestCase::class);

it('has an itqan timing kind named as its content source and folder', function (): void {
    expect(TaybahTimingKind::from('itqan'))->toBe(TaybahTimingKind::Itqan);
});

it('has an itqan_published timing source (ADR 0124 decision 13)', function (): void {
    expect(TaybahTimingSource::from('itqan_published'))->toBe(TaybahTimingSource::ItqanPublished);
});

it('keeps the values of the three older kinds', function (): void {
    expect(TaybahTimingKind::Qf->value)->toBe('qf')
        ->and(TaybahTimingKind::Mp3Quran->value)->toBe('mp3quran')
        ->and(TaybahTimingKind::Way2Quran->value)->toBe('way2quran');
});

it('keeps the aligner and itqan_published timing sources (format 2 uses aligner, ADR 0124)', function (): void {
    expect(TaybahTimingSource::from('aligner'))->toBe(TaybahTimingSource::Aligner)
        ->and(TaybahTimingSource::from('itqan_published'))->toBe(TaybahTimingSource::ItqanPublished);
});
