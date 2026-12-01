CREATE TABLE `feed_replies` (
	`id` integer PRIMARY KEY NOT NULL,
	`feed_item_id` integer NOT NULL,
	`text` text NOT NULL,
	`created_at` text,
	`author` text NOT NULL,
	`source` text NOT NULL,
	`account` text,
	`address` text,
	`remote_id` text,
	FOREIGN KEY (`feed_item_id`) REFERENCES `activity`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `feed_replies_thread` ON `feed_replies` (`feed_item_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `feed_replies_receipt` ON `feed_replies` (`source`,`account`,`address`,`remote_id`);--> statement-breakpoint
INSERT INTO feed_replies(id,feed_item_id,text,author,source,account,address,remote_id)
SELECT r.id,d.feed_item_id,r.body,d.recipient,d.sink,r.account,r.chat,r.message
FROM channel_replies r JOIN deliveries d ON d.id=r.delivery;
--> statement-breakpoint
DROP TABLE `channel_replies`;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_deliveries` (
	`id` text PRIMARY KEY NOT NULL,
	`dir` text,
	`feed_item_id` integer,
	`recipient` text,
	`sink` text DEFAULT 'telegram' NOT NULL,
	`address` text,
	`account` text,
	`remote_id` text,
	`reply_id` integer,
	`root_delivery` text,
	`body` text,
	`state` text,
	`tries` integer DEFAULT 0,
	`due` integer,
	`detail` text,
	FOREIGN KEY (`feed_item_id`) REFERENCES `activity`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reply_id`) REFERENCES `feed_replies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_deliveries`("id", "dir", "feed_item_id", "recipient", "sink", "address", "account", "remote_id", "reply_id", "root_delivery", "body", "state", "tries", "due", "detail") SELECT "id", "dir", "feed_item_id", "recipient", "sink", "address", "account", "remote_id", NULL, NULL, "body", "state", "tries", "due", "detail" FROM `deliveries`;--> statement-breakpoint
DROP TABLE `deliveries`;--> statement-breakpoint
ALTER TABLE `__new_deliveries` RENAME TO `deliveries`;--> statement-breakpoint
PRAGMA foreign_keys=ON;