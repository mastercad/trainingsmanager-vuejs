<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214170000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Extend existing users, training plans and diaries for scheduled workouts and set tracking.';
    }

    public function isTransactional(): bool
    {
        return false;
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE users ADD training_revision INT NOT NULL DEFAULT 0, ADD training_weekly_goal SMALLINT NOT NULL DEFAULT 0');
        $this->addSql('ALTER TABLE training_plans ADD workspace_key VARCHAR(64) DEFAULT NULL, ADD workspace_unit_key VARCHAR(64) DEFAULT NULL, ADD training_days JSON DEFAULT NULL, ADD workspace_archived TINYINT(1) NOT NULL DEFAULT 0, ADD UNIQUE INDEX UNIQ_PLAN_OWNER_WORKSPACE (user, workspace_key)');
        $this->addSql('ALTER TABLE training_plan_x_exercise ADD workspace_removed TINYINT(1) NOT NULL DEFAULT 0');
        $this->addSql('ALTER TABLE training_diaries ADD workout_key VARCHAR(64) DEFAULT NULL, ADD workout_state JSON DEFAULT NULL, ADD UNIQUE INDEX UNIQ_DIARY_OWNER_WORKOUT (creator, workout_key)');
        $this->addSql('ALTER TABLE training_diary_x_training_plan_exercise ADD set_slot VARCHAR(24) DEFAULT NULL, ADD repetitions INT DEFAULT NULL, ADD weight_kg DOUBLE PRECISION DEFAULT NULL, ADD effort SMALLINT DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The added columns contain persisted workout data.');
    }
}
