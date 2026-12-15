<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261215143000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Persist and share editable movement patterns with stable keys.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE movement_patterns (
            id VARCHAR(32) NOT NULL, label VARCHAR(80) NOT NULL, counterpart VARCHAR(32) DEFAULT NULL,
            pair_label VARCHAR(80) DEFAULT NULL, pair_side VARCHAR(40) DEFAULT NULL,
            primary_side TINYINT(1) NOT NULL, PRIMARY KEY (id), UNIQUE INDEX UNIQ_MOVEMENT_LABEL (label)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
        // Carry forward existing referenced IDs until the catalogue fixture supplies their labels.
        $this->addSql('INSERT INTO movement_patterns (id, label, primary_side)
            SELECT DISTINCT movement_pattern, movement_pattern, -1 FROM exercises WHERE movement_pattern IS NOT NULL');
        $this->addSql("INSERT INTO movement_patterns (id, label, primary_side)
            SELECT CONCAT('custom-', LEFT(SHA2(LOWER(movement_label), 256), 24)), movement_label, 0
            FROM exercises WHERE movement_label IS NOT NULL ORDER BY id
            ON DUPLICATE KEY UPDATE primary_side = movement_patterns.primary_side");
        $this->addSql('UPDATE exercises e JOIN movement_patterns m ON m.label = e.movement_label
            SET e.movement_pattern = m.id WHERE e.movement_label IS NOT NULL');
        $this->addSql('ALTER TABLE exercises DROP movement_label,
            ADD CONSTRAINT FK_EXERCISE_MOVEMENT FOREIGN KEY (movement_pattern) REFERENCES movement_patterns (id)');
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('The movement catalogue can contain user-defined entries and edited labels.');
    }
}
