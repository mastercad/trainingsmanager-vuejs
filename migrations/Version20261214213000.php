<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214213000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Persist timing and distance for individual recorded workout intervals.';
    }

    public function isTransactional(): bool
    {
        return false;
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE training_diary_x_training_plan_exercise ADD duration_seconds INT DEFAULT NULL, ADD distance_metres DOUBLE PRECISION DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Removing the interval fields would lose recorded workouts.');
    }
}
