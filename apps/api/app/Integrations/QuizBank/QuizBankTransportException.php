<?php

declare(strict_types=1);

namespace App\Integrations\QuizBank;

use RuntimeException;

/** The pinned quiz bank could not be downloaded: unreachable, an HTTP error, or an empty or oversized body. */
final class QuizBankTransportException extends RuntimeException {}
