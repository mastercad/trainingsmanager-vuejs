<?php

declare(strict_types=1);

namespace App\Service;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Contracts\HttpClient\HttpClientInterface;

use function base64_encode;
use function hash;
use function http_build_query;
use function rtrim;
use function strtr;

final class KaderblickSignInClient
{
    private const string ORIGIN = 'https://kaderblick.de';

    public function __construct(
        private readonly HttpClientInterface $http,
        #[Autowire('%env(bool:default::KADERBLICK_SSO_ENABLED)%')]
        private readonly bool $enabled,
    ) {
    }

    public function isConfigured(): bool
    {
        return $this->enabled;
    }

    public function authorizationUrl(string $state, string $verifier): string
    {
        return self::ORIGIN . '/trainingsmanager-anmeldung?' . http_build_query([
            'state' => $state,
            'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='),
            'code_challenge_method' => 'S256',
        ]);
    }

    /** @return array<string, mixed> */
    public function identity(string $code, string $verifier): array
    {
        return $this->http->request('POST', self::ORIGIN . '/api/auth/trainingsmanager/exchange', [
            'json' => ['code' => $code, 'verifier' => $verifier],
            'max_redirects' => 0,
            'max_duration' => 10,
        ])->toArray();
    }
}
