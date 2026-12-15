<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214181500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Store the optional movement classification directly on each exercise.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercises ADD movement_pattern VARCHAR(32) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The column can contain manually edited movement classifications.');
    }
}
