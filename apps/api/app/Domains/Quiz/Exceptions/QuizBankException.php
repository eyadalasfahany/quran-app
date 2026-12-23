<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Exceptions;

use RuntimeException;

/** A bank file that cannot be used: a download or checksum failure, a malformed file, or a picker shortfall (ADR 0140). */
final class QuizBankException extends RuntimeException {}
