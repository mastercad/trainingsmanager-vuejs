<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller;

use ApiPlatform\Symfony\Bundle\Test\ApiTestCase;

use function bin2hex;
use function hash;
use function http_build_query;
use function random_bytes;

final class KaderblickExportTest extends ApiTestCase
{
    public function testTokenIsReadOnlyAndRevocable(): void
    {
        $client = self::createClient();
        $email = 'sharing-' . bin2hex(random_bytes(6)) . '@example.com';
        $password = 'Lange Beispiel-Passphrase 123';
        $client->request('POST', '/api/account/register', [
            'json' => [
                'firstName' => 'Tina',
                'lastName' => 'Beispiel',
                'email' => $email,
                'plainPassword' => ['first' => $password, 'second' => $password],
            ]
        ]);
        self::assertResponseStatusCodeSame(201);
        $auth = $client->request('POST', '/api/login_check', ['json' => ['email' => $email, 'password' => $password]])->toArray();
        $account = ['auth_bearer' => $auth['token']];
        $profile = '/api/account/kaderblick-token';
        $export = '/api/integrations/kaderblick/v1/training';
        self::assertSame(['tokens' => []], $client->request('GET', $profile, $account)->toArray());
        $created = $client->request('POST', $profile, $account + ['json' => ['label' => 'Vereins-App']])->toArray();
        self::assertResponseStatusCodeSame(201);
        $guest = ['auth_bearer' => $created['token']];
        $result = $client->request('GET', $export, $guest)->toArray();
        self::assertSame(1, $result['version']);
        self::assertSame([], $result['activities']);
        $exercise = $client->request('GET', '/api/training-workspace/catalog', $account)->toArray()[0];
        $saved = $client->request('GET', '/api/training-workspace', $account)->toArray();
        $saved['document']['history'] = [
            [
                'name' => 'Private Notiz im Namen',
                'items' => [['id' => $exercise['id'], 'name' => $exercise['name'], 'sets' => 1, 'reps' => 8, 'weight' => 20, 'rest' => 30]],
                'startedAt' => 1760000000000,
                'finishedAt' => 1760000060000,
                'incomplete' => false,
                'skipped' => [],
                'logs' => [
                    [
                        'slot' => '0:1',
                        'reps' => 8,
                        'weight' => 20,
                        'analysis' => ['kind' => 'strength', 'execution' => 'Private Ausführungsnotiz', 'restBefore' => 43, 'reserve' => 2]
                    ]
                ],
            ]
        ];
        $saved['document']['history'][] = [
            'name' => 'Laufband',
            'items' => [['id' => $exercise['id'], 'name' => $exercise['name'], 'sets' => 1, 'duration' => 60, 'measurement' => 'cardio', 'weight' => 0, 'rest' => 30]],
            'startedAt' => 1759999900000,
            'finishedAt' => 1759999960000,
            'incomplete' => false,
            'skipped' => [],
            'logs' => [
                [
                    'slot' => '0:1',
                    'duration' => 60,
                    'weight' => 0,
                    'analysis' => ['kind' => 'cardio', 'discipline' => 'run'],
                    'treadmillPhases' => [['at' => 0, 'speed' => 6, 'incline' => 2, 'privateNote' => 'Privat']],
                ]
            ],
        ];
        $client->request('PUT', '/api/training-workspace', $account + ['json' => $saved]);
        self::assertResponseStatusCodeSame(200);
        $result = $client->request('GET', $export, $guest)->toArray();
        $observation = $result['activities'][0]['observations'][0];
        self::assertSame(43, $observation['sets'][0]['restBefore']);
        self::assertSame(8, $observation['sets'][0]['repetitions']);
        self::assertArrayNotHasKey('sessionName', $observation);
        self::assertArrayNotHasKey('context', $observation['sets'][0]);
        self::assertSame([['at' => 0, 'speed' => 6, 'incline' => 2]], $result['activities'][0]['observations'][1]['sets'][0]['treadmillPhases']);

        $tokens = $client->request('GET', $profile, $account)->toArray()['tokens'];
        self::assertSame('Vereins-App', $tokens[0]['label']);
        self::assertIsInt($tokens[0]['lastUsedAt']);
        self::assertArrayNotHasKey('token', $tokens[0]);
        $client->request('GET', '/api/training-workspace', $guest);
        self::assertResponseStatusCodeSame(401);

        $verifier = bin2hex(random_bytes(32));
        $request = ['challenge' => hash('sha256', $verifier), 'state' => bin2hex(random_bytes(32))];
        $client->request('POST', '/api/account/kaderblick-authorize', $account + [
            'json' => $request + ['origin' => 'https://kaderblick.de.example.com'],
        ]);
        self::assertResponseStatusCodeSame(422);
        $grant = $client->request('POST', '/api/account/kaderblick-authorize', $account + [
            'json' => $request + ['origin' => 'https://staging.kaderblick.de'],
        ])->toArray();
        self::assertSame('https://staging.kaderblick.de/trainingsmanager-verbindung?' . http_build_query([
            'code' => $grant['code'],
            'state' => $request['state'],
        ]), $grant['redirectUrl']);
        $exchange = '/api/integrations/kaderblick/v1/exchange';
        $client->request('POST', $exchange, ['json' => ['code' => $grant['code'], 'verifier' => bin2hex(random_bytes(32))]]);
        self::assertResponseStatusCodeSame(401);
        $exchanged = $client->request('POST', $exchange, ['json' => ['code' => $grant['code'], 'verifier' => $verifier]])->toArray();
        self::assertResponseStatusCodeSame(201);
        $client->request('POST', $exchange, ['json' => ['code' => $grant['code'], 'verifier' => $verifier]]);
        self::assertResponseStatusCodeSame(401);

        $client->request('DELETE', $profile . '/' . $tokens[0]['id'], $account);
        self::assertResponseStatusCodeSame(204);
        $client->request('GET', $export, $guest);
        self::assertResponseStatusCodeSame(401);
        $client->request('GET', $export, ['auth_bearer' => $exchanged['token']]);
        self::assertResponseStatusCodeSame(200);
        $remaining = $client->request('GET', $profile, $account)->toArray()['tokens'];
        self::assertCount(1, $remaining);
        self::assertSame('kaderblick', $remaining[0]['application']);
    }
}
