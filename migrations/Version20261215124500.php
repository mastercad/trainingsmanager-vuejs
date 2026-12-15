<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215124500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Store how exercises are prepared and whether the target applies to each side.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercises ADD setup_position VARCHAR(12) DEFAULT NULL, ADD target_per_side TINYINT(1) DEFAULT 0 NOT NULL');
        $this->addSql("UPDATE exercises SET setup_position = 'standing' WHERE seo_link IN ('wandliegestuetz', 'kniebeuge-ohne-gewicht', 'gehen-auf-ebener-strecke', 'gehen-am-laufband', 'sprunggelenksmobilisation-an-der-wand', 'wadenheben-stehend', 'rueckwaertsausfallschritt')");
        $this->addSql("UPDATE exercises SET setup_position = 'floor' WHERE seo_link IN ('beckenheben', 'einbeiniges-beckenheben', '90-90-hueftwechsel', 'brustwirbelsaeulenrotation-in-seitenlage', 'seitstuetz', 'dead-bug', 'bird-dog')");
        $this->addSql("UPDATE exercises SET setup_position = 'seated' WHERE seo_link IN ('fahrradergometer', 'kabelrudern-sitzend', 'brustpresse-sitzend')");
        $this->addSql("UPDATE exercises SET target_per_side = 1 WHERE seo_link IN ('90-90-hueftwechsel', 'brustwirbelsaeulenrotation-in-seitenlage', 'sprunggelenksmobilisation-an-der-wand', 'einbeiniges-beckenheben', 'seitlicher-ausfallschritt', 'seitstuetz')");
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercises DROP setup_position, DROP target_per_side');
    }
}
