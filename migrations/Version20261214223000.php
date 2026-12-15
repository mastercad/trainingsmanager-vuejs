<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214223000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Provide an equipment-free wall push-up for guided strength workouts.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql(
            "INSERT INTO exercises (creator, name, seo_link, description, special_features, preview_picture_path, catalog_selectable, beginner_goal, movement_pattern)
             SELECT e.creator, ?, ?, ?, ?, ?, 1, 'strength', 'horizontal-push'
             FROM exercises e WHERE e.seo_link = 'erhoehter-liegestuetz'
               AND NOT EXISTS (SELECT 1 FROM exercises other WHERE other.seo_link = ?)",
            [
                'Wandliegestütz',
                'wandliegestuetz',
                'Lege die Hände auf Schulterhöhe an eine feste Wand. Beuge die Ellenbogen langsam und drücke dich wieder zurück.',
                'Lass die Füße am selben Platz. Näher an der Wand ist die Bewegung leichter.',
                '/images/content/instructions/wandliegestuetz/01-start.webp',
                'wandliegestuetz',
            ],
        );
        $this->addSql(
            "INSERT INTO exercise_x_exercise_type (exercise, exercise_type, creator)
             SELECT e.id, t.id, e.creator
             FROM exercises e CROSS JOIN exercise_types t
             WHERE e.seo_link = 'wandliegestuetz' AND t.name = 'Eigengewicht'
               AND NOT EXISTS (SELECT 1 FROM exercise_x_exercise_type x WHERE x.exercise = e.id AND x.exercise_type = t.id)",
        );
        $this->addSql(
            "INSERT INTO exercise_x_muscle (exercise, muscle, creator, muscle_use)
             SELECT target.id, link.muscle, target.creator, link.muscle_use
             FROM exercises target CROSS JOIN exercises source
             JOIN exercise_x_muscle link ON link.exercise = source.id
             WHERE target.seo_link = 'wandliegestuetz' AND source.seo_link = 'erhoehter-liegestuetz'
               AND NOT EXISTS (SELECT 1 FROM exercise_x_muscle existing WHERE existing.exercise = target.id AND existing.muscle = link.muscle)",
        );
        $this->addSql("UPDATE exercises e JOIN exercises easier ON easier.seo_link = 'wandliegestuetz' SET e.easier_variant_id = easier.id WHERE e.seo_link = 'erhoehter-liegestuetz' AND e.easier_variant_id IS NULL");
        $this->addSql("UPDATE exercises SET beginner_goal = NULL WHERE seo_link = 'rudern-an-der-maschine' AND beginner_goal = 'strength'");
        $this->addSql("UPDATE exercises SET beginner_goal = 'strength' WHERE seo_link = 'kabelrudern-sitzend' AND beginner_goal IS NULL");
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The published exercise may already be part of a plan.');
    }
}
