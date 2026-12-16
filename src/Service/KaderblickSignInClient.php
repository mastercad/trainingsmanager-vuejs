<?php

declare(strict_types=1);

namespace App\Service;

use InvalidArgumentException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Contracts\HttpClient\HttpClientInterface;

use function base64_encode;
use function hash;
use function http_build_query;
use function in_array;
use function parse_url;
use function rtrim;
use function strtr;

final class KaderblickSignInClient
{
    private const string PRODUCTION_ORIGIN = 'https://kaderblick.de';
    private const string PRODUCTION_API_ORIGIN = 'https://api.kaderblick.de';

    private readonly string $origin;
    private readonly string $exchangeOrigin;

    public function __construct(
        private readonly HttpClientInterface $http,
        #[Autowire('%env(bool:default::KADERBLICK_SSO_ENABLED)%')]
        private readonly bool $enabled,
        #[Autowire('%env(default::KADERBLICK_SSO_ORIGIN)%')]
        string|null $configuredOrigin = null,
        #[Autowire('%env(default::KADERBLICK_SSO_EXCHANGE_ORIGIN)%')]
        string|null $configuredExchange = null,
    ) {
        $this->origin = $this->validateOrigin($configuredOrigin ?: self::PRODUCTION_ORIGIN);
        $defaultExchange = $this->origin === self::PRODUCTION_ORIGIN ? self::PRODUCTION_API_ORIGIN : $this->origin;
        $this->exchangeOrigin = $this->validateOrigin($configuredExchange ?: $defaultExchange, true);
    }

    private function validateOrigin(string $origin, bool $exchange = false): string
    {
        $parts = parse_url($origin);
        $loopback = in_array($parts['host'] ?? null, ['localhost', '127.0.0.1', '[::1]'], true)
            || ($exchange && in_array($parts['host'] ?? null, ['api', 'host.docker.internal'], true));
        if (
            ! isset($parts['host'], $parts['scheme']) || ($parts['scheme'] !== 'https' && ! ($loopback && $parts['scheme'] === 'http'))
            || isset($parts['user']) || isset($parts['pass']) || isset($parts['query']) || isset($parts['fragment'])
            || ! in_array($parts['path'] ?? '', ['', '/'], true)
        ) {
            throw new InvalidArgumentException('Kaderblick SSO must use an HTTPS origin or a local development address.');
        }

        return rtrim($origin, '/');
    }

    public function isConfigured(): bool
    {
        return $this->enabled;
    }

    public function authorizationUrl(string $state, string $verifier): string
    {
        return $this->origin . '/trainingsmanager-anmeldung?' . http_build_query([
            'state' => $state,
            'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='),
            'code_challenge_method' => 'S256',
        ]);
    }

    /** @return array<string, mixed> */
    public function identity(string $code, string $verifier): array
    {
        return $this->http->request('POST', $this->exchangeOrigin . '/api/auth/trainingsmanager/exchange', [
            'json' => ['code' => $code, 'verifier' => $verifier],
            'max_redirects' => 0,
            'max_duration' => 10,
        ])->toArray();
    }
}
