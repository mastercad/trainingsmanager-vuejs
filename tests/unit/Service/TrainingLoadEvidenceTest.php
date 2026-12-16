<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Service\TrainingLoadEvidence;
use PHPUnit\Framework\TestCase;

final class TrainingLoadEvidenceTest extends TestCase
{
    public function testSeparatesMeasuredLoadAndCadenceFromDeviceSetup(): void
    {
        $exercise = ['id' => 'catalog-4', 'name' => 'Beispielübung', 'sets' => 1];
        $fields = [
            ['id' => '1:1', 'name' => 'Last pro Hantel', 'measurement' => ['role' => 'load']],
            ['id' => '1:2', 'name' => 'Frequenz', 'measurement' => ['role' => 'outcome']],
            ['id' => '1:3', 'name' => 'Neigung', 'measurement' => []],
        ];
        $report = (new TrainingLoadEvidence())->summarize([
            [
                'name' => 'Einheit',
                'finishedAt' => 1760000120000,
                'items' => [$exercise],
                'logs' => [['slot' => '0:1', 'reps' => 8, 'weight' => 20, 'deviceMeasurements' => ['1:1' => 22, '1:2' => 120, '1:3' => 4]]],
            ]
        ], [$exercise + ['deviceSettings' => $fields]], []);
        $set = $report['activities'][0]['latest']['sets'][0];
        self::assertSame(['id' => '1:1', 'label' => 'Last pro Hantel', 'value' => 22], $set['deviceLoad']);
        self::assertSame(['1:3' => 4], $set['deviceConditions']);
        self::assertSame(20, $set['weight']);
    }

    public function testRetainsDeviceReportedSpeedAsItsOwnMeasurement(): void
    {
        $exercise = ['id' => 'catalog-4', 'name' => 'Radfahren', 'sets' => 1];
        $fields = [
            ['id' => '1:1', 'name' => 'Geschwindigkeit (km/h)', 'measurement' => ['role' => 'pace']],
            ['id' => '1:2', 'name' => 'Widerstand', 'measurement' => []],
        ];
        $session = [
            'name' => 'Einheit',
            'finishedAt' => 1760000120000,
            'items' => [$exercise],
            'logs' => [['slot' => '0:1', 'duration' => 600, 'deviceMeasurements' => ['1:1' => 24, '1:2' => 5]]],
        ];
        $report = (new TrainingLoadEvidence())->summarize([$session], [$exercise + ['deviceSettings' => $fields]], []);
        $set = $report['activities'][0]['latest']['sets'][0];
        self::assertSame(['id' => '1:1', 'value' => 24], $set['devicePace']);
        self::assertSame(['1:2' => 5], $set['deviceConditions']);
        self::assertNull($set['metres']);
    }

    public function testSeparatesActualWorkloadFromPlansAndRequiresAttributableFeedback(): void
    {
        $exercise = ['id' => 'catalog-1', 'name' => 'Gehen', 'sets' => 2, 'duration' => 180];
        $squat = ['id' => 'catalog-2', 'name' => 'Kniebeuge', 'sets' => 1, 'reps' => 8, 'weight' => 0];
        $history = [
            [
                'name' => 'Einheit',
                'startedAt' => 1760000000000,
                'finishedAt' => 1760000120000,
                'items' => [$exercise, $squat],
                'feedback' => 'hard',
                'logs' => [
                    ['slot' => '0:1', 'duration' => 120, 'effort' => 6, 'analysis' => ['execution' => 'Ebene Halle', 'response' => 'manageable']],
                    ['slot' => '1:1', 'reps' => 8, 'weight' => 0],
                ],
            ],
            [
                'name' => 'Einheit',
                'startedAt' => 1760086400000,
                'finishedAt' => 1760086520000,
                'items' => [$exercise, $squat],
                'feedback' => 'unsure',
                'feedbackExercise' => 'catalog-2',
                'logs' => [['slot' => '0:1', 'duration' => 150]],
            ],
        ];

        $report = (new TrainingLoadEvidence())->summarize($history, [
            ['id' => 'catalog-1', 'movementLabel' => 'Gehen', 'style' => 'Ausdauer'],
            ['id' => 'catalog-2', 'movementLabel' => 'Kniebeuge', 'style' => 'Eigengewicht'],
        ], []);

        self::assertCount(2, $report['activities']);
        self::assertSame('catalog-1', $report['activities'][0]['exerciseId']);
        self::assertSame(150, $report['activities'][0]['latest']['seconds']);
        self::assertNull($report['activities'][0]['latest']['response']);
        self::assertSame('manageable', $report['activities'][0]['observations'][1]['response']);
        self::assertSame(1, $report['activities'][0]['observations'][1]['recordedSets']);
        self::assertSame(2, $report['activities'][0]['observations'][1]['plannedSets']);
        self::assertNull($report['activities'][1]['latest']['response']);
        self::assertSame('unsure', $report['activities'][1]['latest']['practiceNote']);
        self::assertSame(0, $report['activities'][1]['observations'][1]['sets'][0]['weight']);
    }

