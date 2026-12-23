<?php

declare(strict_types=1);

use App\Domains\Hadith\Services\HadithCollectionSlugs;

/*
| HadithCollectionSlugs: the nineteen configured slugs split into ten fawazahmed0 collections and nine OpenITI collections.
*/

it('keeps the ten fawazahmed0 slugs first, in their order, and names the nine OpenITI slugs after them', function (): void {
    expect(HadithCollectionSlugs::fawaz())->toBe(['bukhari', 'muslim', 'abudawud', 'tirmidhi', 'ibnmajah', 'nasai', 'malik', 'nawawi40', 'qudsi40', 'shahwaliullah40'])
        ->and(HadithCollectionSlugs::openiti())->toBe(['tayalisi', 'abdurrazzaq', 'humaydi', 'ibnabishayba', 'ahmad', 'darimi', 'tahawi', 'daraqutni', 'bayhaqi'])
        ->and(HadithCollectionSlugs::all())->toBe([...HadithCollectionSlugs::fawaz(), ...HadithCollectionSlugs::openiti()]);
});

it('tells an OpenITI slug from a fawazahmed0 slug', function (): void {
    expect(HadithCollectionSlugs::isOpenIti('ahmad'))->toBeTrue()
        ->and(HadithCollectionSlugs::isOpenIti('bukhari'))->toBeFalse()
        ->and(HadithCollectionSlugs::isOpenIti('unknown'))->toBeFalse();
});
