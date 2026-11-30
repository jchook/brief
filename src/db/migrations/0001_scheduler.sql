CREATE TABLE IF NOT EXISTS `deliveries` (
	`id` text PRIMARY KEY NOT NULL,
	`dir` text,
	`recipient` text,
	`body` text,
	`state` text,
	`tries` integer DEFAULT 0,
	`due` integer,
	`detail` text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `rules` (
	`dir` text,
	`name` text,
	`spec` text NOT NULL,
	`due` integer NOT NULL,
	PRIMARY KEY(`dir`, `name`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `wakes` (
	`id` text PRIMARY KEY NOT NULL,
	`dir` text NOT NULL,
	`at` integer NOT NULL,
	`deadline` integer NOT NULL,
	`note` text NOT NULL,
	`state` text NOT NULL,
	`detail` text,
	`reviewed` integer DEFAULT 0,
	`rule` text,
	`attempts` integer DEFAULT 0,
	`retry_at` integer DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `wake_state` ON `wakes` (`state`,`at`);