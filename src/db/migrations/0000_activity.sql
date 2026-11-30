CREATE TABLE IF NOT EXISTS `activity` (
	`id` integer PRIMARY KEY NOT NULL,
	`project` text NOT NULL,
	`created_at` text NOT NULL,
	`text` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `activity_project_id` ON `activity` (`project`,`id`);