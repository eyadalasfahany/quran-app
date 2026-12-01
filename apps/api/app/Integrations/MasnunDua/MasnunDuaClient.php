<?php

declare(strict_types=1);

namespace App\Integrations\MasnunDua;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Transport only (ADR 0105 step 2): downloads one file of islamicapi/masnun-dua at the pinned commit. It decodes and
 * hashes nothing; the Duas domain verifies and stores the bytes. Pattern: HadithApiFawazClient::fetch().
 */
final class MasnunDuaClient
{
    private const string PATH_PATTERN = '#^(translation/(?:ar|en)/dua_[1-9][0-9]{0,3}\.json|categories/ar\.json|sub-categories/ar\.json)$#';

    /**
     * @throws MasnunDuaRequestException
     */
    public function url(string $path): string
    {
        if (preg_match(self::PATH_PATTERN, $path) !== 1) {
            throw new MasnunDuaRequestException('The path ['.$path.'] is not a Masnun file; nothing was requested.');
        }

        return rtrim((string) config('duas.masnun.base_url'), '/')
            .'/'.(string) config('duas.masnun.repo')
            .'/'.(string) config('duas.masnun.commit')
            .'/'.$path;
    }

    /**
     * The body bytes exactly as received.
     *
     * @throws MasnunDuaRequestException
     */
    public function fetch(string $path): string
    {
        $url = $this->url($path);
        $tries = max(1, (int) config('duas.masnun.tries', 3));
        $delayMs = max(0, (int) config('duas.masnun.retry_delay_ms', 1000));

        try {
            $response = Http::withUserAgent($this->userAgent())
                ->timeout(max(1, (int) config('duas.masnun.timeout_seconds', 30)))
                ->retry(
                    $tries,
                    fn (int $attempt): int => $delayMs * 2 ** ($attempt - 1),
                    fn (Throwable $exception): bool => $this->shouldRetry($exception),
                    throw: true,
                )
                ->get($url)
                ->throw();
        } catch (ConnectionException) {
            throw new MasnunDuaRequestException('The source could not be reached for ['.$path.'].');
        } catch (RequestException $exception) {
            $status = $exception->response->status();

            throw new MasnunDuaRequestException($status === 404
                ? 'The pinned file ['.$path.'] was not found at the pinned commit.'
                : 'The source answered HTTP '.$status.' for ['.$path.'].');
        }

        $body = $response->body();

        if ($body === '') {
            throw new MasnunDuaRequestException('The pinned file ['.$path.'] came back empty.');
        }

        return $body;
    }

    private function shouldRetry(Throwable $exception): bool
    {
        if ($exception instanceof ConnectionException) {
            return true;
        }

        return $exception instanceof RequestException
            && ($exception->response->status() === 429 || $exception->response->status() >= 500);
    }

    private function userAgent(): string
    {
        $email = config('quran.qf.contact_email');

        return is_string($email) && $email !== '' ? 'Taybah/1.0 (+mailto:'.$email.')' : 'Taybah/1.0';
    }
}
