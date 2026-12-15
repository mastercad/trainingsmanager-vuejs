<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215140000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Retain the migration version previously used for local catalogue corrections.';
    }

    public function up(Schema $schema): void
    {
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Assignments may have been used or edited since the catalogue update.');
    }
}
