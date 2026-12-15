<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214195000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Align equipment descriptions with the neutral illustrated exercise variants.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('UPDATE device_groups SET name = ? WHERE seo_link = ?', ['Geräte für Rücken, Bauch und Rumpf', 'dr-wolff-rueckenzentrum']);
        $this->addSql("UPDATE exercises SET description = REPLACE(description, 'TRX', 'Schlingentrainer'), special_features = REPLACE(special_features, 'TRX', 'Schlingentrainer') WHERE seo_link LIKE 'trx-%'");
        foreach ([
            'dr-wolff-beinheben' => [
                'Rücklings auf der Bank liegen und die Knie beugen. Das Becken kontrolliert ein Stück einrollen und langsam wieder ablegen.',
                'Die Bewegung klein halten. Schultern und oberer Rücken bleiben auf der Bank.',
            ],
            'dr-wolff-crunch-front' => [
                'Auf der Crunch-Bank die Füße abstützen. Die Schulterblätter anheben und den Oberkörper wieder kontrolliert ablegen.',
                'Die Bewegung aus dem Rumpf führen. Kopf und Nacken entspannt halten.',
            ],
            'dr-wolff-rudern-sitzend' => [
                'Oberkörper an der Auflage stabilisieren. Die Griffe in Richtung Rippen ziehen und kontrolliert wieder vorführen.',
                'Die Brust bleibt am Polster. Die Schultern nicht hochziehen.',
            ],
            'dr-wolff-kreiselstand' => [
                'Auf das Balancebrett stellen und bei Bedarf an einem festen Geländer festhalten. Einen Fuß leicht vom Brett heben und anschließend wieder absetzen.',
                'Mit kleiner Bewegung beginnen und die Haltemöglichkeit griffbereit lassen.',
            ],
            'dr-wolff-aussenrotation' => [
                'Den Oberarm seitlich abstützen und den Ellenbogen beugen. Den Unterarm gegen leichten Widerstand nach oben drehen und kontrolliert zurückführen.',
                'Der Oberarm bleibt auf der Auflage. Die Schulter nicht hochziehen.',
            ],
            'reha-nackenziehen-51' => [
                'Vor dem tiefen Kabelzug stehen und den Griff kontrolliert nach oben ziehen. Anschließend die Arme wieder absenken.',
                'Die Zuglänge so wählen, dass die Schultern sich frei bewegen. Den Oberkörper stabil halten.',
            ],
        ] as $slug => [$description, $notes]) {
            $this->addSql('UPDATE exercises SET description = ?, special_features = ? WHERE seo_link = ?', [$description, $notes, $slug]);
        }
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The older device-specific descriptions cannot be recovered from the neutral descriptions.');
    }
}
