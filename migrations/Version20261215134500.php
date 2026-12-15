<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215134500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Store sensor activities independently from the training workspace document.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE training_sensor_activities (
            owner CHAR(36) NOT NULL, goal_id VARCHAR(64) NOT NULL, activity_id CHAR(64) NOT NULL,
            revision CHAR(64) NOT NULL, payload JSON DEFAULT NULL,
            PRIMARY KEY (owner, goal_id, activity_id),
            CONSTRAINT FK_training_sensor_owner FOREIGN KEY (owner) REFERENCES users (id) ON DELETE CASCADE
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE training_sensor_activities');
    }
}
