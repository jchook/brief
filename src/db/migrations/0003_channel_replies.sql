CREATE TABLE `channel_replies` (
	`id` integer PRIMARY KEY NOT NULL,
	`delivery` text NOT NULL,
	`account` text NOT NULL,
	`chat` text NOT NULL,
	`message` integer NOT NULL,
	`body` text NOT NULL,
	FOREIGN KEY (`delivery`) REFERENCES `deliveries`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `channel_reply_message` ON `channel_replies` (`account`,`chat`,`message`);--> statement-breakpoint
ALTER TABLE `deliveries` ADD `sink` text DEFAULT 'telegram' NOT NULL;--> statement-breakpoint
ALTER TABLE `deliveries` ADD `address` text;--> statement-breakpoint
ALTER TABLE `deliveries` ADD `account` text;--> statement-breakpoint
ALTER TABLE `deliveries` ADD `remote_id` integer;