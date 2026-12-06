<?php

namespace App\Exceptions;

use RuntimeException;

class LedgerEngineException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly string $errorCode = 'LEDGER_ERROR',
        public readonly int $statusCode = 422,
    ) {
        parent::__construct($message);
    }
}
