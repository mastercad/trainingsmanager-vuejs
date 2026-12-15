<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214214500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Make mobility exercises discoverable by body region without counting them as strength work.';
    }

    public function up(Schema $schema): void
    {
        foreach (
            [
                'hueftbeugerdehnung-im-halbkniestand' => 'psoas-major',
                'sprunggelenksmobilisation-an-der-wand' => 'tibialis-anterior',
                'wadendehnung-an-der-wand' => 'gastrocnemius-caput-mediale',
            ] as $exercise => $muscle
        ) {
            $this->addSql(
                'INSERT INTO exercise_x_muscle (exercise, muscle, creator, muscle_use)
                 SELECT e.id, m.id, e.creator, 0
                 FROM exercises e CROSS JOIN muscles m
                 WHERE e.seo_link = ? AND m.seo_link = ? AND e.movement_pattern = ?
                   AND NOT EXISTS (SELECT 1 FROM exercise_x_muscle x WHERE x.exercise = e.id AND x.muscle = m.id)',
                [$exercise, $muscle, 'mobility'],
            );
        }
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Existing anatomy associations cannot be distinguished from added ones.');
    }
}
