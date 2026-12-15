<?php

declare(strict_types=1);

namespace App\Tests\Unit\Fixtures;

use App\DataFixtures\ExerciseCatalogData;
use App\DataFixtures\TrainingCatalogData;
use PHPUnit\Framework\TestCase;
use Symfony\Component\String\Slugger\AsciiSlugger;

use function array_column;
use function array_diff;
use function array_keys;
use function array_map;
use function array_merge;
use function array_unique;
use function array_values;
use function count;

final class TrainingCatalogDataTest extends TestCase
{
    public function testExerciseReferencesResolve(): void
    {
        $devices = array_merge(...array_values(array_map('array_keys', TrainingCatalogData::DEVICE_GROUPS)));
        $exercises = array_merge(...array_values(ExerciseCatalogData::EXERCISES));

        foreach ($exercises as [$name, $types, $equipment, $instructions, $notes]) {
            self::assertNotEmpty($name);
            self::assertNotEmpty($types, $name);
            self::assertNotEmpty($instructions, $name);
            self::assertNotEmpty($notes, $name);
            self::assertSame([], array_diff($types, TrainingCatalogData::EXERCISE_TYPES), $name);
            self::assertSame([], array_diff($equipment, $devices), $name);
        }
    }

    public function testCatalogSlugsAreUniqueAndDeviceOptionsReferToDefinitions(): void
    {
        $slugger = new AsciiSlugger('de');
        $exerciseNames = array_column(array_merge(...array_values(ExerciseCatalogData::EXERCISES)), 0);
        $deviceNames = [];
        foreach (TrainingCatalogData::DEVICE_GROUPS as $members) {
            foreach ($members as $device => $options) {
                $deviceNames[] = $device;
                self::assertNotEmpty($options, $device);
                self::assertSame([], array_diff(array_keys($options), array_keys(TrainingCatalogData::DEVICE_OPTIONS)), $device);
            }
        }

        foreach ([$exerciseNames, $deviceNames, array_keys(TrainingCatalogData::MUSCLE_GROUPS), array_keys(TrainingCatalogData::DEVICE_GROUPS)] as $names) {
            $slugs = array_map(static fn (string $name): string => $slugger->slug($name)->lower()->toString(), $names);
            self::assertCount(count($names), array_unique($slugs));
        }
    }
}
