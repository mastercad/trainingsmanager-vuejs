<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215133000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Keep dated versions of active recurring training calendars.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE users ADD training_calendar_versions JSON DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE users DROP training_calendar_versions');
    }
}
