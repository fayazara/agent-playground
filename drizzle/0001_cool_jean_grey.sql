CREATE TABLE `event_subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`principal` text NOT NULL,
	`name` text NOT NULL,
	`arguments` text NOT NULL,
	`url` text NOT NULL,
	`secret` text NOT NULL,
	`previous_secret` text,
	`previous_secret_until` integer,
	`cursor_seq` integer DEFAULT 0 NOT NULL,
	`expires_at` integer NOT NULL,
	`verified_at` integer,
	`active` integer DEFAULT true NOT NULL,
	`last_delivery_at` integer,
	`last_error` text,
	`failed_since` integer,
	`lease_until` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `event_subscriptions_user_idx` ON `event_subscriptions` (`user_id`);--> statement-breakpoint
CREATE INDEX `event_subscriptions_principal_url_idx` ON `event_subscriptions` (`principal`,`url`);--> statement-breakpoint
CREATE TABLE `payment_links` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_via` text NOT NULL,
	`client_id` text,
	`client_name` text,
	`status` text DEFAULT 'open' NOT NULL,
	`lines` text NOT NULL,
	`shipping_address` text NOT NULL,
	`shipping_method` text NOT NULL,
	`subtotal` integer NOT NULL,
	`shipping_cost` integer NOT NULL,
	`tax` integer NOT NULL,
	`total` integer NOT NULL,
	`note` text,
	`expires_at` integer NOT NULL,
	`order_id` text,
	`order_number` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`resolved_at` integer,
	`task_id` text,
	`callback_url` text,
	`callback_secret` text
);
--> statement-breakpoint
CREATE INDEX `payment_links_user_idx` ON `payment_links` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `payment_links_task_idx` ON `payment_links` (`task_id`);--> statement-breakpoint
CREATE TABLE `shop_events` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`id` text NOT NULL,
	`user_id` text NOT NULL,
	`type` text NOT NULL,
	`subject` text NOT NULL,
	`data` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shop_events_id_idx` ON `shop_events` (`id`);--> statement-breakpoint
CREATE INDEX `shop_events_user_idx` ON `shop_events` (`user_id`,`seq`);--> statement-breakpoint
ALTER TABLE `orders` ADD `payment_link_id` text;