<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215144500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Persist training plan objectives, blocks and individual exercise purposes.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE training_plans ADD objective VARCHAR(120) DEFAULT NULL, ADD training_block JSON DEFAULT NULL');
        $this->addSql('ALTER TABLE training_plan_x_exercise ADD training_purpose VARCHAR(160) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Removing these columns would discard training plans and objectives.');
    }
}
