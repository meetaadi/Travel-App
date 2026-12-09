ALTER TABLE users ADD COLUMN profile_visibility ENUM('private','followers','public') NOT NULL DEFAULT 'public';
ALTER TABLE plans ADD COLUMN start_date DATE NULL;
ALTER TABLE plans ADD COLUMN end_date DATE NULL;
ALTER TABLE plans ADD COLUMN route_summary VARCHAR(500) NOT NULL DEFAULT '';
ALTER TABLE plans ADD COLUMN notes TEXT NULL;

CREATE TABLE IF NOT EXISTS places (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(180) NOT NULL,
  name VARCHAR(120) NOT NULL,
  country VARCHAR(80) NOT NULL,
  country_code CHAR(2) NOT NULL DEFAULT '',
  summary VARCHAR(500) NOT NULL DEFAULT '',
  history_notes TEXT NOT NULL,
  culture_notes TEXT NOT NULL,
  food_notes TEXT NOT NULL,
  travel_tips TEXT NOT NULL,
  image_ref VARCHAR(160) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_places_slug (slug),
  KEY ix_places_country_name (country, name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS plan_places (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  plan_id BIGINT UNSIGNED NOT NULL,
  place_id BIGINT UNSIGNED NULL,
  stop_name VARCHAR(120) NOT NULL,
  position SMALLINT UNSIGNED NOT NULL,
  visit_date DATE NULL,
  notes VARCHAR(1000) NOT NULL DEFAULT '',
  UNIQUE KEY uq_plan_places_position (plan_id, position),
  CONSTRAINT fk_plan_places_plan FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE,
  CONSTRAINT fk_plan_places_place FOREIGN KEY (place_id) REFERENCES places(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS post_shares (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  post_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_post_shares_post (post_id, created_at),
  CONSTRAINT fk_post_shares_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_post_shares_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  recipient_id BIGINT UNSIGNED NOT NULL,
  actor_id BIGINT UNSIGNED NOT NULL,
  event_type ENUM('cheer','comment','follow','reshare','post','plan') NOT NULL,
  post_id BIGINT UNSIGNED NULL,
  plan_id BIGINT UNSIGNED NULL,
  message VARCHAR(180) NOT NULL DEFAULT '',
  read_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_notifications_inbox (recipient_id, read_at, created_at),
  CONSTRAINT fk_notifications_recipient FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_plan FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE
) ENGINE=InnoDB;
