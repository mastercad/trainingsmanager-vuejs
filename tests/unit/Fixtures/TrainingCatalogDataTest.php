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
}
