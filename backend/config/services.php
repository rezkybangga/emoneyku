<?php

return [
    'ledger_engine' => [
        'url' => rtrim(env('LEDGER_ENGINE_URL', 'http://127.0.0.1:8081'), '/'),
        'secret' => env('LEDGER_INTERNAL_SECRET', 'emoneyku-super-secret-internal-key-2026'),
        'timeout' => (int) env('LEDGER_ENGINE_TIMEOUT', 10),
    ],
];
