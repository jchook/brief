CREATE TABLE `subscriptions` (
	`dir` text NOT NULL,
	`recipient` text NOT NULL,
	`min_urgency` text NOT NULL,
	PRIMARY KEY(`dir`, `recipient`)
);
--> statement-breakpoint
ALTER TABLE `activity` ADD `urgency` text DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE `deliveries` ADD `feed_item_id` integer REFERENCES activity(id);