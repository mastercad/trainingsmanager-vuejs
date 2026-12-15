<?php

declare(strict_types=1);

namespace App\Tests\Unit\Fixtures;

use App\DataFixtures\ExerciseCatalogData;
use PHPUnit\Framework\TestCase;

final class ExerciseCatalogIdentityTest extends TestCase
{
    public function testEquivalentSpellingsShareAnIdentityWhileVariantsDoNot(): void
    {
        self::assertSame(
            ExerciseCatalogData::identity('hackenschmidtkniebeuge'),
            ExerciseCatalogData::identity('Hackenschmidt-Kniebeuge'),
        );
        self::assertNotSame(
            ExerciseCatalogData::identity('liegestuetz-einarmig'),
            ExerciseCatalogData::identity('liegestuetz'),
        );
    }
}
