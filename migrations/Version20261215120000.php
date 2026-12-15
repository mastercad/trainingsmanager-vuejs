<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215120000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Remove the legacy duplicate Hackenschmidt squat from exercise discovery while retaining its ID.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql(
            "UPDATE exercises legacy JOIN exercises canonical ON canonical.seo_link = 'hackenschmidt-kniebeuge' AND canonical.catalog_selectable = 1
             SET legacy.catalog_selectable = 0 WHERE legacy.seo_link = 'hackenschmidtkniebeuge'"
        );
    }

    public function down(Schema $schema): void
    {
        $this->addSql("UPDATE exercises SET catalog_selectable = 1 WHERE seo_link = 'hackenschmidtkniebeuge'");
    }
}
