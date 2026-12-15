<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214221500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Provide an equipment-free guided endurance exercise and classify supported dips.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql(
            "INSERT INTO exercises (creator, name, seo_link, description, special_features, preview_picture_path, catalog_selectable, beginner_goal)
             SELECT e.creator, ?, ?, ?, ?, ?, 1, 'endurance'
             FROM exercises e WHERE e.seo_link = 'gehen-am-laufband'
               AND NOT EXISTS (SELECT 1 FROM exercises other WHERE other.seo_link = ?)",
            [
                'Gehen auf ebener Strecke',
                'gehen-auf-ebener-strecke',
                'Gehe auf einer ebenen, freien Strecke in deinem eigenen Tempo. Lass die Arme locker mitschwingen.',
                'Wähle einen übersichtlichen Weg. Wenn du eine Pause brauchst, verlangsame den Schritt und halte an.',
                '/images/content/instructions/gehen-auf-ebener-strecke/01-start.webp',
                'gehen-auf-ebener-strecke',
            ],
        );
        $this->addSql(
            "INSERT INTO exercise_x_exercise_type (exercise, exercise_type, creator)
             SELECT e.id, t.id, e.creator
             FROM exercises e CROSS JOIN exercise_types t
             WHERE e.seo_link = 'gehen-auf-ebener-strecke' AND t.name IN ('Ausdauer', 'Eigengewicht')
               AND NOT EXISTS (SELECT 1 FROM exercise_x_exercise_type x WHERE x.exercise = e.id AND x.exercise_type = t.id)",
        );
        $this->addSql(
            "INSERT INTO exercise_x_muscle (exercise, muscle, creator, muscle_use)
             SELECT target.id, link.muscle, target.creator, link.muscle_use
             FROM exercises target CROSS JOIN exercises source
             JOIN exercise_x_muscle link ON link.exercise = source.id
             WHERE target.seo_link = 'gehen-auf-ebener-strecke' AND source.seo_link = 'gehen-am-laufband'
               AND NOT EXISTS (SELECT 1 FROM exercise_x_muscle existing WHERE existing.exercise = target.id AND existing.muscle = link.muscle)",
        );
        $this->addSql("UPDATE exercises SET movement_pattern = 'vertical-push' WHERE movement_pattern IS NULL AND seo_link IN ('assistierte-dips', 'dips-am-barren')");
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The published exercise may already be part of a plan.');
    }
}
