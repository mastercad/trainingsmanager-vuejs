<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261216111000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Allow a Trainingsmanager account to be linked to one Kaderblick identity.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE users ADD kaderblick_subject VARCHAR(255) DEFAULT NULL, ADD UNIQUE INDEX UN_users_kaderblick_subject (kaderblick_subject)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE users DROP INDEX UN_users_kaderblick_subject, DROP kaderblick_subject');
    }
}
