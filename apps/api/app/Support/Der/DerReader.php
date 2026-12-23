<?php

declare(strict_types=1);

namespace App\Support\Der;

use InvalidArgumentException;

/**
 * Reads DER elements one after another, strictly: definite lengths only, minimal length encoding, and every element
 * must fit inside the bytes it was given. Anything else throws, so a caller refuses instead of guessing (ADR 0133).
 */
final class DerReader
{
    private int $offset = 0;

    public function __construct(private readonly string $data) {}

    /**
     * Reads the next element, which must carry $tag, and returns its content bytes.
     */
    public function expect(int $tag): string
    {
        $element = $this->next();

        if ($element['tag'] !== $tag) {
            throw new InvalidArgumentException('Unexpected DER tag.');
        }

        return $element['content'];
    }

    /**
     * @return array{tag: int, content: string}
     */
    public function next(): array
    {
        $length = strlen($this->data);

        if ($this->offset + 2 > $length) {
            throw new InvalidArgumentException('Truncated DER element.');
        }

        $tag = ord($this->data[$this->offset]);

        // High-tag-number form: X.509 and the App Attest extension never use it.
        if (($tag & 0x1F) === 0x1F) {
            throw new InvalidArgumentException('Unsupported DER tag.');
        }

        $position = $this->offset + 1;
        $lengthByte = ord($this->data[$position]);
        $position++;

        if ($lengthByte < 0x80) {
            $contentLength = $lengthByte;
        } else {
            $lengthBytes = $lengthByte & 0x7F;

            // 0x80 is the indefinite form, which DER forbids.
            if ($lengthBytes === 0 || $lengthBytes > 4 || $position + $lengthBytes > $length) {
                throw new InvalidArgumentException('Unsupported DER length.');
            }

            $contentLength = 0;

            for ($index = 0; $index < $lengthBytes; $index++) {
                $contentLength = ($contentLength << 8) | ord($this->data[$position + $index]);
            }

            $position += $lengthBytes;

            if ($contentLength < 0x80 || $contentLength < (1 << (8 * ($lengthBytes - 1)))) {
                throw new InvalidArgumentException('Non-minimal DER length.');
            }
        }

        if ($position + $contentLength > $length) {
            throw new InvalidArgumentException('DER element longer than its container.');
        }

        $content = substr($this->data, $position, $contentLength);
        $this->offset = $position + $contentLength;

        return ['tag' => $tag, 'content' => $content];
    }

    /**
     * Reads every remaining element, each one validated as next() does.
     *
     * @return list<array{tag: int, content: string}>
     */
    public function elements(): array
    {
        $elements = [];

        while (! $this->isAtEnd()) {
            $elements[] = $this->next();
        }

        return $elements;
    }

    public function isAtEnd(): bool
    {
        return $this->offset === strlen($this->data);
    }
}