    public function testComparesOnlyEarlierFullyRecordedWorkWithMatchingDoseAndSetup(): void
    {
        $exercise = ['id' => 'catalog-31', 'name' => 'Aufsteigen', 'sets' => 1];
        $workout = static fn (int $at, int $reps, string|null $context, string $response): array => [
            'name' => 'Alltagstraining',
            'finishedAt' => $at,
            'items' => [$exercise],
            'logs' => [
                [
                    'slot' => '0:1',
                    'reps' => $reps,
                    'weight' => 0,
                    'analysis' => ['execution' => $context, 'response' => $response],
                ]
            ],
        ];

        $report = (new TrainingLoadEvidence())->summarize([
            $workout(1, 6, 'Stufe 20 cm', 'difficult'),
            $workout(2, 8, 'Stufe 20 cm', 'difficult'),
            $workout(3, 6, 'Stufe 30 cm', 'difficult'),
            $workout(4, 6, null, 'difficult'),
            $workout(5, 6, 'Stufe 20 cm', 'manageable'),
        ], [], []);

        self::assertSame([
            [
                'at' => 1,
                'recordedSets' => 1,
                'response' => 'difficult',
                'responsesRecorded' => 1,
                'mixedResponses' => false,
            ]
        ], $report['activities'][0]['comparableObservations']);
    }

    public function testKeepsSetOrderAndPlanContextWhenAnExerciseChangesPosition(): void
    {
        $exercise = ['id' => 'catalog-31', 'name' => 'Aufsteigen', 'sets' => 2, 'rest' => 90];
        $other = ['id' => 'catalog-32', 'name' => 'Rudern', 'sets' => 1, 'rest' => 60];
        $set = static fn (string $slot, int $weight): array => [
            'slot' => $slot,
            'reps' => 6,
            'weight' => $weight,
            'analysis' => ['execution' => 'Gleicher Aufbau'],
        ];
        $older = [
            'name' => 'Ganzkörper',
            'programId' => 'old-plan',
            'scheduledFor' => '2026-12-01',
            'finishedAt' => 1,
            'items' => [$exercise, $other],
            'logs' => [$set('1:1', 42), $set('0:2', 10), $set('0:1', 5)],
        ];
        $newer = [
            'name' => 'Split',
            'programName' => 'Neuer Plan',
            'finishedAt' => 3,
            'items' => [$other, $exercise],
            'logs' => [$set('1:2', 10), $set('0:1', 44), $set('1:1', 5)],
        ];
        $changedRest = $older;
        $changedRest['finishedAt'] = 2;
        $changedRest['items'][0]['rest'] = 30;

        $report = (new TrainingLoadEvidence())->summarize([$older, $newer, $changedRest], [], [
            ['from' => '2026-12-01', 'programId' => 'old-plan', 'programName' => 'Alter Kalenderplan'],
        ]);

        self::assertSame(3, $report['unitsWithMeasurements']);
        $activity = $report['activities'][1];
        self::assertSame('catalog-31', $activity['exerciseId']);
        self::assertSame('Neuer Plan', $activity['observations'][0]['planName']);
        self::assertSame('Alter Kalenderplan', $activity['observations'][2]['planName']);
        self::assertSame(30, $activity['observations'][1]['plannedRestSeconds']);
        self::assertSame(90, $activity['latestMeasured']['plannedRestSeconds']);
        self::assertSame(5, $activity['latestMeasured']['sets'][0]['weight']);
        self::assertSame(10, $activity['latestMeasured']['sets'][1]['weight']);
        self::assertCount(1, $activity['comparableObservations']);
        self::assertSame(1, $activity['comparableObservations'][0]['at']);
    }
}
