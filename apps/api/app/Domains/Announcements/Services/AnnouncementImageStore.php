<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Services;

use App\Domains\Announcements\Exceptions\AnnouncementImageException;
use GdImage;
use Illuminate\Support\Facades\Storage;
use SplFileInfo;

/**
 * Re-encodes an uploaded announcement image to WebP (which drops EXIF), at most 1600 px wide, and stores it on the `r2`
 * disk under an immutable content key, announcements/<sha256>.webp (ADR 0103). Takes the file as SplFileInfo so the
 * service stays free of HTTP types; Livewire's TemporaryUploadedFile is one.
 */
final class AnnouncementImageStore
{
    private const int MAX_WIDTH = 1600;

    /** Larger sources are refused before decoding, so a small file can't expand into a huge bitmap in memory. */
    private const int MAX_SOURCE_SIDE = 6000;

    private const int WEBP_QUALITY = 82;

    /**
     * Why the file can't be used, as a message for the form, or null when it can. Reads only the header and chunk
     * markers; nothing is decoded.
     */
    public function rejection(SplFileInfo $file): ?string
    {
        $bytes = $this->bytes($file);
        $size = $bytes === null ? false : @getimagesizefromstring($bytes);

        if ($bytes === null || $size === false || $size[0] < 1 || $size[1] < 1) {
            return 'The image could not be read. Use a JPEG, PNG or WebP file.';
        }

        if ($size[0] > self::MAX_SOURCE_SIDE || $size[1] > self::MAX_SOURCE_SIDE) {
            return 'The image is larger than '.self::MAX_SOURCE_SIDE.' × '.self::MAX_SOURCE_SIDE.' pixels.';
        }

        if ($this->isAnimated($bytes)) {
            return 'Animated images are not supported. Use a still image.';
        }

        return null;
    }

    public function store(SplFileInfo $file): string
    {
        $rejection = $this->rejection($file);

        if ($rejection !== null) {
            throw new AnnouncementImageException($rejection);
        }

        $image = @imagecreatefromstring((string) $this->bytes($file));

        if (! $image instanceof GdImage) {
            throw new AnnouncementImageException('The image could not be read. Use a JPEG, PNG or WebP file.');
        }

        $webp = $this->encode($this->fitWidth($this->upright($image, $file)));
        $key = 'announcements/'.hash('sha256', $webp).'.webp';

        Storage::disk('r2')->put($key, $webp);

        return $key;
    }

    /**
     * The stored WebP of an announcement image, for the admin preview, or null when it isn't there.
     */
    public function read(string $key): ?string
    {
        $disk = Storage::disk('r2');

        return $disk->exists($key) ? $disk->get($key) : null;
    }

    private function bytes(SplFileInfo $file): ?string
    {
        $path = $file->getRealPath();
        $bytes = $path === false ? false : @file_get_contents($path);

        return is_string($bytes) && $bytes !== '' ? $bytes : null;
    }

    /**
     * APNG carries an acTL chunk and animated WebP an ANIM chunk, both before the image data.
     */
    private function isAnimated(string $bytes): bool
    {
        $head = substr($bytes, 0, 4096);

        return (str_starts_with($head, "\x89PNG") && str_contains($head, 'acTL'))
            || (str_starts_with($head, 'RIFF') && str_contains($head, 'ANIM'));
    }

    /**
     * Applies a JPEG's EXIF rotation before EXIF is dropped. Only when the exif extension is loaded; without it the
     * image keeps its stored orientation.
     * shortcut: mirrored orientations (2, 4, 5, 7) are left as stored; handle them if a camera ever produces one.
     */
    private function upright(GdImage $image, SplFileInfo $file): GdImage
    {
        $path = $file->getRealPath();

        if (! function_exists('exif_read_data') || $path === false) {
            return $image;
        }

        $exif = @exif_read_data($path);
        $orientation = is_array($exif) ? (int) ($exif['Orientation'] ?? 1) : 1;
        $angle = match ($orientation) {
            3 => 180,
            6 => -90,
            8 => 90,
            default => 0,
        };

        if ($angle === 0) {
            return $image;
        }

        $rotated = imagerotate($image, $angle, 0);

        return $rotated instanceof GdImage ? $rotated : $image;
    }

    private function fitWidth(GdImage $image): GdImage
    {
        if (imagesx($image) <= self::MAX_WIDTH) {
            return $image;
        }

        $scaled = imagescale($image, self::MAX_WIDTH);

        if (! $scaled instanceof GdImage) {
            throw new AnnouncementImageException('The image could not be resized.');
        }

        return $scaled;
    }

    private function encode(GdImage $image): string
    {
        imagepalettetotruecolor($image);
        imagealphablending($image, false);
        imagesavealpha($image, true);

        ob_start();
        $written = imagewebp($image, null, self::WEBP_QUALITY);
        $webp = ob_get_clean();

        if (! $written || ! is_string($webp) || $webp === '') {
            throw new AnnouncementImageException('The image could not be encoded as WebP.');
        }

        return $webp;
    }
}
