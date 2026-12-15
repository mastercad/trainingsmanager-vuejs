<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214200000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Explain the separate movements illustrated for combined exercise entries.';
    }

    public function up(Schema $schema): void
    {
        foreach ([
            'reha-bankdruecken-rueckenziehen-58' => 'Links: Brustdrücken. Die Griffe nach vorne drücken und kontrolliert zurückführen. Rechts: Rudern. Die Griffe zu den unteren Rippen ziehen und kontrolliert vorführen.',
            'reha-armbeugen-armstrecken-56' => 'Links: Armbeugen an der Scottbank. Die Ellenbogen beugen und langsam wieder strecken. Rechts: Armstrecken am Kabel. Die Ellenbogen am Oberkörper halten und das Seil nach unten drücken.',
            'reha-rueckenstrecken-bauchcrunch-50' => 'Links: Rückenstrecken an der Bank. Den Rumpf bis zur Körperlinie aufrichten. Rechts: Bauchbeugen auf der Matte. Die Schulterblätter anheben und langsam wieder ablegen.',
            'reha-schulterdruecken-nackenzug-60' => 'Links: Schulterdrücken. Die Griffe kontrolliert nach oben drücken. Rechts: Latzug. Die Stange vor dem Kopf in Richtung obere Brust ziehen und langsam zurückführen.',
        ] as $slug => $description) {
            $this->addSql('UPDATE exercises SET description = ?, special_features = ? WHERE seo_link = ?', [
                $description,
                'Die Bilder zeigen zwei getrennte Übungen an üblichen Einzelgeräten. Wähle die Bewegung passend zu deinem Plan.',
                $slug,
            ]);
        }
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The earlier compound instructions cannot be inferred from the illustrated variants.');
    }
}
