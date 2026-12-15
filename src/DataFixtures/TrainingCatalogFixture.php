<?php

declare(strict_types=1);

namespace App\DataFixtures;

use Doctrine\Bundle\FixturesBundle\Fixture;
use Doctrine\Bundle\FixturesBundle\FixtureGroupInterface;
use Doctrine\Common\DataFixtures\OrderedFixtureInterface;
use Doctrine\Persistence\ObjectManager;
use Symfony\Component\DependencyInjection\Attribute\When;

#[When(env: 'dev')]
final class TrainingCatalogFixture extends Fixture implements FixtureGroupInterface, OrderedFixtureInterface
{
    public function __construct(private readonly TrainingCatalogLoader $loader)
    {
    }

    /** @return list<string> */
    public static function getGroups(): array
    {
        return ['training-catalog'];
    }

    public function getOrder(): int
    {
        return 10;
    }

    public function load(ObjectManager $manager): void
    {
        $this->loader->load($manager);
    }
}
