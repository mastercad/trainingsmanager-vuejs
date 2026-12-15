<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215130000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Complete setup positions for published catalogue exercises.';
    }

    public function up(Schema $schema): void
    {
        $positions = [
            'standing' => [
                'trx-bizeps-curl',
                'trx-bankdruecken',
                'trx-bankdruecken-einarmig',
                'trx-rudern-einarmig',
                'trx-bizep-curl-einarmig',
                'trx-trizeppresse',
                'trx-front-delta-fly',
                'trx-geteilter-deltamuskelmuskel-fly',
                'trx-bizep-curl-beidarmig',
                'trx-ausfallschritt-seitlich',
                'trx-ausfallschritt-nach-hinten',
                'trx-einbeinig-kniebeuge',
                'trx-huefte-extension',
                'trx-ueberkreuzkniebeuge',
                'trx-ganzkoerperrotation',
                'trx-trizepstrecken',
                'dr-wolff-kreiselstand',
                'reha-kniebeugen-53',
                'reha-nackenziehen-51',
                'kniebeuge-mit-langhantel',
                'frontkniebeuge',
                'goblet-squat',
                'hackenschmidt-kniebeuge',
                'belt-squat',
                'bulgarischer-ausfallschritt',
                'seitlicher-ausfallschritt',
                'step-up',
                'wandsitz',
                'kreuzheben',
                'rumaenisches-kreuzheben',
                'trap-bar-kreuzheben',
                'einbeiniges-kreuzheben',
                'kettlebell-swing',
                'kabel-flys',
                'langhantelrudern',
                'kurzhantelrudern-einarmig',
                'zug-mit-gestreckten-armen',
                'schulterheben-mit-kurzhanteln',
                'landmine-press-einarmig',
                'seitheben-mit-kurzhanteln',
                'seitheben-am-kabelzug',
                'face-pull',
                'schulter-aussenrotation-mit-band',
                'schulter-innenrotation-mit-band',
                'bizepscurl-mit-kurzhanteln',
                'hammercurl',
                'kabelcurl',
                'trizepsdruecken-mit-seil',
                'trizepsstrecken-ueber-kopf',
                'farmer-s-walk',
                'pallof-press',
                'seitliches-bandgehen',
                'hueftabduktion-am-kabel',
                'hueftadduktion-am-kabel',
                'hueftbeugung-im-stand-mit-band',
                'fussheben-an-der-wand',
                'kurzer-fuss',
                'einbeinstand-auf-balancekissen',
                'crosstrainer',
                'treppensteigen-am-geraet',
                'doppelstockzug-am-skierg',
                'seilspringen-beidbeinig',
                'box-jump',
                'schlitten-schieben',
                'battle-rope-wechselschlaege',
                'seitliche-schritte-in-der-koordinationsleiter',
                'wadendehnung-an-der-wand',
            ],
            'floor' => [
                'trx-bauch-front',
                'trx-beinheben-mit-haendedruck',
                'trx-beckenheben',
                'trx-laufbewegung-in-rueckenlage-mit-widerstand',
                'rumpfbeugen',
                'liegestuetz',
                'nordic-hamstring-curl',
                'beinbeugen-am-gymnastikball',
                'schulterblatt-liegestuetz',
                'kurzhantel-floor-press',
                'pike-push-up',
                'schulterblatt-y-heben',
                'unterarmstuetz',
                'kabel-crunch',
                'bauchroller-aus-dem-kniestand',
                'bauchatmung-in-rueckenlage',
                'copenhagen-side-plank',
                'clamshell',
                'hueftbeugerdehnung-im-halbkniestand',
                'sanftes-halsnicken-in-rueckenlage',
            ],
            'seated' => [
                'dr-wolff-lws-rotieren',
                'dr-wolff-extension-hws',
                'dr-wolff-rudern-sitzend',
                'dr-wolff-aussenrotation',
                'reha-beinstrecken-59',
                'reha-beinpressen-57',
                'reha-fliegende-bewegung-hintere-schulter',
                'beinpresse',
                'beinstrecken-sitzend',
                'beinbeugen-sitzend',
                'butterfly',
                'latzug-zur-brust',
                'rudern-an-der-maschine',
                'schulterdruecken-mit-kurzhanteln',
                'schulterpresse-an-der-maschine',
                'reverse-butterfly',
                'scottcurl',
                'handgelenkbeugen',
                'handgelenkstrecken',
                'unterarmrotation-mit-kurzhantel',
                'handtrainer-zusammendruecken',
                'wadenheben-sitzend',
                'fuss-nach-aussen-fuehren-mit-band',
                'fuss-nach-innen-fuehren-mit-band',
                'air-bike-intervalle',
                'rudern-am-ergometer',
            ],
            'bench' => [
                'dr-wolff-beinheben',
                'dr-wolff-crunch-front',
                'dr-wolff-seitlicher-crunch',
                'dr-wolff-hyperextension',
                'lh-bankdruecken-flachbank',
                'lh-schraegbankdruecken-langhantel',
                'kh-fliegende-bewegung-auf-der-schraegbank',
                'hip-thrust-mit-langhantel',
                'erhoehter-liegestuetz',
                'bankdruecken-mit-langhantel',
                'kurzhantel-schraegbankdruecken',
                'brustgestuetztes-kurzhantelrudern',
                'rueckenstrecken-an-der-bank',
            ],
            'supported' => [
                'dr-wolff-po-beinpressen',
                'bauchpressen',
                'reha-bauchziehen-54',
                'hip-thrust-an-der-maschine',
                'beinbeugen-liegend',
                'liegestuetz-an-ringen',
                'dips-am-barren',
                'assistierte-dips',
                'klimmzug-im-obergriff',
                'klimmzug-im-untergriff',
                'assistierter-klimmzug',
                'schulterblatt-klimmzug',
                'horizontales-rudern-an-ringen',
                'beinheben-im-hang',
            ],
            'flexible' => ['beckenboden-anspannen-und-loesen'],
        ];

        foreach ($positions as $position => $slugs) {
            foreach ($slugs as $slug) {
                $this->addSql('UPDATE exercises SET setup_position = ? WHERE seo_link = ? AND setup_position IS NULL', [$position, $slug]);
            }
        }
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Exercise positions can now be edited in the catalogue.');
    }
}
