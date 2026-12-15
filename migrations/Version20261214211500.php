<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214211500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Distinguish required and optional equipment for individual exercise records.';
    }

    public function isTransactional(): bool
    {
        return false;
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercise_x_device ADD optional_equipment TINYINT(1) DEFAULT 0 NOT NULL');
        $this->addSql("UPDATE exercise_x_device x JOIN devices d ON d.id = x.device SET x.optional_equipment = 1 WHERE d.seo_link = 'trainingsmatte'");
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Dropping the equipment flag would lose catalogue decisions.');
    }
}
