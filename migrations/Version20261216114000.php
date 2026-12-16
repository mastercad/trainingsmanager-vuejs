<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261216114000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Persist the selected catalogue area for each training unit.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE training_plans ADD training_area VARCHAR(120) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE training_plans DROP training_area');
    }
}
