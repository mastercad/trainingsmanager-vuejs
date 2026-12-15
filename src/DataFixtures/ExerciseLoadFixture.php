<?php

declare(strict_types=1);

namespace App\DataFixtures;

use Doctrine\Bundle\FixturesBundle\Fixture;
use Doctrine\Bundle\FixturesBundle\FixtureGroupInterface;
use Doctrine\Common\DataFixtures\OrderedFixtureInterface;
use Doctrine\Persistence\ObjectManager;
use Symfony\Component\DependencyInjection\Attribute\When;

#[When(env: 'dev')]
final class ExerciseLoadFixture extends Fixture implements FixtureGroupInterface, OrderedFixtureInterface
{
    public function __construct(private readonly ExerciseLoadLoader $loader)
    {
    }

    /** @return list<string> */
    public static function getGroups(): array
    {
        return ['exercise-load'];
    }

    public function getOrder(): int
    {
        return 20;
    }

    public function load(ObjectManager $manager): void
    {
        $this->loader->load($manager);
    }
}
