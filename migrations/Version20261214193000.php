<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214193000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Replace model-specific labels with movement and equipment names while preserving legacy IDs.';
    }

    public function isTransactional(): bool
    {
        return false;
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE devices ADD replacement_device INT UNSIGNED DEFAULT NULL, ADD INDEX IDX_DEVICE_REPLACEMENT (replacement_device), ADD CONSTRAINT FK_DEVICE_REPLACEMENT FOREIGN KEY (replacement_device) REFERENCES devices (id) ON DELETE SET NULL');

        $names = [
            'lower-abdominal-trainer-346' => 'Bauchbank mit Beckenauflage',
            'abdominaltrainer-336' => 'Crunch-Bank mit Beinauflage',
            'lateraltrainer-316' => 'Seitliche Rumpfbeugebank',
            'lumbaltrainer-306' => 'Rückenstreckerbank mit Knieauflage',
            'rotationstrainer-300' => 'Rumpfrotationsmaschine',
            'elypso-406' => 'Hüftstreckmaschine',
            'cervex-506' => 'Sitzender Nackenstrecker',
            'rhomboflex-506' => 'Rudergerät mit Oberkörperauflage',
            'reha-beinstrecker-beinbeuger-59' => 'Beinstrecker-Beinbeuger-Kombigerät',
            'reha-brust-ruecken-58' => 'Brustpresse-Ruder-Kombigerät',
            'reha-beinpresse-57' => 'Beinpresse mit Rückenpolster',
            'reha-bizep-trizep-56' => 'Armbeuger-Armstrecker-Kombigerät',
            'reha-abduktoren-adduktoren-55' => 'Hüftabduktoren-Adduktoren-Kombigerät',
            'reha-schulterpresse-latzug-60' => 'Schulterpresse-Latzug-Kombigerät',
            'reha-bauch-extension-50' => 'Rumpfbeuger-Rumpfstrecker-Kombigerät',
            'reha-nackenzug-51' => 'Zugmaschine für aufrechtes Rudern',
            'reha-butterfly-hintere-schulter-52' => 'Butterfly-Reverse-Butterfly-Kombigerät',
            'reha-kniebeuge-53' => 'Kniebeugemaschine mit Schulterpolstern',
            'reha-bauchschaukel-54' => 'Kniender Bauchtrainer',
            'bauch-32a' => 'Bauchtrainer mit Knieraster',
            'schulterhorn' => 'Oberarmstütze für Schulterrotation',
            'flexibar' => 'Schwingstab',
            'strechboy' => 'Dehnstation mit Haltegriffen',
            'relax-lws' => 'Lagerungsgerät für die Lendenwirbelsäule',
            'kreisel' => 'Rundes Balancebrett',
            'ladyturm-von-1-10kg' => 'Kurzhantelständer (1–10 kg)',
            'skierg' => 'Ski-Ergometer',
        ];
        foreach ($names as $slug => $name) {
            $this->addSql('UPDATE devices SET name = ? WHERE seo_link = ?', [$name, $slug]);
        }

        foreach ([
            'trx-band' => 'schlingentrainer',
            'theraband' => 'widerstandsband',
            'hackenschmitt' => 'hackenschmidt-maschine',
            'schraegbank' => 'verstellbare-hantelbank',
            'freihantel-kh-bizep' => 'kurzhantel',
        ] as $old => $new) {
            $this->addSql(
                'UPDATE devices old JOIN devices replacement ON replacement.seo_link = ? SET old.replacement_device = replacement.id WHERE old.seo_link = ?',
                [$new, $old]
            );
            $this->addSql(
                'UPDATE exercise_x_device x JOIN devices old ON old.id = x.device
                 LEFT JOIN exercise_x_device existing ON existing.exercise = x.exercise AND existing.device = old.replacement_device
                 SET x.device = old.replacement_device
                 WHERE old.seo_link = ? AND old.replacement_device IS NOT NULL AND existing.id IS NULL',
                [$old]
            );
        }

        $this->addSql(
            'UPDATE exercise_x_device x JOIN exercises e ON e.id = x.exercise
             JOIN devices old ON old.id = x.device AND old.seo_link = ?
             JOIN devices replacement ON replacement.seo_link = ?
             SET x.device = replacement.id WHERE e.seo_link = ?',
            ['beinpresse-90-grad', 'reha-bizep-trizep-56', 'reha-armbeugen-armstrecken-56']
        );

        $exercises = [
            'dr-wolff-beinheben' => 'Beckenheben zur Brust auf der Bauchbank',
            'dr-wolff-crunch-front' => 'Crunch auf der Bauchbank',
            'dr-wolff-seitlicher-crunch' => 'Seitliche Rumpfbeuge auf der Bank',
            'dr-wolff-hyperextension' => 'Rückenstrecken an der Bank mit Knieauflage',
            'dr-wolff-lws-rotieren' => 'Rumpfdrehung an der Maschine',
            'dr-wolff-po-beinpressen' => 'Hüftstrecken an der Maschine',
            'dr-wolff-extension-hws' => 'Nackenstrecken am sitzenden Nackentrainer',
            'dr-wolff-rudern-sitzend' => 'Rudern sitzend mit Oberkörperauflage',
            'bauchpressen' => 'Bauchpressen am Trainer mit Knieraster',
            'dr-wolff-kreiselstand' => 'Einbeinstand auf dem Balancebrett',
            'dr-wolff-aussenrotation' => 'Schulter-Außenrotation mit Oberarmstütze',
            'reha-beinstrecken-59' => 'Beinstrecken am Kombigerät',
            'reha-bankdruecken-rueckenziehen-58' => 'Brustdrücken und Rudern am Kombigerät',
            'reha-beinpressen-57' => 'Beinpresse mit Rückenpolster',
            'reha-armbeugen-armstrecken-56' => 'Armbeugen und Armstrecken am Kombigerät',
            'reha-bauchziehen-54' => 'Knieziehen am Bauchtrainer',
            'reha-kniebeugen-53' => 'Kniebeugen an der Maschine mit Schulterpolster',
            'reha-fliegende-bewegung-hintere-schulter' => 'Reverse Butterfly am Kombigerät',
            'reha-nackenziehen-51' => 'Aufrechtes Rudern mit engem Griff',
            'reha-rueckenstrecken-bauchcrunch-50' => 'Rumpfstrecken und Bauchbeugen am Kombigerät',
            'reha-schulterdruecken-nackenzug-60' => 'Schulterdrücken und Latzug am Kombigerät',
            'reha-innen-und-aussenschenkel-55' => 'Beine öffnen und schließen am Hüft-Kombigerät',
            'trx-bankdruecken' => 'Brustdrücken am Schlingentrainer',
            'trx-bankdruecken-einarmig' => 'Einarmiges Brustdrücken am Schlingentrainer',
            'trx-bizeps-curl' => 'Bizepscurl am Schlingentrainer in Schrittstellung',
            'trx-bizep-curl-beidarmig' => 'Beidarmiger Bizepscurl am Schlingentrainer',
            'trx-bizep-curl-einarmig' => 'Einarmiger Bizepscurl am Schlingentrainer',
            'trx-geteilter-deltamuskelmuskel-fly' => 'Umgekehrte Fliegende am Schlingentrainer',
            'trx-front-delta-fly' => 'Frontheben am Schlingentrainer',
            'trx-rudern-einarmig' => 'Einarmiges Rudern am Schlingentrainer',
            'trx-trizeppresse' => 'Trizepsdrücken am Schlingentrainer',
            'trx-trizepstrecken' => 'Trizepsstrecken am Schlingentrainer',
            'trx-ausfallschritt-seitlich' => 'Seitlicher Ausfallschritt am Schlingentrainer',
            'trx-ausfallschritt-nach-hinten' => 'Rückwärtsausfallschritt am Schlingentrainer',
            'trx-einbeinig-kniebeuge' => 'Einbeinige Kniebeuge am Schlingentrainer',
            'trx-huefte-extension' => 'Hüftstrecken am Schlingentrainer',
            'trx-bauch-front' => 'Knieanziehen am Schlingentrainer',
            'trx-ueberkreuzkniebeuge' => 'Überkreuzkniebeuge am Schlingentrainer',
            'trx-ganzkoerperrotation' => 'Rotation am Schlingentrainer',
            'trx-beinheben-mit-haendedruck' => 'Beinheben mit Händedruck am Schlingentrainer',
            'trx-beckenheben' => 'Beckenheben am Schlingentrainer',
            'trx-laufbewegung-in-rueckenlage-mit-widerstand' => 'Laufbewegung in Rückenlage am Schlingentrainer',
            'doppelstockzug-am-skierg' => 'Doppelstockzug am Ski-Ergometer',
        ];
        foreach ($exercises as $slug => $name) {
            $this->addSql('UPDATE exercises SET name = ? WHERE seo_link = ?', [$name, $slug]);
        }
        $this->addSql('UPDATE exercises SET description = ?, special_features = ? WHERE seo_link = ?', [
            'Mit Blick vom Anker weg beide Griffe fassen. In einer stabilen Schrittstellung den Körper zwischen die Griffe absenken und die Arme wieder nach vorne strecken.',
            'Rumpf und Becken stabil halten. Die Schlaufen bleiben unter Spannung.',
            'trx-bankdruecken',
        ]);
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The neutral catalog labels and historical replacement links are intentionally retained.');
    }
}
