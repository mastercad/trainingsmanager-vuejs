<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261216113000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Persist the training goal that drives exercise prescriptions for an entire plan.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE training_plans ADD prescription_goal VARCHAR(32) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE training_plans DROP prescription_goal');
    }
}
