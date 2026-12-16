<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller;

use ApiPlatform\Symfony\Bundle\Test\ApiTestCase;
use App\Service\GoogleSignInClient;
use App\Service\KaderblickSignInClient;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;

use function bin2hex;
use function json_encode;
use function parse_str;
use function parse_url;
use function random_bytes;

use const JSON_THROW_ON_ERROR;
use const PHP_URL_QUERY;

final class SocialSignInTest extends ApiTestCase
{
    /** @dataProvider providers */
    public function testProviderIssuesALocalSessionOnlyAfterAValidCallback(string $provider, string $authorization): void
    {
        $client = self::createClient();
        $client->getKernelBrowser()->disableReboot();
        $identity = [
            'sub' => bin2hex(random_bytes(24)),
            'email' => $provider . '-' . bin2hex(random_bytes(6)) . '@example.com',
            'email_verified' => true,
            'given_name' => 'Kai',
            'family_name' => 'Test',
        ];
        $this->mockProvider($provider, $identity);
        $endpoint = '/api/auth/' . $provider;
        $login = '/login?' . $provider . '=';

        $start = $client->request('GET', $endpoint . '/start?redirect=//example.com');
        self::assertResponseStatusCodeSame(303);
        $url = $start->getHeaders(false)['location'][0];
        self::assertStringStartsWith($authorization, $url);
        parse_str((string) parse_url($url, PHP_URL_QUERY), $params);
        self::assertSame('S256', $params['code_challenge_method']);
        $invalid = $client->request('GET', $endpoint . '/callback?state=wrong&code=test');
        self::assertSame($login . 'failed', $invalid->getHeaders(false)['location'][0]);
        $callback = $client->request('GET', $endpoint . '/callback?code=test&state=' . $params['state']);
        self::assertSame($login . 'complete', $callback->getHeaders(false)['location'][0]);

        $otherProvider = $provider === 'google' ? 'kaderblick' : 'google';
        $client->request('POST', '/api/auth/' . $otherProvider . '/finish');
        self::assertResponseStatusCodeSame(401);

        $session = $client->request('POST', $endpoint . '/finish')->toArray();
        self::assertSame('/home', $session['redirect']);
        self::assertArrayHasKey('token', $session);
        self::assertArrayHasKey('refresh_token', $session);
        $client->request('GET', '/api/training-workspace', ['auth_bearer' => $session['token']]);
        self::assertResponseStatusCodeSame(200);

        $client->request('POST', $endpoint . '/finish');
        self::assertResponseStatusCodeSame(401);
    }

    /** @dataProvider providers */
    public function testExistingAccountRequiresAnAuthenticatedLink(string $provider): void
    {
        $client = self::createClient();
        $client->getKernelBrowser()->disableReboot();
        $email = 'existing-' . $provider . '-' . bin2hex(random_bytes(6)) . '@example.com';
        $password = 'Lokale Testpassphrase 125';
        $client->request('POST', '/api/account/register', [
            'json' => [
                'firstName' => 'Kai',
                'lastName' => 'Test',
                'email' => $email,
                'plainPassword' => ['first' => $password, 'second' => $password],
            ]
        ]);
        self::assertResponseStatusCodeSame(201);
        $identity = ['sub' => bin2hex(random_bytes(24)), 'email' => $email, 'email_verified' => true];
        $this->mockProvider($provider, $identity);
        $endpoint = '/api/auth/' . $provider;
        $login = '/login?' . $provider . '=';

        $start = $client->request('GET', $endpoint . '/start');
        parse_str((string) parse_url($start->getHeaders(false)['location'][0], PHP_URL_QUERY), $params);
        $callback = $client->request('GET', $endpoint . '/callback?code=test&state=' . $params['state']);
        self::assertSame($login . 'link_required', $callback->getHeaders(false)['location'][0]);
        $client->request('POST', $endpoint . '/finish');
        self::assertResponseStatusCodeSame(401);

        $client->request('POST', $endpoint . '/link');
        self::assertResponseStatusCodeSame(401);

        $credentials = $client->request('POST', '/api/login_check', ['json' => ['email' => $email, 'password' => $password]])->toArray();
        $account = ['auth_bearer' => $credentials['token']];

        $link = $client->request('POST', $endpoint . '/link', $account)->toArray();
        parse_str((string) parse_url($link['url'], PHP_URL_QUERY), $params);
        $failedLink = $client->request('GET', $endpoint . '/callback?state=' . $params['state']);
        self::assertSame('/profil?' . $provider . '=failed', $failedLink->getHeaders(false)['location'][0]);

        $link = $client->request('POST', $endpoint . '/link', $account)->toArray();
        parse_str((string) parse_url($link['url'], PHP_URL_QUERY), $params);
        $callback = $client->request('GET', $endpoint . '/callback?code=test&state=' . $params['state']);
        self::assertSame('/profil?' . $provider . '=linked', $callback->getHeaders(false)['location'][0]);
        $client->request('POST', $endpoint . '/finish');
        self::assertResponseStatusCodeSame(401);

        $start = $client->request('GET', $endpoint . '/start');
        parse_str((string) parse_url($start->getHeaders(false)['location'][0], PHP_URL_QUERY), $params);
        $callback = $client->request('GET', $endpoint . '/callback?code=test&state=' . $params['state']);
        self::assertSame($login . 'complete', $callback->getHeaders(false)['location'][0]);
        $session = $client->request('POST', $endpoint . '/finish')->toArray();
        self::assertArrayHasKey('refresh_token', $session);
    }

    /** @return iterable<string, array{string, string}> */
    public static function providers(): iterable
    {
        yield 'Google' => ['google', 'https://accounts.google.com/'];
        yield 'Kaderblick' => ['kaderblick', 'https://kaderblick.de/trainingsmanager-anmeldung'];
    }

    /** @param array<string, mixed> $identity */
    private function mockProvider(string $provider, array $identity): void
    {
        $remote = new MockHttpClient(static function (string $method, string $url) use ($identity, $provider): MockResponse {
            if ($provider === 'kaderblick') {
                self::assertSame('POST', $method);
                self::assertSame('https://api.kaderblick.de/api/auth/trainingsmanager/exchange', $url);
            }

            if ($url === 'https://oauth2.googleapis.com/token') {
                return new MockResponse('{"access_token":"google-test-token"}');
            }

            return new MockResponse(json_encode($identity, JSON_THROW_ON_ERROR));
        });

        if ($provider === 'google') {
            self::getContainer()->set(GoogleSignInClient::class, new GoogleSignInClient(
                $remote,
                'test-client',
                'test-secret',
                'https://trainingsmanager.org/api/auth/google/callback'
            ));
        } else {
            self::getContainer()->set(KaderblickSignInClient::class, new KaderblickSignInClient($remote, true));
        }
    }
}
