<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Packs;

use App\Domains\Mushaf\Exceptions\TqpEncodeException;
use App\Domains\Mushaf\Packs\Tqp\TqpCommand;
use App\Domains\Mushaf\Packs\Tqp\TqpPathParser;
use DOMDocument;
use DOMElement;
use DOMNode;

/**
 * Turns one quran.ws letter page into the tajweed overlay of that page (ADR 0121 Part B): only the chosen letter pieces remain, and
 * every other path (letters not chosen, ayah marks, surah names, the basmalah, lines) is removed. The kept pieces move into a
 * `g#content` under the page's transformed root group, so TqpPageScope reads each one with its full ancestor matrix.
 *
 * The letter piece rule matches apps/mobile/scripts/build-tajweed-mushaf-map.py exactly: a path whose owner has both a word and a
 * letter is a letter piece, numbered in document order.
 *
 * @phpstan-type OverlayPiece array{colour: int, surah: int, ayah: int, position: int, subpaths: int}
 */
final class TajweedOverlaySvg
{
    private const string SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

    /** @var list<string> */
    private const array ORNAMENT_CLASSES = ['basmalah', 'surah-name', 'ayah-mark'];

    /**
     * @param  list<array{0: int, 1: int}>  $chosen  [letter piece index, colour index] pairs
     * @return array{svg: string, pieces: list<OverlayPiece>} the kept pieces in document order
     *
     * @throws TqpEncodeException
     */
    public function build(string $svg, array $chosen): array
    {
        $document = $this->load($svg);
        $root = $document->documentElement;

        if ($root === null) {
            throw new TqpEncodeException('The letter page has no root element.');
        }

        $rootGroup = $this->rootGroup($root);
        $letters = $this->letterPieces($root);

        $colourByIndex = [];

        foreach ($chosen as [$index, $colour]) {
            if (! array_key_exists($index, $letters)) {
                throw new TqpEncodeException(sprintf('The letter page has no letter piece %d.', $index));
            }

            if (array_key_exists($index, $colourByIndex)) {
                throw new TqpEncodeException(sprintf('The letter piece %d is chosen twice.', $index));
            }

            $colourByIndex[$index] = $colour;
        }

        $keptNodes = [];

        foreach ($letters as $index => $letter) {
            if (array_key_exists($index, $colourByIndex)) {
                $keptNodes[spl_object_id($letter['path'])] = true;
            }
        }

        foreach ($this->elements($document, 'path') as $path) {
            if (! isset($keptNodes[spl_object_id($path)])) {
                $path->parentNode?->removeChild($path);
            }
        }

        foreach ($this->elements($document, 'g') as $group) {
            if ($group->getAttribute('id') === 'ayah_markers') {
                $group->parentNode?->removeChild($group);
            }
        }

        $content = $document->createElementNS(self::SVG_NAMESPACE, 'g');
        $content->setAttribute('id', 'content');

        // appendChild moves a node, so each pass takes the group's current first child.
        for ($child = $rootGroup->firstChild; $child !== null; $child = $rootGroup->firstChild) {
            $content->appendChild($child);
        }

        $rootGroup->appendChild($content);

        $pieces = [];

        foreach ($letters as $index => $letter) {
            if (! array_key_exists($index, $colourByIndex)) {
                continue;
            }

            $pieces[] = [
                'colour' => $colourByIndex[$index],
                ...$this->wordKey($letter['word']),
                'subpaths' => $this->subpaths((string) $letter['path']->getAttribute('d')),
            ];
        }

        $output = $document->saveXML();

        if ($output === false) {
            throw new TqpEncodeException('The overlay page could not be written.');
        }

        return ['svg' => $output, 'pieces' => $pieces];
    }

    /**
     * The letter pieces in document order, each with its word key (`surah:ayah:position`).
     *
     * @return list<array{path: DOMElement, word: string}>
     */
    private function letterPieces(DOMElement $root): array
    {
        $pieces = [];

        foreach ($root->childNodes as $child) {
            if ($child instanceof DOMElement) {
                $this->collect($child, null, $pieces);
            }
        }

        return $pieces;
    }

    /**
     * @param  array{key: string, letter: bool}|null  $owner
     * @param  list<array{path: DOMElement, word: string}>  $pieces
     */
    private function collect(DOMElement $element, ?array $owner, array &$pieces): void
    {
        $class = $element->getAttribute('class');

        if ($class === 'word') {
            $owner = ['key' => $element->getAttribute('data-word-key'), 'letter' => false];
        } elseif ($class === 'letter') {
            if ($owner !== null) {
                $owner['letter'] = true;
            }
        } elseif (in_array($class, self::ORNAMENT_CLASSES, true)) {
            $owner = null;
        }

        if ($this->isSvg($element, 'path') && $owner !== null && $owner['letter']) {
            $pieces[] = ['path' => $element, 'word' => $owner['key']];
        }

        foreach ($element->childNodes as $child) {
            if ($child instanceof DOMElement) {
                $this->collect($child, $owner, $pieces);
            }
        }
    }

    /**
     * Every SVG element with the local name, in document order, as a list (so the caller may remove them while it loops).
     *
     * @return list<DOMElement>
     */
    private function elements(DOMDocument $document, string $localName): array
    {
        $elements = [];

        foreach ($document->getElementsByTagNameNS(self::SVG_NAMESPACE, $localName) as $element) {
            $elements[] = $element;
        }

        return $elements;
    }

    /**
     * @return array{surah: int, ayah: int, position: int}
     *
     * @throws TqpEncodeException
     */
    private function wordKey(string $key): array
    {
        if (preg_match('/^(\d+):(\d+):(\d+)$/', $key, $matches) !== 1) {
            throw new TqpEncodeException('A letter has no word key of the form surah:ayah:position.');
        }

        return ['surah' => (int) $matches[1], 'ayah' => (int) $matches[2], 'position' => (int) $matches[3]];
    }

    /**
     * The subpaths of a path, as TQP1 counts them: one per moveto.
     *
     * @throws TqpEncodeException
     */
    private function subpaths(string $d): int
    {
        $count = 0;

        foreach ((new TqpPathParser)->segments($d) as [$command]) {
            if ($command === TqpCommand::M) {
                $count++;
            }
        }

        return $count;
    }

    /**
     * @throws TqpEncodeException
     */
    private function rootGroup(DOMElement $root): DOMElement
    {
        foreach ($root->childNodes as $child) {
            if ($child instanceof DOMElement && $this->isSvg($child, 'g')) {
                return $child;
            }
        }

        throw new TqpEncodeException('The letter page has no root group.');
    }

    /**
     * @throws TqpEncodeException
     */
    private function load(string $svg): DOMDocument
    {
        $document = new DOMDocument;
        $previous = libxml_use_internal_errors(true);

        try {
            $loaded = $document->loadXML($svg, LIBXML_NONET);
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }

        if ($loaded !== true || $document->documentElement === null) {
            throw new TqpEncodeException('The letter page is not well-formed XML.');
        }

        return $document;
    }

    private function isSvg(DOMNode $node, string $localName): bool
    {
        return $node instanceof DOMElement
            && $node->namespaceURI === self::SVG_NAMESPACE
            && $node->localName === $localName;
    }
}
