<?php

declare(strict_types=1);

use Symfony\Component\Dotenv\Dotenv;
use Symfony\Component\Filesystem\Filesystem;
use Symfony\Component\Process\Exception\ProcessFailedException;
use Symfony\Component\Process\Process;

require_once dirname(__DIR__) . '/vendor/autoload.php';

const CONSOLE_CMD = 'bin/console';
const NO_INTERACTION = '--no-interaction';

(new Filesystem())->remove([__DIR__ . '/../var/cache/test']);

if (isset($_ENV['BOOTSTRAP_CLEAR_CACHE_ENV'])) {
    passthru(sprintf(
        'APP_ENV=%s php "%s/../bin/console" cache:clear --no-warmup',
        $_ENV['BOOTSTRAP_CLEAR_CACHE_ENV'],
        __DIR__
    ));
}

if (file_exists(dirname(__DIR__) . '/config/bootstrap.php')) {
    require_once dirname(__DIR__) . '/config/bootstrap.php';
} elseif (method_exists(Dotenv::class, 'bootEnv')) {
    (new Dotenv())->bootEnv(dirname(__DIR__) . '/.env');
}

$fixturePassword = bin2hex(random_bytes(24));
$fixturePasswordPath = dirname(__DIR__) . '/var/test-fixture-password';
(new Filesystem())->dumpFile($fixturePasswordPath, $fixturePassword);
chmod($fixturePasswordPath, 0600);
putenv('TRAINING_FIXTURE_PASSWORD=' . $fixturePassword);
$_ENV['TRAINING_FIXTURE_PASSWORD'] = $fixturePassword;
$_SERVER['TRAINING_FIXTURE_PASSWORD'] = $fixturePassword;

$keys = new Process(['php', CONSOLE_CMD, 'lexik:jwt:generate-keypair', '--env=test', '--skip-if-exists', NO_INTERACTION]);
$keys->mustRun();

$process = new Process(['php', CONSOLE_CMD, 'doctrine:database:drop', NO_INTERACTION, '--if-exists', '--force']);
$process->run();

if (! $process->isSuccessful()) {
    throw new ProcessFailedException($process);
}

$process = new Process(['php', CONSOLE_CMD, 'doctrine:database:create', NO_INTERACTION]);
$process->run();

if (! $process->isSuccessful()) {
    throw new ProcessFailedException($process);
}

$process = new Process(['php', CONSOLE_CMD, 'doctrine:migrations:migrate', NO_INTERACTION, '--allow-no-migration']);
$process->run();

if (! $process->isSuccessful()) {
    throw new ProcessFailedException($process);
}

$process = new Process(['php', CONSOLE_CMD, 'doctrine:fixtures:load', NO_INTERACTION]);
$process->run();

if (! $process->isSuccessful()) {
    throw new ProcessFailedException($process);
}
