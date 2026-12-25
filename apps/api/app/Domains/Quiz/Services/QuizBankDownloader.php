<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Services;

use App\Domains\Quiz\Exceptions\QuizBankException;
use App\Integrations\QuizBank\QuizBankClient;
use App\Integrations\QuizBank\QuizBankTransportException;
use App\Support\Storage\SourceCache;
use Illuminate\Support\Facades\File;

/**
 * Fetches the pinned bank into the source cache (ADR 0140, 0155, the same pattern as the Hadith snapshot, ADR 0068). `$config` is the
 * bank's config key (`quiz` for Dorar's, `quiz.iman` for the second). A file that
 * already matches its pin is kept; a download whose bytes differ from the pin is refused and nothing is written.
 */
final class QuizBankDownloader
{
    public function __construct(private readonly QuizBankClient $client) {}

    /**
     * @param  string  $config  The bank's config key.
     * @return string The absolute path of the verified file.
     *
     * @throws QuizBankException
     */
    public function fetch(string $config = 'quiz'): string
    {
        $target = $this->path($config);
        $pin = (string) config($config.'.sha256');

        if (is_file($target) && hash_equals($pin, hash_file('sha256', $target) ?: '')) {
            return $target;
        }

        $bytes = $this->download($config);
        $found = hash('sha256', $bytes);

        if ($pin === '' || ! hash_equals($pin, $found)) {
            throw new QuizBankException('The downloaded quiz bank sha256 '.$found.' is not the pinned '.$pin.'; nothing was written.');
        }

        File::ensureDirectoryExists(dirname($target));
        $partial = $target.'.'.bin2hex(random_bytes(4)).'.part';
        File::put($partial, $bytes);
        File::move($partial, $target);

        return $target;
    }

    public function path(string $config = 'quiz'): string
    {
        return SourceCache::path(
            (string) config('quiz.cache_dir').'/'.(string) config($config.'.commit').'/'.(string) config($config.'.bank_file'),
        );
    }

    /**
     * @throws QuizBankException
     */
    private function download(string $config): string
    {
        try {
            return $this->client->fetch(
                (string) config($config.'.url'),
                (int) config('quiz.download.timeout_seconds', 120),
                (int) config('quiz.download.tries', 3),
                (int) config('quiz.download.max_bytes', 20 * 1024 * 1024),
            );
        } catch (QuizBankTransportException $exception) {
            throw new QuizBankException($exception->getMessage(), previous: $exception);
        }
    }
}
