<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215141500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Allow catalogue authors to define and reuse additional movement patterns.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercises ADD movement_label VARCHAR(80) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Removing labels would discard user-defined movement patterns.');
    }
}
