<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215123000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Remove the unreferenced duplicate Hackenschmidt squat.';
    }

    public function up(Schema $schema): void
    {
        $filter = "JOIN exercises canonical ON canonical.seo_link = 'hackenschmidt-kniebeuge' AND canonical.catalog_selectable = 1
                   LEFT JOIN training_plan_x_exercise assignment ON assignment.exercise = duplicate.id
                   LEFT JOIN exercises variant ON variant.easier_variant_id = duplicate.id
                   WHERE duplicate.seo_link = 'hackenschmidtkniebeuge' AND assignment.id IS NULL AND variant.id IS NULL";

        $this->addSql(
            'DELETE muscle FROM exercise_x_muscle muscle JOIN exercises duplicate ON duplicate.id = muscle.exercise ' . $filter
        );
        $this->addSql('DELETE duplicate FROM exercises duplicate ' . $filter);
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The duplicate row can be restored from a database backup.');
    }
}
