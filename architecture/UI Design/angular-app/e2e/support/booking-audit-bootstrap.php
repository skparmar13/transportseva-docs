<?php
require 'C:/laragon/www/ts/transportseva-api/vendor/autoload.php';
// Do not boot a second Laravel kernel here: it leaves extra exception handlers
// installed in PHPUnit. Each test boots its own application normally.
$read = fn($key) => $_ENV[$key] ?? $_SERVER[$key] ?? getenv($key);
$releaseBrowser = $read('TS_BROWSER_QA') === '1';
$expectedDatabase = $releaseBrowser ? 'ts_release_browser_20261227_test' : 'transportseva_employee_test';
if ($read('APP_ENV') !== 'testing' || $read('DB_DATABASE') !== $expectedDatabase
    || filled($read('DB_URL')) || is_file('C:/laragon/www/ts/transportseva-api/bootstrap/cache/config.php')) {
    throw new RuntimeException('Booking regression tests require the selected isolated QA database.');
}
