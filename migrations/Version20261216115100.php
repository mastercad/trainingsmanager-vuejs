<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261216115100 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Persist plan exercise settings per device and option.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE training_plan_x_exercise ADD device_targets JSON DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE training_plan_x_exercise DROP device_targets');
    }
}
