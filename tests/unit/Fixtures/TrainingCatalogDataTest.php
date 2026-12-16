<?php

declare(strict_types=1);

namespace App\Tests\Unit\Fixtures;

use PHPUnit\Framework\TestCase;

use function array_column;
use function array_filter;
use function array_unique;
use function count;
use function dirname;
use function file_get_contents;
use function json_decode;

use const JSON_THROW_ON_ERROR;

final class TrainingCatalogDataTest extends TestCase
{
    public function testTheShippedCatalogueContainsAllLocalExercisesAndTheirImages(): void
    {
        $root = dirname(__DIR__, 3);
        $catalogue = json_decode(file_get_contents($root . '/src/DataFixtures/training-catalogue.json'), true, flags: JSON_THROW_ON_ERROR);

        self::assertCount(166, $catalogue['exercises']);
        $published = array_filter($catalogue['exercises'], static fn (array $exercise): bool => (bool) $exercise['catalog_selectable']);
        self::assertCount(158, $published);
        foreach (['exercises', 'devices', 'muscles', 'muscle_groups', 'device_groups'] as $table) {
            self::assertCount(count($catalogue[$table]), array_unique(array_column($catalogue[$table], 'seo_link')));
        }

        foreach ($published as $exercise) {
            self::assertNotEmpty($exercise['name']);
            self::assertFileExists($root . '/public' . $exercise['preview_picture_path']);
        }
    }

    public function testPublishedExercisesHaveGoalSpecificPrescriptions(): void
    {
        $root = dirname(__DIR__, 3);
        $catalogue = json_decode(file_get_contents($root . '/src/DataFixtures/training-catalogue.json'), true, flags: JSON_THROW_ON_ERROR);
        $presets = json_decode(file_get_contents($root . '/src/DataFixtures/training-prescriptions.json'), true, flags: JSON_THROW_ON_ERROR);
        $published = array_filter($catalogue['exercises'], static fn (array $exercise): bool => (bool) $exercise['catalog_selectable']);
        self::assertCount(count($published), $presets);
        foreach ($published as $exercise) {
            $slug = $exercise['seo_link'];
            self::assertArrayHasKey($slug, $presets);
            self::assertArrayHasKey('default', $presets[$slug]);
            foreach ($presets[$slug] as $goal => $preset) {
                self::assertNotEmpty($preset['label'], $slug . ' / ' . $goal);
                self::assertGreaterThan(0, $preset['sets']);
                self::assertGreaterThanOrEqual(0, $preset['rest']);
                self::assertTrue(isset($preset['reps']) !== isset($preset['duration']));
            }
        }

        self::assertSame(900, $presets['gehen-am-laufband']['activity']['duration']);
        self::assertSame(1800, $presets['gehen-am-laufband']['endurance']['duration']);
        self::assertSame(30, $presets['wadendehnung-an-der-wand']['stretch']['duration']);
        self::assertNotSame($presets['bankdruecken-mit-langhantel']['strength']['reps'], $presets['bankdruecken-mit-langhantel']['hypertrophy']['reps']);
    }
}
