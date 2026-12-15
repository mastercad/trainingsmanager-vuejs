<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214210000 extends AbstractMigration
{
    private const array EASIER = [
        'erhoehter-liegestuetz' => ['liegestuetz', 'liegestuetz-an-ringen', 'pike-push-up'],
        'assistierte-dips' => ['dips-am-barren'],
        'assistierter-klimmzug' => ['klimmzug-im-obergriff', 'klimmzug-im-untergriff'],
        'kniebeuge-ohne-gewicht' => [
            'kniebeuge-mit-langhantel',
            'frontkniebeuge',
            'goblet-squat',
            'trx-einbeinig-kniebeuge',
            'hackenschmidt-kniebeuge',
            'hackenschmidtkniebeuge',
            'belt-squat',
        ],
        'beckenheben' => ['einbeiniges-beckenheben', 'hip-thrust-an-der-maschine', 'hip-thrust-mit-langhantel', 'trx-beckenheben'],
        'rueckwaertsausfallschritt' => ['bulgarischer-ausfallschritt', 'trx-ueberkreuzkniebeuge'],
        'step-up' => ['box-jump'],
        'beinbeugen-sitzend' => ['nordic-hamstring-curl'],
        'dead-bug' => ['beinheben-im-hang', 'bauchroller-aus-dem-kniestand'],
        'seitstuetz' => ['copenhagen-side-plank'],
        'brustgestuetztes-kurzhantelrudern' => ['langhantelrudern'],
        'rudern-an-der-maschine' => ['horizontales-rudern-an-ringen', 'trx-rudern-einarmig'],
        'brustpresse-sitzend' => ['bankdruecken-mit-langhantel', 'lh-bankdruecken-flachbank', 'lh-schraegbankdruecken-langhantel'],
        'trx-bizep-curl-beidarmig' => ['trx-bizep-curl-einarmig'],
        'gehen-am-laufband' => ['treppensteigen-am-geraet'],
    ];

    public function getDescription(): string
    {
        return 'Link established easier exercises and clarify the entry-level push-up instructions.';
    }

    public function isTransactional(): bool
    {
        return false;
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercises ADD easier_variant_id INT UNSIGNED DEFAULT NULL, ADD INDEX IDX_EXERCISE_EASIER_VARIANT (easier_variant_id), ADD CONSTRAINT FK_EXERCISE_EASIER_VARIANT FOREIGN KEY (easier_variant_id) REFERENCES exercises (id) ON DELETE SET NULL');

        foreach (self::EASIER as $variant => $exercises) {
            foreach ($exercises as $exercise) {
                $this->addSql(
                    'UPDATE exercises e JOIN exercises easier ON easier.seo_link = ? SET e.easier_variant_id = easier.id WHERE e.seo_link = ?',
                    [$variant, $exercise]
                );
            }
        }

        $this->addSql('UPDATE exercises SET description = ?, special_features = ? WHERE seo_link = ?', [
            'Stütze dich auf Hände und Fußspitzen. Beuge die Ellenbogen, senke den Brustkorb kontrolliert ab und drücke dich wieder hoch.',
            'Kopf, Rumpf und Beine bleiben in einer Linie. Für den Einstieg kannst du die Hände auf einer stabilen Erhöhung abstützen.',
            'liegestuetz',
        ]);
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The earlier exercise instruction cannot be inferred.');
    }
}
