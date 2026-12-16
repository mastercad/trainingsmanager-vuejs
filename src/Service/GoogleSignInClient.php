<?php

declare(strict_types=1);

namespace App\Service;

use RuntimeException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Contracts\HttpClient\HttpClientInterface;

use function base64_encode;
use function hash;
use function http_build_query;
use function is_string;
use function rtrim;
use function strtr;

final class GoogleSignInClient
{
    public function __construct(
        private readonly HttpClientInterface $http,
        #[Autowire('%env(default::SSO_GOOGLE_CLIENT_ID)%')]
        private readonly string|null $clientId,
        #[Autowire('%env(default::SSO_GOOGLE_CLIENT_SECRET)%')]
        private readonly string|null $secret,
        #[Autowire('%env(default::SSO_GOOGLE_REDIRECT_URI)%')]
        private readonly string|null $redirectUri,
    ) {
    }

    public function isConfigured(): bool
    {
        return $this->clientId !== null && $this->clientId !== ''
            && $this->secret !== null && $this->secret !== ''
            && $this->redirectUri !== null && $this->redirectUri !== '';
    }

    public function authorizationUrl(string $state, string $verifier): string
    {
        return 'https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
            'client_id' => $this->clientId,
            'redirect_uri' => $this->redirectUri,
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='),
            'code_challenge_method' => 'S256',
        ]);
    }

    /** @return array<string, mixed> */
    public function identity(string $code, string $verifier): array
    {
        $tokens = $this->http->request('POST', 'https://oauth2.googleapis.com/token', [
            'body' => [
                'client_id' => $this->clientId,
                'client_secret' => $this->secret,
                'redirect_uri' => $this->redirectUri,
                'code' => $code,
                'grant_type' => 'authorization_code',
                'code_verifier' => $verifier,
            ],
            'max_redirects' => 0,
            'max_duration' => 10,
        ])->toArray();

        $token = $tokens['access_token'] ?? null;
        if (! is_string($token) || $token === '') {
            throw new RuntimeException('Google login did not return an access token.');
        }

        return $this->http->request('GET', 'https://openidconnect.googleapis.com/v1/userinfo', [
            'auth_bearer' => $token,
            'max_redirects' => 0,
            'max_duration' => 10,
        ])->toArray();
    }
}
