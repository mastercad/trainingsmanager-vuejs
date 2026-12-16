<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'training_export_grants')]
final class TrainingExportGrant
{
    #[ORM\Id]
    #[ORM\Column(length: 64)]
    private string $digest;

    #[ORM\ManyToOne(targetEntity: Users::class)]
    #[ORM\JoinColumn(name: 'owner_id', nullable: false, onDelete: 'CASCADE')]
    private Users $owner;

    #[ORM\Column(length: 64)]
    private string $challenge;

    #[ORM\Column(type: 'bigint')]
    private int $expiresAt;
}
