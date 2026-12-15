<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215121500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Distinguish interchangeable machines from required accessories on existing exercise-device assignments.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercise_x_device ADD alternative_equipment TINYINT(1) DEFAULT 0 NOT NULL');
        $this->addSql(
            "UPDATE exercise_x_device link JOIN exercises e ON e.id = link.exercise JOIN devices d ON d.id = link.device
             SET link.alternative_equipment = 1
             WHERE (e.seo_link = 'brustpresse-sitzend' AND d.name IN ('Brustpresse', 'Brustpresse-Ruder-Kombigerät'))
                OR (e.seo_link = 'rudern-an-der-maschine' AND d.name IN ('Rudermaschine', 'Brustpresse-Ruder-Kombigerät'))"
        );
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercise_x_device DROP alternative_equipment');
    }
}
