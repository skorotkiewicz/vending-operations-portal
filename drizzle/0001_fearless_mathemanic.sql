CREATE TABLE `app_setting` (
	`id` text PRIMARY KEY DEFAULT 'main' NOT NULL,
	`business_name` text DEFAULT 'Vending Operations' NOT NULL,
	`currency_code` text DEFAULT 'EUR' NOT NULL,
	`timezone` text DEFAULT 'Europe/Berlin' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `audit_event` (
	`id` text PRIMARY KEY NOT NULL,
	`occurred_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`actor_user_id` text,
	`actor_name_snapshot` text NOT NULL,
	`actor_email_snapshot` text,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`summary` text NOT NULL,
	`before_json` text,
	`after_json` text,
	`metadata_json` text,
	`location_id` text,
	`machine_id` text,
	FOREIGN KEY (`actor_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`machine_id`) REFERENCES `machine`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `audit_event_occurred_idx` ON `audit_event` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `audit_event_actor_occurred_idx` ON `audit_event` (`actor_user_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `audit_event_entity_occurred_idx` ON `audit_event` (`entity_type`,`entity_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `audit_event_location_occurred_idx` ON `audit_event` (`location_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `audit_event_machine_occurred_idx` ON `audit_event` (`machine_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `city` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`country_code` text DEFAULT 'DE' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`archived_at` integer,
	CONSTRAINT "city_name_not_empty" CHECK(length(trim("city"."name")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `city_name_country_unique` ON `city` (`name`,`country_code`);--> statement-breakpoint
CREATE TABLE `inventory_movement` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`location_id` text,
	`machine_id` text,
	`slot_id` text,
	`service_visit_id` text,
	`type` text NOT NULL,
	`quantity_delta` integer NOT NULL,
	`reason` text NOT NULL,
	`actor_user_id` text,
	`actor_name_snapshot` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`machine_id`) REFERENCES `machine`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`slot_id`) REFERENCES `machine_slot`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`service_visit_id`) REFERENCES `service_visit`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`actor_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "inventory_movement_non_zero" CHECK("inventory_movement"."quantity_delta" <> 0)
);
--> statement-breakpoint
CREATE INDEX `inventory_movement_location_created_idx` ON `inventory_movement` (`location_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `inventory_movement_machine_created_idx` ON `inventory_movement` (`machine_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `inventory_movement_product_created_idx` ON `inventory_movement` (`product_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `location` (
	`id` text PRIMARY KEY NOT NULL,
	`city_id` text NOT NULL,
	`name` text NOT NULL,
	`address_line` text NOT NULL,
	`postal_code` text NOT NULL,
	`entry_instructions` text,
	`notes` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`archived_at` integer,
	FOREIGN KEY (`city_id`) REFERENCES `city`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "location_name_not_empty" CHECK(length(trim("location"."name")) > 0)
);
--> statement-breakpoint
CREATE INDEX `location_city_idx` ON `location` (`city_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `location_city_name_unique` ON `location` (`city_id`,`name`);--> statement-breakpoint
CREATE TABLE `location_inventory` (
	`id` text PRIMARY KEY NOT NULL,
	`location_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer DEFAULT 0 NOT NULL,
	`refill_threshold` integer DEFAULT 0 NOT NULL,
	`last_verified_at` integer,
	`last_verified_by_user_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`last_verified_by_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "location_inventory_quantity_non_negative" CHECK("location_inventory"."quantity" >= 0),
	CONSTRAINT "location_inventory_threshold_non_negative" CHECK("location_inventory"."refill_threshold" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `location_inventory_product_unique` ON `location_inventory` (`location_id`,`product_id`);--> statement-breakpoint
CREATE INDEX `location_inventory_product_idx` ON `location_inventory` (`product_id`);--> statement-breakpoint
CREATE TABLE `machine` (
	`id` text PRIMARY KEY NOT NULL,
	`location_id` text NOT NULL,
	`asset_code` text NOT NULL,
	`name` text NOT NULL,
	`manufacturer` text,
	`model` text,
	`position_notes` text,
	`condition` text DEFAULT 'operational' NOT NULL,
	`last_inspected_at` integer,
	`last_refilled_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`archived_at` integer,
	FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "machine_asset_code_not_empty" CHECK(length(trim("machine"."asset_code")) > 0),
	CONSTRAINT "machine_name_not_empty" CHECK(length(trim("machine"."name")) > 0),
	CONSTRAINT "machine_condition_valid" CHECK("machine"."condition" in ('operational', 'service_required', 'out_of_order', 'retired'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `machine_asset_code_unique` ON `machine` (`asset_code`);--> statement-breakpoint
CREATE INDEX `machine_location_idx` ON `machine` (`location_id`);--> statement-breakpoint
CREATE INDEX `machine_condition_idx` ON `machine` (`condition`);--> statement-breakpoint
CREATE TABLE `machine_issue` (
	`id` text PRIMARY KEY NOT NULL,
	`machine_id` text NOT NULL,
	`service_visit_id` text,
	`severity` text DEFAULT 'medium' NOT NULL,
	`description` text NOT NULL,
	`state` text DEFAULT 'open' NOT NULL,
	`reported_by_user_id` text,
	`reporter_name_snapshot` text NOT NULL,
	`reported_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`resolved_by_user_id` text,
	`resolver_name_snapshot` text,
	`resolved_at` integer,
	`resolution_note` text,
	FOREIGN KEY (`machine_id`) REFERENCES `machine`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`service_visit_id`) REFERENCES `service_visit`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`reported_by_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`resolved_by_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "machine_issue_description_not_empty" CHECK(length(trim("machine_issue"."description")) > 0),
	CONSTRAINT "machine_issue_severity_valid" CHECK("machine_issue"."severity" in ('low', 'medium', 'high', 'critical')),
	CONSTRAINT "machine_issue_state_valid" CHECK("machine_issue"."state" in ('open', 'resolved'))
);
--> statement-breakpoint
CREATE INDEX `machine_issue_machine_state_idx` ON `machine_issue` (`machine_id`,`state`);--> statement-breakpoint
CREATE INDEX `machine_issue_state_severity_idx` ON `machine_issue` (`state`,`severity`);--> statement-breakpoint
CREATE TABLE `machine_slot` (
	`id` text PRIMARY KEY NOT NULL,
	`machine_id` text NOT NULL,
	`product_id` text NOT NULL,
	`code` text NOT NULL,
	`capacity` integer NOT NULL,
	`target_quantity` integer NOT NULL,
	`refill_threshold` integer NOT NULL,
	`sale_price_override_minor` integer,
	`last_verified_quantity` integer DEFAULT 0 NOT NULL,
	`last_verified_at` integer,
	`last_verified_by_user_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`archived_at` integer,
	FOREIGN KEY (`machine_id`) REFERENCES `machine`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`last_verified_by_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "machine_slot_capacity_positive" CHECK("machine_slot"."capacity" > 0),
	CONSTRAINT "machine_slot_target_valid" CHECK("machine_slot"."target_quantity" >= 0 and "machine_slot"."target_quantity" <= "machine_slot"."capacity"),
	CONSTRAINT "machine_slot_threshold_valid" CHECK("machine_slot"."refill_threshold" >= 0 and "machine_slot"."refill_threshold" <= "machine_slot"."capacity"),
	CONSTRAINT "machine_slot_quantity_valid" CHECK("machine_slot"."last_verified_quantity" >= 0 and "machine_slot"."last_verified_quantity" <= "machine_slot"."capacity"),
	CONSTRAINT "machine_slot_override_non_negative" CHECK("machine_slot"."sale_price_override_minor" is null or "machine_slot"."sale_price_override_minor" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `machine_slot_code_unique` ON `machine_slot` (`machine_id`,`code`);--> statement-breakpoint
CREATE INDEX `machine_slot_product_idx` ON `machine_slot` (`product_id`);--> statement-breakpoint
CREATE TABLE `product` (
	`id` text PRIMARY KEY NOT NULL,
	`sku` text NOT NULL,
	`name` text NOT NULL,
	`category` text DEFAULT 'Snacks' NOT NULL,
	`purchase_price_minor` integer NOT NULL,
	`default_sale_price_minor` integer NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`archived_at` integer,
	CONSTRAINT "product_sku_not_empty" CHECK(length(trim("product"."sku")) > 0),
	CONSTRAINT "product_name_not_empty" CHECK(length(trim("product"."name")) > 0),
	CONSTRAINT "product_purchase_price_non_negative" CHECK("product"."purchase_price_minor" >= 0),
	CONSTRAINT "product_sale_price_non_negative" CHECK("product"."default_sale_price_minor" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `product_sku_unique` ON `product` (`sku`);--> statement-breakpoint
CREATE INDEX `product_category_idx` ON `product` (`category`);--> statement-breakpoint
CREATE TABLE `service_visit` (
	`id` text PRIMARY KEY NOT NULL,
	`machine_id` text NOT NULL,
	`performed_by_user_id` text,
	`performer_name_snapshot` text NOT NULL,
	`performer_email_snapshot` text,
	`state` text DEFAULT 'completed' NOT NULL,
	`started_at` integer NOT NULL,
	`completed_at` integer,
	`condition_before` text NOT NULL,
	`condition_after` text NOT NULL,
	`cash_collected_minor` integer,
	`counter_reading_before` integer,
	`counter_reading_after` integer,
	`notes` text,
	`idempotency_key` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`machine_id`) REFERENCES `machine`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`performed_by_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "service_visit_state_valid" CHECK("service_visit"."state" in ('in_progress', 'completed', 'cancelled')),
	CONSTRAINT "service_visit_cash_non_negative" CHECK("service_visit"."cash_collected_minor" is null or "service_visit"."cash_collected_minor" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `service_visit_idempotency_unique` ON `service_visit` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `service_visit_machine_completed_idx` ON `service_visit` (`machine_id`,`completed_at`);--> statement-breakpoint
CREATE INDEX `service_visit_employee_completed_idx` ON `service_visit` (`performed_by_user_id`,`completed_at`);--> statement-breakpoint
CREATE TABLE `service_visit_line` (
	`id` text PRIMARY KEY NOT NULL,
	`service_visit_id` text NOT NULL,
	`slot_id` text NOT NULL,
	`product_id` text,
	`product_sku_snapshot` text NOT NULL,
	`product_name_snapshot` text NOT NULL,
	`previous_verified_quantity` integer NOT NULL,
	`sellable_remaining_quantity` integer NOT NULL,
	`removed_quantity` integer NOT NULL,
	`refill_quantity` integer NOT NULL,
	`resulting_quantity` integer NOT NULL,
	`inferred_dispensed_quantity` integer NOT NULL,
	`purchase_price_minor_snapshot` integer NOT NULL,
	`sale_price_minor_snapshot` integer NOT NULL,
	`estimated_revenue_minor` integer NOT NULL,
	`estimated_cost_minor` integer NOT NULL,
	`estimated_gross_profit_minor` integer NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`service_visit_id`) REFERENCES `service_visit`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`slot_id`) REFERENCES `machine_slot`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "service_visit_line_quantities_non_negative" CHECK("service_visit_line"."previous_verified_quantity" >= 0 and "service_visit_line"."sellable_remaining_quantity" >= 0 and "service_visit_line"."removed_quantity" >= 0 and "service_visit_line"."refill_quantity" >= 0 and "service_visit_line"."resulting_quantity" >= 0 and "service_visit_line"."inferred_dispensed_quantity" >= 0),
	CONSTRAINT "service_visit_line_prices_non_negative" CHECK("service_visit_line"."purchase_price_minor_snapshot" >= 0 and "service_visit_line"."sale_price_minor_snapshot" >= 0 and "service_visit_line"."estimated_revenue_minor" >= 0 and "service_visit_line"."estimated_cost_minor" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `service_visit_line_slot_unique` ON `service_visit_line` (`service_visit_id`,`slot_id`);--> statement-breakpoint
CREATE INDEX `service_visit_line_product_idx` ON `service_visit_line` (`product_id`);--> statement-breakpoint
CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_userId_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	`impersonated_by` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `session_userId_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`role` text,
	`banned` integer DEFAULT false,
	`ban_reason` text,
	`ban_expires` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);--> statement-breakpoint
DROP TABLE `task`;--> statement-breakpoint
CREATE TRIGGER `audit_event_prevent_update`
BEFORE UPDATE ON `audit_event`
BEGIN
	SELECT RAISE(ABORT, 'audit events are immutable');
END;--> statement-breakpoint
CREATE TRIGGER `audit_event_prevent_delete`
BEFORE DELETE ON `audit_event`
BEGIN
	SELECT RAISE(ABORT, 'audit events are immutable');
END;
