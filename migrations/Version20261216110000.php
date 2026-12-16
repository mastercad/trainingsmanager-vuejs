<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261216110000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Allow a Trainingsmanager account to be linked to one Google identity.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE users ADD google_subject VARCHAR(255) DEFAULT NULL, ADD UNIQUE INDEX UN_users_google_subject (google_subject)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE users DROP INDEX UN_users_google_subject, DROP google_subject');
    }
}
