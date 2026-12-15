<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214220000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Remember training guidance preferences and identify catalogue movements for guided practice.';
    }

    public function isTransactional(): bool
    {
        return false;
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE users ADD training_guidance JSON DEFAULT NULL');
        $this->addSql('ALTER TABLE exercises ADD beginner_goal VARCHAR(16) DEFAULT NULL');
        foreach (
            [
                'strength' => ['kniebeuge-ohne-gewicht', 'beckenheben', 'erhoehter-liegestuetz', 'rudern-an-der-maschine'],
                'endurance' => ['gehen-am-laufband', 'fahrradergometer'],
                'mobility' => ['90-90-hueftwechsel', 'sprunggelenksmobilisation-an-der-wand', 'brustwirbelsaeulenrotation-in-seitenlage'],
            ] as $goal => $slugs
        ) {
            foreach ($slugs as $slug) {
                $this->addSql('UPDATE exercises SET beginner_goal = ? WHERE seo_link = ?', [$goal, $slug]);
            }
        }
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Removing training guidance would discard user choices.');
    }
}
