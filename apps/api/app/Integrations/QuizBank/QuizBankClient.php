<?php

declare(strict_types=1);

namespace App\Integrations\QuizBank;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;

/**
 * Transport only (ADR 0140): downloads one pinned URL and returns its bytes exactly as received. It checks no hash and writes
 * nothing; the Quiz domain verifies and stores them. Pattern: HadithApiFawazClient::fetch().
 */
final class QuizBankClient
{
    private const int CONNECT_TIMEOUT_SECONDS = 10;

    /**
     * @throws QuizBankTransportException
     */
    public function fetch(string $url, int $timeoutSeconds, int $tries, int $maxBytes): string
    {
        try {
            $response = Http::withUserAgent('Taybah/1.0')
                ->timeout($timeoutSeconds)
                ->connectTimeout(min(self::CONNECT_TIMEOUT_SECONDS, $timeoutSeconds))
                ->retry($tries, 1000, throw: true)
                ->get($url)
                ->throw();
        } catch (ConnectionException) {
            throw new QuizBankTransportException('The quiz bank source could not be reached.');
        } catch (RequestException $exception) {
            throw new QuizBankTransportException('The quiz bank source answered HTTP '.$exception->response->status().'.');
        }

        $bytes = $response->body();

        if ($bytes === '' || strlen($bytes) > $maxBytes) {
            throw new QuizBankTransportException('The quiz bank download is empty or over the size limit.');
        }

        return $bytes;
    }
}
