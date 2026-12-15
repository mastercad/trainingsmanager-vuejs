<?php

declare(strict_types=1);

namespace App\Tests\Unit\Controller;

use App\Controller\TrainingWorkspaceController;
use App\Entity\Users;
use App\Repository\TrainingWorkspaceRepository;
use Doctrine\DBAL\Connection;
use PHPUnit\Framework\TestCase;
use Ramsey\Uuid\Uuid;
use Symfony\Component\HttpFoundation\Request;

use function json_encode;

use const JSON_THROW_ON_ERROR;

final class TrainingWorkspaceControllerTest extends TestCase
{
    /**
     * @param array<string, mixed> $changes
     *
     * @dataProvider invalidDocuments
     */
    public function testRejectsInvalidWorkspaceBeforeAnyDatabaseWrite(array $changes): void
    {
        $database = $this->createMock(Connection::class);
        $database->expects(self::never())->method('transactional');
        $controller = new TrainingWorkspaceController(new TrainingWorkspaceRepository($database));
        $user = (new Users())->setId(Uuid::uuid4());

        $document = $changes + [
            'plan' => ['name' => 'Freies Training', 'items' => []],
            'programs' => [],
            'session' => null,
            'history' => [],
            'activeProgramId' => null,
            'weeklyGoal' => 0,
        ];
        $request = new Request(content: json_encode(['revision' => 0, 'document' => $document], JSON_THROW_ON_ERROR));

        self::assertSame(422, $controller->write($request, $user)->getStatusCode());
    }

    public function testDurationBasedWorkoutReachesPersistenceWithNoRepetitionCount(): void
    {
        $database = $this->createMock(Connection::class);
        $database->expects(self::once())->method('transactional')->willReturn(true);
        $controller = new TrainingWorkspaceController(new TrainingWorkspaceRepository($database));
        $user = (new Users())->setId(Uuid::uuid4())->setFirstName('Test');
        $item = ['id' => 'catalog-1', 'name' => 'Air Bike', 'sets' => 2, 'reps' => null, 'duration' => 30, 'distance' => null, 'weight' => 0, 'rest' => 60];
        $document = [
            'plan' => ['name' => 'Freies Training', 'items' => [$item]],
            'programs' => [],
            'history' => [],
            'activeProgramId' => null,
            'weeklyGoal' => 0,
            'session' => [
                'name' => 'Einheit',
                'startedAt' => 1000,
                'skipped' => [],
                'items' => [$item],
                'logs' => [['slot' => '0:1', 'reps' => null, 'duration' => 24, 'distance' => 75, 'weight' => 0]],
            ],
        ];

        $request = new Request(content: json_encode(['revision' => 0, 'document' => $document], JSON_THROW_ON_ERROR));
        self::assertSame(200, $controller->write($request, $user)->getStatusCode());
    }

    public function testValidBlockAndScheduledWorkoutReachPersistence(): void
    {
        $database = $this->createMock(Connection::class);
        $database->expects(self::once())->method('transactional')->willReturn(true);
        $controller = new TrainingWorkspaceController(new TrainingWorkspaceRepository($database));
        $user = (new Users())->setId(Uuid::uuid4())->setFirstName('Test');
        $item = ['id' => 'catalog-1', 'name' => 'Bankdrücken', 'sets' => 1, 'reps' => 5, 'weight' => 80, 'rest' => 0, 'trainingPurpose' => 'Drücken im kontrollierten Bewegungsumfang'];
        $unit = ['id' => 'unit', 'name' => 'Einheit', 'days' => [1], 'items' => [$item]];
        $document = [
            'plan' => ['name' => 'Freies Training', 'items' => []],
            'programs' => [
                [
                    'id' => 'plan',
                    'name' => 'Kraftblock',
                    'objective' => 'Kontrolliert drücken',
                    'type' => 'standard',
                    'units' => [$unit],
                    'block' => ['start' => '2026-02-02', 'weeks' => [['units' => [$unit]], ['units' => [$unit]]]],
                ]
            ],
            'history' => [],
            'activeProgramId' => 'plan',
            'weeklyGoal' => 0,
            'performanceGoals' => [
                [
                    'id' => 'test-kraft',
                    'discipline' => 'strength',
                    'metric' => 'reps',
                    'name' => 'Gültige Wiederholungen',
                    'protocol' => 'Gleiche Ausführung und Zusatzlast',
                    'tolerance' => null,
                    'target' => null,
                    'records' => [],
                    'programId' => 'plan',
                    'programName' => 'Kraftblock',
                    'programObjective' => 'Kontrolliert drücken',
                ]
            ],
            'session' => $unit + [
                'startedAt' => 1000,
                'skipped' => [],
                'logs' => [],
                'programId' => 'plan',
                'programName' => 'Kraftblock',
                'programObjective' => 'Kontrolliert drücken',
                'unitId' => 'unit',
                'blockStart' => '2026-02-02',
                'scheduledFor' => '2026-02-09',
                'plannedItems' => [$item],
            ],
        ];

        $request = new Request(content: json_encode(['revision' => 0, 'document' => $document], JSON_THROW_ON_ERROR));
        self::assertSame(200, $controller->write($request, $user)->getStatusCode());
    }

