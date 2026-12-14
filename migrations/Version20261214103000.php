<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261214103000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the initial Trainingsmanager schema.';
    }

    public function isTransactional(): bool
    {
        return false;
    }

    public function up(Schema $schema): void
    {
        $this->addSql(<<<'SQL'
CREATE TABLE training_diary_x_training_plan_exercise (id INT UNSIGNED AUTO_INCREMENT NOT NULL, training_diary INT UNSIGNED DEFAULT NULL, training_plan_x_exercise INT UNSIGNED DEFAULT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', flag_finished TINYINT(1) NOT NULL, comment VARCHAR(255) NOT NULL, created DATETIME NOT NULL, updated DATETIME DEFAULT NULL, INDEX index_training_diary_x_training_plan_exercise_training_diary_fk (training_diary), INDEX training_diary_x_training_plan_exercise_create_user_fk (creator), INDEX training_diary_x_training_plan_exercise_id (id), INDEX training_diary_x_training_plan_exercise_t_p_x_e_fk (training_plan_x_exercise), INDEX training_diary_x_training_plan_exercise_update_user_fk (updater), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE training_plan_x_device_option (id INT UNSIGNED AUTO_INCREMENT NOT NULL, device_option INT UNSIGNED DEFAULT NULL, training_plan_x_exercise INT UNSIGNED DEFAULT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', option_value VARCHAR(255) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX training_plan_x_device_option_create_user_fk (creator), INDEX training_plan_x_device_option_device_option_fk (device_option), INDEX training_plan_x_device_option_training_plan_exercise_fk (training_plan_x_exercise), INDEX training_plan_x_device_option_update_user_fk (updater), UNIQUE INDEX unique_training_plan_x_device_option_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE refresh_tokens (id INT AUTO_INCREMENT NOT NULL, refresh_token VARCHAR(128) NOT NULL, username VARCHAR(255) NOT NULL, valid DATETIME NOT NULL, UNIQUE INDEX UNIQ_9BACE7E1C74F2195 (refresh_token), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE contact (id INT AUTO_INCREMENT NOT NULL, first_name VARCHAR(255) NOT NULL, last_name VARCHAR(255) NOT NULL, email_address VARCHAR(255) NOT NULL, PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE training_diary_x_device_option (id INT UNSIGNED AUTO_INCREMENT NOT NULL, device_option INT UNSIGNED DEFAULT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', training_plan_exercise INT UNSIGNED DEFAULT NULL, option_value VARCHAR(255) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX index_training_diary_x_device_option_create_user_fk (creator), INDEX index_training_diary_x_device_option_device_option_fk (device_option), INDEX index_training_diary_x_device_option_t_p_e_fk (training_plan_exercise), INDEX index_training_diary_x_device_option_update_user_fk (updater), UNIQUE INDEX unique_training_diary_x_device_option_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE training_diary_x_exercise_option (id INT UNSIGNED AUTO_INCREMENT NOT NULL, exercise_option INT UNSIGNED DEFAULT NULL, training_plan_exercise INT UNSIGNED DEFAULT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', option_value VARCHAR(255) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX index_training_diary_x_exercise_option_create_user_fk (creator), INDEX index_training_diary_x_exercise_option_exercise_option_fk (exercise_option), INDEX index_training_diary_x_exercise_option_t_d_x_e_fk (training_plan_exercise), INDEX index_training_diary_x_exercise_option_update_user_fk (updater), UNIQUE INDEX unique_training_diary_x_exercise_option_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE training_diaries (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', training_plan_x_exercise INT UNSIGNED DEFAULT NULL, comment TEXT DEFAULT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX index_training_diary_create_user_fk (creator), INDEX index_training_diary_training_plan_x_exercise_fk (training_plan_x_exercise), INDEX index_training_diary_update_user_fk (updater), INDEX training_diary_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE user_state (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(250) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX IDX_user_state_id (id), INDEX IDX_user_state_creator (creator), INDEX IDX_user_state_updater (updater), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE exercise_x_exercise_type (id INT UNSIGNED AUTO_INCREMENT NOT NULL, exercise INT UNSIGNED NOT NULL, exercise_type INT UNSIGNED NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX exercise_x_exercise_type_creator (creator), INDEX exercise_x_exercise_type_exercise (exercise), INDEX exercise_x_exercise_type_exercise_type (exercise_type), INDEX exercise_x_exercise_type_updater (updater), UNIQUE INDEX unique_exercise_x_exercise_type_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE device_x_device_option (id INT UNSIGNED AUTO_INCREMENT NOT NULL, device INT UNSIGNED NOT NULL, device_option INT UNSIGNED NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', device_option_value VARCHAR(255) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX device_x_device_option_creator (creator), INDEX device_x_device_option_device (device), INDEX device_x_device_option_device_option (device_option), INDEX device_x_device_option_updater (updater), UNIQUE INDEX unique_device_x_device_option_name (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE exercise_x_muscle (id INT AUTO_INCREMENT NOT NULL, exercise INT UNSIGNED DEFAULT NULL, muscle INT UNSIGNED DEFAULT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', muscle_use INT NOT NULL COMMENT 'Beanspruchung des Muskels', created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX exercise_x_muscle_creator (creator), INDEX exercise_x_muscle_exercise (exercise), INDEX exercise_x_muscle_id (id), INDEX exercise_x_muscle_muscle (muscle), INDEX exercise_x_muscle_updater (updater), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE device_x_device_group (id INT UNSIGNED AUTO_INCREMENT NOT NULL, device INT UNSIGNED NOT NULL, device_group INT UNSIGNED NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX device_x_device_group_creator (creator), INDEX device_x_device_group_device (device), INDEX device_x_device_group_device_group (device_group), INDEX device_x_device_group_id (id), INDEX device_x_device_group_updater (updater), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE exercise_x_device (id INT UNSIGNED AUTO_INCREMENT NOT NULL, exercise INT UNSIGNED NOT NULL, device INT UNSIGNED NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX exercise_x_device_creator (creator), INDEX exercise_x_device_device (device), INDEX exercise_x_device_updater (updater), INDEX index_exercise_x_device_exercise (exercise), UNIQUE INDEX unique_exercise_x_device_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE dashboards (id INT UNSIGNED AUTO_INCREMENT NOT NULL, user CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(50) NOT NULL, flag_active TINYINT(1) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX dashboard_creator (creator), INDEX dashboard_id (id), INDEX dashboard_updater (updater), INDEX dashboard_user (user), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE exercise_options (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(255) NOT NULL, default_value VARCHAR(255) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX exercise_option_creator (creator), INDEX exercise_option_updater (updater), UNIQUE INDEX exercise_option_name (name), UNIQUE INDEX unique_exercise_option_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE exercise_x_exercise_option (id INT UNSIGNED AUTO_INCREMENT NOT NULL, exercise INT UNSIGNED DEFAULT NULL, exercise_option INT UNSIGNED DEFAULT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', exercise_option_value VARCHAR(255) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX exercise_x_exercise_option_creator (creator), INDEX exercise_x_exercise_option_exercise (exercise), INDEX exercise_x_exercise_option_exercise_option (exercise_option), INDEX exercise_x_exercise_option_updater (updater), UNIQUE INDEX unique_uebung_x_uebung_option_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE widgets (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(50) NOT NULL, editable TINYINT(1) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX widget_create_user_fk (creator), INDEX widget_id (id), INDEX widget_update_user_fk (updater), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE muscle_x_muscle_group (id INT UNSIGNED AUTO_INCREMENT NOT NULL, muscle INT UNSIGNED NOT NULL, muscle_group INT UNSIGNED NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', strain INT NOT NULL COMMENT 'Beanspruchung des Muskels', created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX muscle_group_muscle (muscle), INDEX muscle_x_muscle_group_creator (creator), INDEX muscle_x_muscle_group_id (id), INDEX muscle_x_muscle_group_muscle_group (muscle_group), INDEX muscle_x_muscle_group_updater (updater), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE training_plans (id INT UNSIGNED AUTO_INCREMENT NOT NULL, user CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', training_plan_layout INT UNSIGNED DEFAULT NULL, parent INT UNSIGNED DEFAULT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(250) DEFAULT NULL, active TINYINT(1) NOT NULL COMMENT 'trainingsplan aktiv? damit nur der aktuellste angezeigt wird im tagebuch zum training', sorting INT DEFAULT 1 NOT NULL COMMENT 'ist für splitpläne gedacht um die reihenfolge zu beeinflussen', created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX training_plan_create_user_fk (creator), INDEX training_plan_id (id), INDEX training_plan_parent_fk (parent), INDEX training_plan_training_plan_layout_fk (training_plan_layout), INDEX training_plan_update_user_fk (updater), INDEX training_plan_user_fk (user), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE dashboard_x_widget (id INT UNSIGNED AUTO_INCREMENT NOT NULL, dashboard INT UNSIGNED DEFAULT NULL, widget INT UNSIGNED DEFAULT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', widget_type VARCHAR(250) NOT NULL, `order` INT UNSIGNED NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX dashboard_x_widget_creator (creator), INDEX dashboard_x_widget_dashboard (dashboard), INDEX dashboard_x_widget_id (id), INDEX dashboard_x_widget_updater (updater), INDEX dashboard_x_widget_widget (widget), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE device_options (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(255) NOT NULL, default_value VARCHAR(255) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX IDX_device_option_creator (creator), INDEX IDX_device_option_id (id), INDEX IDX_device_option_updater (updater), UNIQUE INDEX UN_device_option_name (name), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE device_groups (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(250) NOT NULL, seo_link VARCHAR(250) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX device_group_creator (creator), INDEX device_group_id (id), INDEX device_group_updater (updater), UNIQUE INDEX device_group_name (name), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE exercise_types (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(255) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX exercise_type_creator (creator), INDEX exercise_type_updater (updater), UNIQUE INDEX exercise_typ_name (name), UNIQUE INDEX unique_exercise_typ_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE muscle_groups (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(250) NOT NULL, seo_link VARCHAR(250) NOT NULL, color VARCHAR(250) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX muscle_group_creator (creator), INDEX muscle_group_id (id), INDEX muscle_group_updater (updater), UNIQUE INDEX unique_muscle_group_name (name), UNIQUE INDEX unique_muscle_group_seo_link (seo_link), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE muscles (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(250) NOT NULL, seo_link VARCHAR(250) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX muscle_creator (creator), INDEX muscle_id (id), INDEX muscle_updater (updater), UNIQUE INDEX muscle_name (name), UNIQUE INDEX muscle_seo_link (seo_link), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE exercises (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(250) NOT NULL, seo_link VARCHAR(250) NOT NULL, description TEXT NOT NULL, special_features TEXT NOT NULL COMMENT 'Besonderheiten', preview_picture_path VARCHAR(250) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX IDX_exercise_creator (creator), INDEX IDX_exercise_id (id), INDEX IDX_exercise_updater (updater), UNIQUE INDEX UN_exercise_name (name), UNIQUE INDEX UN_exercise_seo_link (seo_link), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE training_plan_layouts (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(250) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX training_plan_layout_create_user_fk (creator), INDEX training_plan_layout_id (id), INDEX training_plan_layout_update_user_fk (updater), UNIQUE INDEX trainingsplan_layout_name (name), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE devices (id INT UNSIGNED AUTO_INCREMENT NOT NULL, creator CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', name VARCHAR(250) DEFAULT NULL, seo_link VARCHAR(250) NOT NULL, preview_picture_path VARCHAR(250) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX device_id (id), INDEX device_creator (creator), INDEX device_updater (updater), UNIQUE INDEX unique_device_name (name), UNIQUE INDEX unique_device_seo_link (seo_link), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE users (id CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', creator CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', state INT UNSIGNED DEFAULT NULL, updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', first_name VARCHAR(250) NOT NULL, last_name VARCHAR(250) NOT NULL, email VARCHAR(250) NOT NULL, login VARCHAR(250) NOT NULL, profile_picture_path VARCHAR(255) DEFAULT NULL, password VARCHAR(250) NOT NULL, roles JSON NOT NULL, facebook_id VARCHAR(250) DEFAULT NULL, twitter_id VARCHAR(250) DEFAULT NULL, google_plus_id VARCHAR(250) DEFAULT NULL, session_timeout INT DEFAULT NULL, last_login DATETIME DEFAULT NULL, login_count INT DEFAULT NULL, session_id VARCHAR(250) DEFAULT NULL, flag_logged_in TINYINT(1) NOT NULL, flag_multilogin TINYINT(1) DEFAULT NULL, validate_hash VARCHAR(250) DEFAULT NULL, created DATETIME NOT NULL, updated DATETIME DEFAULT NULL, INDEX IDX_users_id (id), INDEX IDX_users_state (state), INDEX IDX_users_creator (creator), INDEX IDX_users_updater (updater), UNIQUE INDEX UN_users_login (login), UNIQUE INDEX UN_users_email (email), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE exercise_x_device_option (id INT UNSIGNED AUTO_INCREMENT NOT NULL, exercise INT UNSIGNED NOT NULL, device_option INT UNSIGNED NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', device_option_value VARCHAR(255) NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX exercise_x_device_option_creator (creator), INDEX exercise_x_device_option_device_option (device_option), INDEX exercise_x_device_option_updater (updater), INDEX IDX_B9816180AEDAD51C (exercise), UNIQUE INDEX exercise_id_device_option_id (exercise, device_option), UNIQUE INDEX unique_exercise_x_device_option_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE training_plan_x_exercise_option (id INT UNSIGNED AUTO_INCREMENT NOT NULL, exercise_option INT UNSIGNED DEFAULT NULL, training_plan_x_exercise INT UNSIGNED DEFAULT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', option_value VARCHAR(255) NOT NULL, created DATETIME NOT NULL, updated DATETIME DEFAULT NULL, INDEX training_plan_x_exercise_option_create_user_fk (creator), INDEX training_plan_x_exercise_option_exercise_option_fk (exercise_option), INDEX training_plan_x_exercise_option_training_plan_exercise_fk (training_plan_x_exercise), INDEX training_plan_x_exercise_option_update_user_fk (updater), UNIQUE INDEX unique_training_plan_x_exercise_option_id (id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
CREATE TABLE training_plan_x_exercise (id INT UNSIGNED AUTO_INCREMENT NOT NULL, exercise INT UNSIGNED NOT NULL, training_plan INT UNSIGNED NOT NULL, creator CHAR(36) NOT NULL COMMENT '(DC2Type:uuid)', updater CHAR(36) DEFAULT NULL COMMENT '(DC2Type:uuid)', exercise_order INT DEFAULT 0 NOT NULL COMMENT 'ist gedacht um die reihenfolge der übungen nachträglich noch ändern zu können', remark TEXT NOT NULL, created DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL, updated DATETIME DEFAULT NULL, INDEX IDX_training_plan_x_exercise_creator (creator), INDEX IDX_training_plan_x_exercise_id (id), INDEX IDX_training_plan_x_exercise_training_plan (training_plan), INDEX IDX_training_plan_x_exercise_updater (updater), INDEX IDX_training_plan_x_exercise_exercise (exercise), UNIQUE INDEX training_plan_exercise (exercise, training_plan), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_training_plan_exercise ADD CONSTRAINT FK_8DB0DC557EA1678F FOREIGN KEY (training_diary) REFERENCES training_diaries (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_training_plan_exercise ADD CONSTRAINT FK_8DB0DC55B83DAAE5 FOREIGN KEY (training_plan_x_exercise) REFERENCES training_plan_x_exercise (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_training_plan_exercise ADD CONSTRAINT FK_8DB0DC55BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_training_plan_exercise ADD CONSTRAINT FK_8DB0DC55324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_device_option ADD CONSTRAINT FK_4FDB80BF899671AB FOREIGN KEY (device_option) REFERENCES device_options (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_device_option ADD CONSTRAINT FK_4FDB80BFB83DAAE5 FOREIGN KEY (training_plan_x_exercise) REFERENCES training_plan_x_exercise (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_device_option ADD CONSTRAINT FK_4FDB80BFBC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_device_option ADD CONSTRAINT FK_4FDB80BF324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_device_option ADD CONSTRAINT FK_C827C2D899671AB FOREIGN KEY (device_option) REFERENCES device_options (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_device_option ADD CONSTRAINT FK_C827C2DBC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_device_option ADD CONSTRAINT FK_C827C2D324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_device_option ADD CONSTRAINT FK_C827C2DDE168DF7 FOREIGN KEY (training_plan_exercise) REFERENCES training_plan_x_exercise (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_exercise_option ADD CONSTRAINT FK_3CA153BF2FC995DB FOREIGN KEY (exercise_option) REFERENCES exercise_options (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_exercise_option ADD CONSTRAINT FK_3CA153BFDE168DF7 FOREIGN KEY (training_plan_exercise) REFERENCES training_plan_x_exercise (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_exercise_option ADD CONSTRAINT FK_3CA153BFBC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diary_x_exercise_option ADD CONSTRAINT FK_3CA153BF324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diaries ADD CONSTRAINT FK_E3B40035BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diaries ADD CONSTRAINT FK_E3B40035324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_diaries ADD CONSTRAINT FK_E3B40035B83DAAE5 FOREIGN KEY (training_plan_x_exercise) REFERENCES training_plan_x_exercise (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE user_state ADD CONSTRAINT FK_415129A3BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE user_state ADD CONSTRAINT FK_415129A3324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_exercise_type ADD CONSTRAINT FK_E5EC25B0AEDAD51C FOREIGN KEY (exercise) REFERENCES exercises (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_exercise_type ADD CONSTRAINT FK_E5EC25B0D5FB359B FOREIGN KEY (exercise_type) REFERENCES exercise_types (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_exercise_type ADD CONSTRAINT FK_E5EC25B0BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_exercise_type ADD CONSTRAINT FK_E5EC25B0324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_x_device_option ADD CONSTRAINT FK_5460E26392FB68E FOREIGN KEY (device) REFERENCES devices (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_x_device_option ADD CONSTRAINT FK_5460E263899671AB FOREIGN KEY (device_option) REFERENCES device_options (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_x_device_option ADD CONSTRAINT FK_5460E263BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_x_device_option ADD CONSTRAINT FK_5460E263324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_muscle ADD CONSTRAINT FK_8BB5D4B6AEDAD51C FOREIGN KEY (exercise) REFERENCES exercises (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_muscle ADD CONSTRAINT FK_8BB5D4B6F31119EF FOREIGN KEY (muscle) REFERENCES muscles (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_muscle ADD CONSTRAINT FK_8BB5D4B6BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_muscle ADD CONSTRAINT FK_8BB5D4B6324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_x_device_group ADD CONSTRAINT FK_50AAA5CD92FB68E FOREIGN KEY (device) REFERENCES devices (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_x_device_group ADD CONSTRAINT FK_50AAA5CDAB45A4A2 FOREIGN KEY (device_group) REFERENCES device_groups (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_x_device_group ADD CONSTRAINT FK_50AAA5CDBC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_x_device_group ADD CONSTRAINT FK_50AAA5CD324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_device ADD CONSTRAINT FK_718B7BD7AEDAD51C FOREIGN KEY (exercise) REFERENCES exercises (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_device ADD CONSTRAINT FK_718B7BD792FB68E FOREIGN KEY (device) REFERENCES devices (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_device ADD CONSTRAINT FK_718B7BD7BC06EA63 FOREIGN KEY (creator) REFERENCES users (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_device ADD CONSTRAINT FK_718B7BD7324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE dashboards ADD CONSTRAINT FK_A83421DA8D93D649 FOREIGN KEY (user) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE dashboards ADD CONSTRAINT FK_A83421DABC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE dashboards ADD CONSTRAINT FK_A83421DA324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_options ADD CONSTRAINT FK_A200DC2BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_options ADD CONSTRAINT FK_A200DC2324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_exercise_option ADD CONSTRAINT FK_440E48C1AEDAD51C FOREIGN KEY (exercise) REFERENCES exercises (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_exercise_option ADD CONSTRAINT FK_440E48C12FC995DB FOREIGN KEY (exercise_option) REFERENCES exercise_options (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_exercise_option ADD CONSTRAINT FK_440E48C1BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_exercise_option ADD CONSTRAINT FK_440E48C1324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE widgets ADD CONSTRAINT FK_9D58E4C1BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE widgets ADD CONSTRAINT FK_9D58E4C1324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE muscle_x_muscle_group ADD CONSTRAINT FK_79B152CCF31119EF FOREIGN KEY (muscle) REFERENCES muscles (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE muscle_x_muscle_group ADD CONSTRAINT FK_79B152CC323D098E FOREIGN KEY (muscle_group) REFERENCES muscle_groups (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE muscle_x_muscle_group ADD CONSTRAINT FK_79B152CCBC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE muscle_x_muscle_group ADD CONSTRAINT FK_79B152CC324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plans ADD CONSTRAINT FK_DABD12BC8D93D649 FOREIGN KEY (user) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plans ADD CONSTRAINT FK_DABD12BC2A090947 FOREIGN KEY (training_plan_layout) REFERENCES training_plan_layouts (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plans ADD CONSTRAINT FK_DABD12BC3D8E604F FOREIGN KEY (parent) REFERENCES training_plans (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plans ADD CONSTRAINT FK_DABD12BCBC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plans ADD CONSTRAINT FK_DABD12BC324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE dashboard_x_widget ADD CONSTRAINT FK_BE5FCBC65C94FFF8 FOREIGN KEY (dashboard) REFERENCES dashboards (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE dashboard_x_widget ADD CONSTRAINT FK_BE5FCBC685F91ED0 FOREIGN KEY (widget) REFERENCES widgets (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE dashboard_x_widget ADD CONSTRAINT FK_BE5FCBC6BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE dashboard_x_widget ADD CONSTRAINT FK_BE5FCBC6324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_options ADD CONSTRAINT FK_5A83231ABC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_options ADD CONSTRAINT FK_5A83231A324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_groups ADD CONSTRAINT FK_237D486BBC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE device_groups ADD CONSTRAINT FK_237D486B324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_types ADD CONSTRAINT FK_7C067EF2BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_types ADD CONSTRAINT FK_7C067EF2324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE muscle_groups ADD CONSTRAINT FK_113C5C25BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE muscle_groups ADD CONSTRAINT FK_113C5C25324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE muscles ADD CONSTRAINT FK_2B4821FBBC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE muscles ADD CONSTRAINT FK_2B4821FB324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercises ADD CONSTRAINT FK_FA14991BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercises ADD CONSTRAINT FK_FA14991324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_layouts ADD CONSTRAINT FK_F39C1231BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_layouts ADD CONSTRAINT FK_F39C1231324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE devices ADD CONSTRAINT FK_11074E9ABC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE devices ADD CONSTRAINT FK_11074E9A324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE users ADD CONSTRAINT FK_1483A5E9BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE users ADD CONSTRAINT FK_1483A5E9A393D2FB FOREIGN KEY (state) REFERENCES user_state (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE users ADD CONSTRAINT FK_1483A5E9324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_device_option ADD CONSTRAINT FK_B9816180AEDAD51C FOREIGN KEY (exercise) REFERENCES exercises (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_device_option ADD CONSTRAINT FK_B9816180899671AB FOREIGN KEY (device_option) REFERENCES device_options (id) ON DELETE CASCADE
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_device_option ADD CONSTRAINT FK_B9816180BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE exercise_x_device_option ADD CONSTRAINT FK_B9816180324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_exercise_option ADD CONSTRAINT FK_CBDD46492FC995DB FOREIGN KEY (exercise_option) REFERENCES exercise_options (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_exercise_option ADD CONSTRAINT FK_CBDD4649B83DAAE5 FOREIGN KEY (training_plan_x_exercise) REFERENCES training_plan_x_exercise (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_exercise_option ADD CONSTRAINT FK_CBDD4649BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_exercise_option ADD CONSTRAINT FK_CBDD4649324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_exercise ADD CONSTRAINT FK_B83DAAE5AEDAD51C FOREIGN KEY (exercise) REFERENCES exercises (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_exercise ADD CONSTRAINT FK_B83DAAE5D2C01C3E FOREIGN KEY (training_plan) REFERENCES training_plans (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_exercise ADD CONSTRAINT FK_B83DAAE5BC06EA63 FOREIGN KEY (creator) REFERENCES users (id)
SQL
        );
        $this->addSql(<<<'SQL'
ALTER TABLE training_plan_x_exercise ADD CONSTRAINT FK_B83DAAE5324F23A6 FOREIGN KEY (updater) REFERENCES users (id)
SQL
        );
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException();
    }
}
