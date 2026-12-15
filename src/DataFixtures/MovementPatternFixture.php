<?php

declare(strict_types=1);

namespace App\DataFixtures;

use Doctrine\Bundle\FixturesBundle\Fixture;
use Doctrine\Bundle\FixturesBundle\FixtureGroupInterface;
use Doctrine\Common\DataFixtures\OrderedFixtureInterface;
use Doctrine\Persistence\ObjectManager;

final class MovementPatternFixture extends Fixture implements FixtureGroupInterface, OrderedFixtureInterface
{
    public function __construct(private readonly MovementPatternLoader $loader)
    {
    }

    /** @return list<string> */
    public static function getGroups(): array
    {
        return ['movement-patterns'];
    }

    public function getOrder(): int
    {
        return 5;
    }

    public function load(ObjectManager $manager): void
    {
        $this->loader->load();
    }
}
