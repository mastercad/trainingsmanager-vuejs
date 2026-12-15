<?php

declare(strict_types=1);

namespace App\Tests\Unit\Fixtures;

use App\DataFixtures\ExerciseLoadCatalog;
use App\DataFixtures\TrainingCatalogData;
use PHPUnit\Framework\TestCase;

use function array_fill_keys;

final class ExerciseLoadCatalogTest extends TestCase
{
    public function testLoadProfilesUseCanonicalMusclesAndExistingScale(): void
    {
        $names = [];
        foreach (TrainingCatalogData::MUSCLE_GROUPS as [, $muscles]) {
            $names += array_fill_keys($muscles, true);
        }

        foreach (ExerciseLoadCatalog::entries() as $slug => $entry) {
            self::assertMatchesRegularExpression('/\A[a-z0-9-]+\z/', $slug);
            foreach ($entry['muscles'] as $name => $weight) {
                self::assertArrayHasKey($name, $names, $slug);
                self::assertContains($weight, [2, 3, 5], $slug . ' / ' . $name);
            }
        }
    }

    public function testPushAndPullExamplesHaveDistinctMajorMuscles(): void
    {
        $catalog = ExerciseLoadCatalog::entries();
        $push = $catalog['liegestuetz'];
        $pull = $catalog['kabelrudern-sitzend'];
        self::assertSame('horizontal-push', $push['movement']);
        self::assertSame('horizontal-pull', $pull['movement']);
        self::assertSame(5, $push['muscles']['Pectoralis major']);
        self::assertSame(5, $pull['muscles']['Latissimus dorsi']);
        self::assertArrayNotHasKey('second_exercise', $catalog);
    }
}
