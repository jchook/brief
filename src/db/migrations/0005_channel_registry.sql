CREATE TABLE `channels` (
	`name` text PRIMARY KEY NOT NULL,
	`sink` text NOT NULL,
	`address` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE subscriptions RENAME TO legacy_channel_preferences;--> statement-breakpoint
CREATE TABLE `subscriptions` (
	`dir` text NOT NULL,
	`recipient` text NOT NULL,
	`min_urgency` text NOT NULL,
	PRIMARY KEY(`dir`, `recipient`),
	FOREIGN KEY (`recipient`) REFERENCES `channels`(`name`) ON UPDATE no action ON DELETE no action
);
