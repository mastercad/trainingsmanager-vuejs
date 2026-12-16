<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261216115000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Store private training equipment and dated body measurements.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE device_options ADD measurement JSON DEFAULT NULL');
        $this->addSql("CREATE TABLE training_profile_equipment (owner_id CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', device_id INT UNSIGNED NOT NULL, PRIMARY KEY(owner_id, device_id), INDEX (device_id), FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE, FOREIGN KEY (device_id) REFERENCES devices (id) ON DELETE CASCADE) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB");
        $this->addSql("CREATE TABLE training_body_measurements (owner_id CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', measured_on DATE NOT NULL, measurements JSON NOT NULL, PRIMARY KEY(owner_id, measured_on), FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB");
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE training_body_measurements');
        $this->addSql('DROP TABLE training_profile_equipment');
        $this->addSql('ALTER TABLE device_options DROP measurement');
    }
}
