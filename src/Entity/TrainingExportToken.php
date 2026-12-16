<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'training_export_tokens')]
final class TrainingExportToken
{
    #[ORM\Id]
    #[ORM\Column(length: 64)]
    private string $digest;

    #[ORM\ManyToOne(targetEntity: Users::class)]
    #[ORM\JoinColumn(name: 'owner_id', nullable: false, onDelete: 'CASCADE')]
    private Users $owner;

    #[ORM\Column(length: 80)]
    private string $label;

    #[ORM\Column(length: 32, nullable: true)]
    private string|null $application = null;

    #[ORM\Column(type: 'bigint')]
    private int $createdAt;

    #[ORM\Column(type: 'bigint', nullable: true)]
    private int|null $lastUsedAt = null;
}
