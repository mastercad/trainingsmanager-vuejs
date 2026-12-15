<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214204500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Complete catalogue classifications and keep unpublished exercises out of new selections.';
    }

    public function isTransactional(): bool
    {
        return false;
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercises ALTER COLUMN catalog_selectable SET DEFAULT 0');
        foreach (['another_exercise', 'second_exercise', 'third_exercise'] as $slug) {
            $this->addSql('UPDATE exercises SET catalog_selectable = 0 WHERE seo_link = ?', [$slug]);
        }

        $classifications = [
            'Krafttraining' => [
                'dr-wolff-aussenrotation',
                'dr-wolff-extension-hws',
                'dr-wolff-hyperextension',
                'dr-wolff-po-beinpressen',
                'hackenschmidtkniebeuge',
                'kh-fliegende-bewegung-auf-der-schraegbank',
                'lh-bankdruecken-flachbank',
                'lh-schraegbankdruecken-langhantel',
                'reha-beinstrecken-59',
                'reha-fliegende-bewegung-hintere-schulter',
                'reha-kniebeugen-53',
                'reha-nackenziehen-51',
                'trx-ausfallschritt-nach-hinten',
                'trx-ausfallschritt-seitlich',
                'trx-bankdruecken-einarmig',
                'trx-beckenheben',
                'trx-bizep-curl-beidarmig',
                'trx-bizep-curl-einarmig',
                'trx-einbeinig-kniebeuge',
                'trx-front-delta-fly',
                'trx-geteilter-deltamuskelmuskel-fly',
                'trx-rudern-einarmig',
                'trx-trizeppresse',
                'trx-trizepstrecken',
                'trx-ueberkreuzkniebeuge',
            ],
            'Rumpfstabilität' => [
                'dr-wolff-crunch-front',
                'dr-wolff-lws-rotieren',
                'dr-wolff-seitlicher-crunch',
                'reha-bauchziehen-54',
                'trx-bauch-front',
                'trx-beinheben-mit-haendedruck',
                'trx-ganzkoerperrotation',
                'trx-laufbewegung-in-rueckenlage-mit-widerstand',
            ],
            'Gleichgewicht' => ['dr-wolff-kreiselstand'],
            'Eigengewicht' => ['rumpfbeugen', 'sprunggelenksmobilisation-an-der-wand', 'wadendehnung-an-der-wand'],
        ];

        foreach ($classifications as $type => $slugs) {
            foreach ($slugs as $slug) {
                $this->addSql(
                    'INSERT INTO exercise_x_exercise_type (exercise, exercise_type, creator)
                     SELECT e.id, t.id, e.creator
                     FROM exercises e CROSS JOIN exercise_types t
                     WHERE e.seo_link = ? AND t.name = ?
                       AND NOT EXISTS (
                           SELECT 1 FROM exercise_x_exercise_type link
                           WHERE link.exercise = e.id AND link.exercise_type = t.id
                       )',
                    [$slug, $type]
                );
            }
        }
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The migration can preserve pre-existing catalogue classifications.');
    }
}
