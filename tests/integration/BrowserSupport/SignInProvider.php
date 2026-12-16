<?php

declare(strict_types=1);

namespace App\Tests\Integration\BrowserSupport;

use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;
use Symfony\Contracts\HttpClient\HttpClientInterface;

use function hash;
use function json_decode;
use function json_encode;
use function parse_str;
use function str_starts_with;
use function substr;

use const JSON_THROW_ON_ERROR;

final class SignInProvider
{
    public static function client(HttpClientInterface $real, bool $enabled): HttpClientInterface
    {
        if (! $enabled) {
            return $real;
        }

        return new MockHttpClient(static function (string $method, string $url, array $options): MockResponse {
            if ($url === 'https://oauth2.googleapis.com/token' && $method === 'POST') {
                parse_str($options['body'], $body);

                return self::json(['access_token' => $body['code']]);
            }

            if ($url === 'https://openidconnect.googleapis.com/v1/userinfo' && $method === 'GET') {
                foreach ($options['headers'] as $header) {
                    if (str_starts_with($header, 'Authorization: Bearer ')) {
                        return self::identity('google', substr($header, 22));
                    }
                }
            }

            if ($url === 'https://api.kaderblick.de/api/auth/trainingsmanager/exchange' && $method === 'POST') {
                return self::identity('kaderblick', json_decode($options['body'], true, 512, JSON_THROW_ON_ERROR)['code']);
            }

            return new MockResponse('{}', ['http_code' => 400]);
        });
    }

    private static function identity(string $provider, string $code): MockResponse
    {
        $subject = hash('sha256', $provider . ':' . $code);

        return self::json(['sub' => $subject, 'email' => $subject . '@example.com', 'email_verified' => true]);
    }

    /** @param array<string, mixed> $data */
    private static function json(array $data): MockResponse
    {
        return new MockResponse(json_encode($data, JSON_THROW_ON_ERROR));
    }
}
