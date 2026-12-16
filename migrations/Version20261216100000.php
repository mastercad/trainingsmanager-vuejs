<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261216100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create owner-scoped training export credentials and single-use authorization grants.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql("CREATE TABLE training_export_tokens (digest VARCHAR(64) NOT NULL, owner_id CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', label VARCHAR(80) NOT NULL, application VARCHAR(32) DEFAULT NULL, created_at BIGINT NOT NULL, last_used_at BIGINT DEFAULT NULL, INDEX IDX_A6C3E7107E3C61F9 (owner_id), PRIMARY KEY(digest), CONSTRAINT FK_A6C3E7107E3C61F9 FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB");
        $this->addSql("CREATE TABLE training_export_grants (digest VARCHAR(64) NOT NULL, owner_id CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', challenge VARCHAR(64) NOT NULL, expires_at BIGINT NOT NULL, INDEX IDX_683431487E3C61F9 (owner_id), PRIMARY KEY(digest), CONSTRAINT FK_683431487E3C61F9 FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB");
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE training_export_grants');
        $this->addSql('DROP TABLE training_export_tokens');
    }
}
