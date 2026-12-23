<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Records;

/**
 * One verified riwayah: every ayah in surah and ayah order, and the font file. The hashes are the ones checked against the
 * manifest (text and font) or computed from the file (the ayah map).
 */
final readonly class RiwayahTextEdition
{
    /**
     * @param  list<RiwayahTextVerse>  $verses
     */
    public function __construct(
        public string $key,
        public int $ayahCount,
        public string $textSha256,
        public string $fontSha256,
        public string $mapSha256,
        public string $fontBytes,
        public array $verses,
    ) {}

    /**
     * SHA-256 over "surah:ayah\0" + the ayah as released + "\n" for every ayah in order (the pack's content digest).
     */
    public function contentDigest(): string
    {
        $context = hash_init('sha256');

        foreach ($this->verses as $verse) {
            hash_update($context, $verse->surah.':'.$verse->ayah."\0".$verse->text.$verse->mark."\n");
        }

        return hash_final($context);
    }
}
