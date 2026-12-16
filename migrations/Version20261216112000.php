<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261216112000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Store editable goal-specific exercise prescriptions.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercises ADD prescriptions JSON DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE exercises DROP prescriptions');
    }
}
