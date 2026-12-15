<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Doctrine\Orm\Extension\QueryCollectionExtensionInterface;
use ApiPlatform\Doctrine\Orm\Extension\QueryItemExtensionInterface;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\Operation;
use App\Entity\TrainingPlans;
use Doctrine\ORM\QueryBuilder;

final class VisibleTrainingPlans implements QueryCollectionExtensionInterface, QueryItemExtensionInterface
{
    /** @param array<string, mixed> $context */
    public function applyToCollection(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, Operation|null $operation = null, array $context = []): void
    {
        $this->apply($queryBuilder, $resourceClass);
    }

    /**
     * @param array<string, mixed> $identifiers
     * @param array<string, mixed> $context
     */
    public function applyToItem(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, array $identifiers, Operation|null $operation = null, array $context = []): void
    {
        $this->apply($queryBuilder, $resourceClass);
    }

    private function apply(QueryBuilder $queryBuilder, string $resourceClass): void
    {
        if ($resourceClass !== TrainingPlans::class) {
            return;
        }

        $plan = $queryBuilder->getRootAliases()[0];
        $queryBuilder->andWhere($plan . '.workspaceArchived = false');
        $queryBuilder->andWhere('(' . $plan . '.workspaceKey IS NULL OR ' . $plan . ".workspaceKey <> 'draft')");
    }
}
