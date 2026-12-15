<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214203000 extends AbstractMigration
{
    private const COMBINED_EXERCISES = [
        'reha-bankdruecken-rueckenziehen-58',
        'reha-armbeugen-armstrecken-56',
        'reha-rueckenstrecken-bauchcrunch-50',
        'reha-schulterdruecken-nackenzug-60',
        'reha-innen-und-aussenschenkel-55',
    ];

    public function getDescription(): string
    {
        return 'Remove ambiguous exercise entries from new selections and reuse the individual movements.';
    }

    public function isTransactional(): bool
    {
        return false;
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercises ADD catalog_selectable TINYINT(1) DEFAULT 1 NOT NULL');

        foreach (self::COMBINED_EXERCISES as $slug) {
            $this->addSql('UPDATE exercises SET catalog_selectable = 0 WHERE seo_link = ?', [$slug]);
        }

        foreach ([
            'reha-brust-ruecken-58' => ['brustpresse-sitzend', 'rudern-an-der-maschine'],
            'reha-schulterpresse-latzug-60' => ['schulterpresse-an-der-maschine', 'latzug-zur-brust'],
        ] as $device => $movements) {
            foreach ($movements as $movement) {
                $this->addSql(
                    'INSERT INTO exercise_x_device (exercise, device, creator)
                     SELECT e.id, d.id, e.creator
                     FROM exercises e CROSS JOIN devices d
                     WHERE e.seo_link = ? AND d.seo_link = ?
                       AND NOT EXISTS (SELECT 1 FROM exercise_x_device x WHERE x.exercise = e.id AND x.device = d.id)',
                    [$movement, $device]
                );
            }
        }
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Existing device links cannot be distinguished from links added by this migration.');
    }
}