    public function testNamedBeginnerGoalAndFirstReferenceWithoutThresholdReachPersistence(): void
    {
        $database = $this->createMock(Connection::class);
        $database->expects(self::once())->method('transactional')->willReturn(true);
        $controller = new TrainingWorkspaceController(new TrainingWorkspaceRepository($database));
        $user = (new Users())->setId(Uuid::uuid4())->setFirstName('Test');

        $document = [
            'plan' => ['name' => 'Freies Training', 'items' => []],
            'programs' => [],
            'session' => null,
            'history' => [],
            'activeProgramId' => null,
            'weeklyGoal' => 0,
            'guidance' => [
                'goal' => 'custom',
                'objective' => 'Beweglich für mein Hobby bleiben',
                'focus' => 'stretch',
                'minutes' => 10,
                'equipment' => [],
                'experience' => 'first',
            ],
            'performanceGoals' => [
                [
                    'id' => 'weight',
                    'discipline' => 'wellbeing',
                    'metric' => 'bodyWeight',
                    'name' => 'Körpergewicht beobachten',
                    'protocol' => 'Gleiche Messbedingungen',
                    'tolerance' => null,
                    'target' => null,
                    'records' => [],
                ]
            ],
        ];

        $request = new Request(content: json_encode(['revision' => 0, 'document' => $document], JSON_THROW_ON_ERROR));
        self::assertSame(200, $controller->write($request, $user)->getStatusCode());
    }

    /** @return iterable<string, array{array<string, mixed>}> */
    public static function invalidDocuments(): iterable
    {
        $unit = [
            'id' => 'unit',
            'name' => 'Einheit',
            'days' => [1],
            'items' => [
                ['id' => 'catalog-1', 'name' => 'Bankdrücken', 'sets' => 1, 'reps' => 5, 'weight' => 80, 'rest' => 0],
            ]
        ];
        $program = ['id' => 'plan', 'name' => 'Kraftblock', 'type' => 'standard', 'units' => [$unit]];
        foreach (
            [
                'invalid block date' => ['start' => '2026-02-31', 'weeks' => [['units' => [$unit]], ['units' => [$unit]]]],
                'single block week' => ['start' => '2026-02-02', 'weeks' => [['units' => [$unit]]]],
                'duplicate block unit' => ['start' => '2026-02-02', 'weeks' => [['units' => [$unit, $unit]], ['units' => [$unit]]]],
                'invalid block weeks' => ['start' => '2026-02-02', 'weeks' => 'week'],
            ] as $case => $block
        ) {
            yield $case => [['programs' => [$program + ['block' => $block]]]];
        }

        yield 'foreign active plan' => [['activeProgramId' => 'another-plan']];
        yield 'incorrect weekly goal' => [['weeklyGoal' => 9]];
        yield 'missing standard unit' => [['programs' => [['id' => 'plan', 'name' => 'Plan', 'type' => 'standard', 'units' => []]]]];
        yield 'out-of-range prescription' => [
            [
                'plan' => [
                    'name' => 'Einheit',
                    'items' => [
                        ['id' => 'catalog-1', 'name' => 'Übung', 'sets' => 31, 'reps' => 8, 'weight' => 20, 'rest' => 60],
                    ]
                ]
            ]
        ];

        foreach (
            [
                'duplicate treadmill offset' => [['at' => 0, 'speed' => 3], ['at' => 0, 'speed' => 4]],
                'treadmill change beyond end' => [['at' => 0, 'speed' => 3], ['at' => 24, 'speed' => 4]],
                'treadmill decimal text instead of number' => [['at' => 0, 'speed' => '3,5']],
            ] as $case => $phases
        ) {
            yield $case => [
                [
                    'session' => [
                        'name' => 'Einheit',
                        'startedAt' => 1000,
                        'skipped' => [],
                        'items' => [['id' => 'catalog-1', 'name' => 'Laufband', 'sets' => 1, 'reps' => null, 'duration' => 30, 'weight' => 0, 'rest' => 0]],
                        'logs' => [['slot' => '0:1', 'reps' => null, 'duration' => 24, 'weight' => 0, 'treadmillPhases' => $phases]],
                    ],
                ]
            ];
        }

        yield 'timed set with repetitions and no time' => [
            [
                'session' => [
                    'name' => 'Einheit',
                    'startedAt' => 1000,
                    'skipped' => [],
                    'items' => [['id' => 'catalog-1', 'name' => 'Air Bike', 'sets' => 2, 'reps' => null, 'duration' => 30, 'weight' => 0, 'rest' => 60]],
                    'logs' => [['slot' => '0:1', 'reps' => 8, 'weight' => 0]],
                ]
            ]
        ];

        yield 'duplicated set' => [
            [
                'session' => [
                    'name' => 'Einheit',
                    'startedAt' => 1000,
                    'skipped' => ['0:1'],
                    'items' => [['id' => 'catalog-1', 'name' => 'Übung', 'sets' => 2, 'reps' => 8, 'weight' => 20, 'rest' => 60]],
                    'logs' => [['slot' => '0:1', 'reps' => 8, 'weight' => 20]],
                ]
            ]
        ];
    }
}
