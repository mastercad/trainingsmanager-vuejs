<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller;

use ApiPlatform\Symfony\Bundle\Test\ApiTestCase;

use function bin2hex;
use function random_bytes;

final class TrainingWorkspaceTimingTest extends ApiTestCase
{
    public function testPersistedIntervalKeepsTimeAndDistanceAfterReloadAndCorrection(): void
    {
        $client = self::createClient();
        $email = 'interval-' . bin2hex(random_bytes(6)) . '@example.com';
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
        $options = ['auth_bearer' => $auth['token']];
        $catalogue = $client->request('GET', '/api/training-workspace/catalog', $options)->toArray();

        $item = [
            'id' => $catalogue[0]['id'],
            'name' => $catalogue[0]['name'],
            'sets' => 2,
            'reps' => null,
            'duration' => 35,
            'distance' => 100,
            'measurement' => 'cardio',
            'weight' => 0,
            'rest' => 30,
        ];
        $document = [
            'plan' => ['name' => 'Intervalle', 'items' => [$item]],
            'programs' => [],
            'activeProgramId' => null,
            'weeklyGoal' => 0,
            'history' => [],
            'session' => [
                'name' => 'Intervalle',
                'items' => [$item],
                'startedAt' => 1700000000000,
                'restUntil' => null,
                'skipped' => [],
                'logs' => [
                    [
                        'slot' => '0:1',
                        'reps' => null,
                        'duration' => 32,
                        'distance' => 95.5,
                        'weight' => 0,
                        'treadmillPhases' => [['at' => 0, 'speed' => 3.5, 'incline' => 0], ['at' => 20, 'speed' => 4, 'incline' => 2]],
                    ]
                ],
            ],
        ];

        $client->request('PUT', '/api/training-workspace', $options + ['json' => ['revision' => 0, 'document' => $document]]);
        self::assertResponseStatusCodeSame(200);

        $saved = $client->request('GET', '/api/training-workspace', $options)->toArray();
        self::assertNull($saved['document']['plan']['items'][0]['reps']);
        self::assertSame(35, $saved['document']['plan']['items'][0]['duration']);
        self::assertSame(32, $saved['document']['session']['logs'][0]['duration']);
        self::assertSame(95.5, $saved['document']['session']['logs'][0]['distance']);

        self::assertSame($document['session']['logs'][0]['treadmillPhases'], $saved['document']['session']['logs'][0]['treadmillPhases']);
        $saved['document']['session']['logs'][0]['treadmillPhases'][1]['incline'] = 1;
        $saved['document']['session']['logs'][0]['duration'] = 33;
        $saved['document']['session']['logs'][0]['distance'] = null;
        $client->request('PUT', '/api/training-workspace', $options + ['json' => $saved]);
        self::assertResponseStatusCodeSame(200);

        $corrected = $client->request('GET', '/api/training-workspace', $options)->toArray()['document']['session']['logs'][0];
        self::assertSame(33, $corrected['duration']);
        self::assertNull($corrected['distance']);
        self::assertSame(1, $corrected['treadmillPhases'][1]['incline']);
    }
}
