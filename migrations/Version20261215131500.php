<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215131500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Store personal performance goals and their reference measurements.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE users ADD training_performance_goals JSON DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE users DROP training_performance_goals');
    }
}
