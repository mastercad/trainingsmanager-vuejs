<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Doctrine\Orm\Extension\QueryCollectionExtensionInterface;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\Operation;
use App\Entity\Devices;
use Doctrine\ORM\QueryBuilder;

final class CurrentDevices implements QueryCollectionExtensionInterface
{
    /** @param array<string, mixed> $context */
    public function applyToCollection(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, Operation|null $operation = null, array $context = []): void
    {
        if ($resourceClass !== Devices::class) {
            return;
        }

        $queryBuilder->andWhere($queryBuilder->getRootAliases()[0] . '.replacementDevice IS NULL');
    }
}
