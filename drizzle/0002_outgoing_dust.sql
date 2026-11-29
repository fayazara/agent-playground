CREATE TABLE `activity_log` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`id` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`channel` text NOT NULL,
	`actor_type` text NOT NULL,
	`actor_id` text,
	`actor_name` text,
	`action` text NOT NULL,
	`summary` text NOT NULL,
	`input` text,
	`outcome` text DEFAULT 'ok' NOT NULL,
	`error_code` text,
	`error_message` text,
	`http_status` integer,
	`duration_ms` integer,
	`user_agent` text,
	`country` text,
	`agent_id` text,
	`agent_vendor` text,
	`agent_label` text,
	`agent_confidence` text,
	`agent_signals` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `activity_log_id_idx` ON `activity_log` (`id`);--> statement-breakpoint
CREATE INDEX `activity_log_user_idx` ON `activity_log` (`user_id`,`seq`);--> statement-breakpoint
ALTER TABLE `agent_limits` ADD `client_info` text;