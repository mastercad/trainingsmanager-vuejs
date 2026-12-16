<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller;

use ApiPlatform\Symfony\Bundle\Test\ApiTestCase;

use function bin2hex;
use function random_bytes;
use function str_repeat;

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
        $reference = [
            'id' => 'initial-test',
            'date' => 1700000000000,
            'variant' => '',
            'conditions' => 'Ergometer A',
            'block' => 'Grundlagenblock',
            'observation' => 'Gleichmäßig gefahren',
            'effort' => 8,
            'recovery' => 4,
            'values' => ['power' => 280, 'bodyWeight' => 70, 'seconds' => 1200],
            'details' => ['route' => 'Ergometer A', 'profile' => 'Stufe 4'],
            'extras' => ['ascent' => 0],
            'sections' => [
                ['seconds' => 600, 'power' => 285, 'kind' => 'work', 'targetSeconds' => 600, 'targetMin' => 275, 'targetMax' => 290],
                ['seconds' => 60, 'power' => 0, 'kind' => 'recovery'],
                ['seconds' => 600, 'power' => 275, 'kind' => 'work', 'targetSeconds' => 600, 'targetMin' => 275, 'targetMax' => 290],
            ],
        ];
        $document = [
            'plan' => ['name' => 'Intervalle', 'items' => [$item]],
            'programs' => [],
            'activeProgramId' => null,
            'calendarVersions' => [
                [
                    'from' => '2023-11-14',
                    'programId' => 'historical-intervals',
                    'programName' => 'Intervalle',
                    'units' => [['id' => 'workout-a', 'name' => 'Ausdauer', 'days' => [1], 'items' => [$item]]],
                ],
                ['from' => '2023-11-16', 'programId' => null, 'units' => []],
            ],
            'performanceGoals' => [
                [
                    'id' => 'cycling-power',
                    'discipline' => 'cycle',
                    'metric' => 'relativePower',
                    'name' => 'Radtest',
                    'protocol' => 'Zwanzig Minuten auf demselben Ergometer',
                    'target' => 4,
                    'tolerance' => 0.1,
                    'zones' => ['metric' => 'power', 'limits' => [100, 140, 180, 220]],
                    'review' => [
                        'baselineId' => 'initial-test',
                        'focus' => 'cycle',
                        'from' => '2023-11-15',
                        'to' => '2023-11-29',
                        'target' => 80,
                        'observation' => 'Leistung sinkt im Schlussabschnitt.',
                        'change' => 'Gleichmäßiger beginnen.',
                        'zone' => 3,
                        'zoneSettings' => ['metric' => 'power', 'limits' => [100, 140, 180, 220]],
                    ],
                    'protocolVersions' => [
                        ['version' => 1, 'text' => 'Ein früherer Test', 'at' => null],
                        ['version' => 2, 'text' => 'Zwanzig Minuten auf demselben Ergometer', 'at' => 1699900000000],
                    ],
                    'checkIns' => [['date' => 1700000000000, 'status' => 'stopped']],
                    'records' => [
                        [
                            'protocolVersion' => 2,
                            'healthStatus' => 'clear',
                            'revisions' => [['at' => 1700003600000, 'snapshot' => $reference]]
                        ] + $reference,
                    ],
                    'sensorActivities' => [
                        [
                            'id' => str_repeat('a', 64),
                            'source' => 'tcx',
                            'name' => 'Radtest',
                            'samples' => [[1700000000000, 130, 170, null], [1700000001000, 135, 175, null]],
                            'pauses' => [],
                            'segments' => [
                                ['start' => 1700000000000, 'end' => 1700000001000, 'kind' => 'work', 'metric' => 'power', 'min' => 160, 'max' => 180],
                            ],
                        ],
                    ],
                ]
            ],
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
                        'analysis' => ['kind' => 'cardio', 'group' => 'cardio', 'discipline' => 'run', 'heartRate' => 130, 'ascent' => 0, 'execution' => 'Laufband A'],
                        'treadmillPhases' => [['at' => 0, 'speed' => 3.5, 'incline' => 0], ['at' => 20, 'speed' => 4, 'incline' => 2]],
                    ]
                ],
            ],
        ];

        $client->request('PUT', '/api/training-workspace', $options + ['json' => ['revision' => 0, 'document' => $document]]);
        self::assertResponseStatusCodeSame(200);

        $saved = $client->request('GET', '/api/training-workspace', $options)->toArray();
        self::assertEquals($document['calendarVersions'], $saved['document']['calendarVersions']);
        self::assertEquals($document['performanceGoals'], $saved['document']['performanceGoals']);
        self::assertNull($saved['document']['plan']['items'][0]['reps']);
        self::assertSame(35, $saved['document']['plan']['items'][0]['duration']);
        self::assertSame(32, $saved['document']['session']['logs'][0]['duration']);
        self::assertSame(95.5, $saved['document']['session']['logs'][0]['distance']);

        $invalid = $saved;
        $invalid['document']['session']['logs'][0]['deviceMeasurements'] = ['999999:999999' => 1];
        $client->request('PUT', '/api/training-workspace', $options + ['json' => $invalid]);
        self::assertResponseStatusCodeSame(422);

        self::assertSame($document['session']['logs'][0]['treadmillPhases'], $saved['document']['session']['logs'][0]['treadmillPhases']);
        self::assertEquals($document['session']['logs'][0]['analysis'], $saved['document']['session']['logs'][0]['analysis']);
        $saved['document']['session']['logs'][0]['analysis']['heartRate'] = 132;
        $saved['document']['session']['logs'][0]['treadmillPhases'][1]['incline'] = 1;
        $saved['document']['session']['logs'][0]['duration'] = 33;
        $saved['document']['session']['logs'][0]['distance'] = null;
        $second = $saved['document']['session']['logs'][0];
        $second['slot'] = '0:2';
        $second['analysis']['restBefore'] = 43;
        $saved['document']['session']['logs'][] = $second;
        $client->request('PUT', '/api/training-workspace', $options + ['json' => $saved]);
        self::assertResponseStatusCodeSame(200);

        $sensorPath = '/api/training-workspace/goals/cycling-power/sensors';
        $missingGoal = '/api/training-workspace/goals/unknown/sensors';
        $client->request('GET', $missingGoal, $options);
        self::assertResponseStatusCodeSame(404);
        $client->request('PUT', $missingGoal, $options + [
            'json' => [
                'revision' => str_repeat('a', 64),
                'updates' => [],
                'removed' => [str_repeat('a', 64)],
            ]
        ]);
        self::assertResponseStatusCodeSame(404);
        $sensors = $client->request('GET', $sensorPath, $options)->toArray();
        self::assertSame([], $sensors['activities']);
        $unknownRemoval = $client->request('PUT', $sensorPath, $options + [
            'json' => [
                'revision' => $sensors['revision'],
                'updates' => [],
                'removed' => [str_repeat('b', 64)],
            ]
        ])->toArray();
        self::assertSame($sensors['revision'], $unknownRemoval['revision']);
        $activity = $document['performanceGoals'][0]['sensorActivities'][0];
        $activity['samples'] = [];
        for ($index = 0; $index <= 20500; ++$index) {
            $activity['samples'][] = [1700000000000 + $index * 1000, 130, 170, null];
        }

        $write = ['revision' => $sensors['revision'], 'updates' => [$activity], 'removed' => []];
        $result = $client->request('PUT', $sensorPath, $options + ['json' => $write])->toArray();
        $imported = $client->request('GET', $sensorPath, $options)->toArray();
        self::assertCount(20501, $imported['activities'][0]['samples']);
        self::assertSame($result['revision'], $imported['revision']);
        $client->request('PUT', $sensorPath, $options + ['json' => $write]);
        self::assertResponseStatusCodeSame(409);
        $client->request('PUT', $sensorPath, $options + [
            'json' => [
                'revision' => $imported['revision'],
                'updates' => [],
                'removed' => [$activity['id']],
            ]
        ]);
        self::assertResponseIsSuccessful();
        $removed = $client->request('GET', $sensorPath, $options)->toArray();
        self::assertSame([], $removed['activities']);
        self::assertSame([$activity['id']], $removed['removed']);

        $logs = $client->request('GET', '/api/training-workspace', $options)->toArray()['document']['session']['logs'];
        $corrected = $logs[0];
        self::assertArrayNotHasKey('restBefore', $corrected['analysis']);
        self::assertSame(43, $logs[1]['analysis']['restBefore']);
        self::assertSame(33, $corrected['duration']);
        self::assertNull($corrected['distance']);
        self::assertSame(132, $corrected['analysis']['heartRate']);
        self::assertSame(1, $corrected['treadmillPhases'][1]['incline']);
    }

    public function testPlanObjectiveAndReferenceStayConnectedAfterReloadAndArchiving(): void
    {
        $client = self::createClient();
        $path = '/api/training-workspace/load-evidence';
        $client->request('GET', $path);
        self::assertResponseStatusCodeSame(401);
        $email = 'plan-link-' . bin2hex(random_bytes(6)) . '@example.com';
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
        $exercise = $client->request('GET', '/api/training-workspace/catalog', $options)->toArray()[0];
        $item = [
            'id' => $exercise['id'],
            'name' => $exercise['name'],
            'sets' => 1,
            'reps' => 5,
            'weight' => 0,
            'rest' => 30,
            'trainingPurpose' => 'Kontrollierte Ausführung wiederholen',
        ];
        $unit = ['id' => 'unit-a', 'name' => 'Erste Einheit', 'days' => [1], 'items' => [$item]];
        $nextUnit = $unit;
        $nextUnit['items'][0]['reps'] = 7;
        $nextUnit['items'][0]['trainingPurpose'] = 'Gleiche Ausführung mit anderer Vorgabe üben';
        $objective = 'Treppen im Alltag leichter bewältigen';
        $program = [
            'id' => 'plan-a',
            'name' => 'Mein Plan',
            'objective' => $objective,
            'type' => 'standard',
            'units' => [$unit],
            'block' => ['start' => '2023-11-13', 'weeks' => [['units' => [$unit]], ['units' => [$nextUnit]]]],
        ];
        $goal = [
            'id' => 'test-a',
            'programId' => 'plan-a',
            'programName' => 'Mein Plan',
            'programObjective' => $objective,
            'name' => 'Referenztest',
            'discipline' => 'strength',
            'metric' => 'reps',
            'protocol' => 'Gleiche Vorgabe',
            'tolerance' => null,
            'target' => null,
            'validForDays' => 14,
            'exerciseIds' => [$item['id']],
            'records' => [],
        ];
        $session = $unit + [
            'startedAt' => 1700000000000,
            'finishedAt' => 1700000060000,
            'programId' => 'plan-a',
            'programName' => 'Mein Plan',
            'programObjective' => $objective,
            'unitId' => 'unit-a',
            'blockStart' => '2023-11-13',
            'scheduledFor' => '2023-11-13',
            'plannedItems' => [$item],
            'incomplete' => false,
            'skipped' => [],
            'logs' => [
                [
                    'slot' => '0:1',
                    'name' => $item['name'],
                    'reps' => 5,
                    'weight' => 0,
                    'analysis' => ['kind' => 'strength', 'execution' => 'Gleiche Stufe', 'response' => 'manageable']
                ]
            ]
        ];
        $document = [
            'plan' => ['name' => 'Mein Training', 'items' => []],
            'programs' => [$program],
            'activeProgramId' => 'plan-a',
            'session' => null,
            'history' => [$session],
            'weeklyGoal' => 0,
            'performanceGoals' => [$goal],
        ];
        $client->request('PUT', '/api/training-workspace', $options + ['json' => ['revision' => 0, 'document' => $document]]);
        self::assertResponseStatusCodeSame(200);

        $saved = $client->request('GET', '/api/training-workspace', $options)->toArray();
        self::assertSame($objective, $saved['document']['programs'][0]['objective']);
        self::assertSame($item['trainingPurpose'], $saved['document']['programs'][0]['units'][0]['items'][0]['trainingPurpose']);
        self::assertEquals($program['block'], $saved['document']['programs'][0]['block']);
        self::assertSame('plan-a', $saved['document']['history'][0]['programId']);
        self::assertSame($objective, $saved['document']['history'][0]['programObjective']);
        self::assertSame('plan-a', $saved['document']['performanceGoals'][0]['programId']);
        self::assertSame(14, $saved['document']['performanceGoals'][0]['validForDays']);

        $report = $client->request('GET', $path, $options)->toArray();
        self::assertSame($item['id'], $report['activities'][0]['exerciseId']);
        self::assertSame(5, $report['activities'][0]['latestMeasured']['sets'][0]['repetitions']);
        self::assertSame('manageable', $report['activities'][0]['latestMeasured']['response']);
        self::assertSame([], $report['activities'][0]['comparableObservations']);

        $saved['document']['programs'] = [];
        $saved['document']['activeProgramId'] = null;
        $client->request('PUT', '/api/training-workspace', $options + ['json' => $saved]);
        self::assertResponseStatusCodeSame(200);

        $archived = $client->request('GET', '/api/training-workspace', $options)->toArray()['document'];
        self::assertSame([], $archived['programs']);
        self::assertSame($objective, $archived['history'][0]['programObjective']);
        self::assertSame('plan-a', $archived['performanceGoals'][0]['programId']);
    }
}
