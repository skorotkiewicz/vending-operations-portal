INSERT OR IGNORE INTO app_setting (
	id, business_name, currency_code, timezone
) VALUES (
	'main', 'Vending Operations', 'EUR', 'Europe/Berlin'
);

INSERT OR IGNORE INTO city (id, name, country_code) VALUES
	('city-berlin', 'Berlin', 'DE'),
	('city-potsdam', 'Potsdam', 'DE'),
	('city-leipzig', 'Leipzig', 'DE');

INSERT OR IGNORE INTO location (
	id, city_id, name, address_line, postal_code, entry_instructions, notes
) VALUES
	('loc-nordhafen', 'city-berlin', 'Nordhafen Works', 'Heidestraße 34', '10557', 'Reception has the service key.', 'Busy weekday office location.'),
	('loc-campus', 'city-berlin', 'Mitte Tech Campus', 'Chausseestraße 88', '10115', 'Use staff entrance after 18:00.', 'Machines are on floors 1 and 3.'),
	('loc-havel', 'city-potsdam', 'Havel Clinic', 'Jägerallee 12', '14469', 'Check in with facilities.', 'Quiet refill window: 14:00–16:00.'),
	('loc-depot', 'city-leipzig', 'Central Logistics Hub', 'Brandenburger Straße 2', '04103', 'Loading bay access with badge.', 'High-volume warehouse location.');

INSERT OR IGNORE INTO product (
	id, sku, name, category, purchase_price_minor, default_sale_price_minor
) VALUES
	('prod-mate', 'DR-MATE-05', 'Club Mate 0.5L', 'Drinks', 90, 220),
	('prod-water', 'DR-WATER-05', 'Mineral Water 0.5L', 'Drinks', 35, 150),
	('prod-cola', 'DR-COLA-05', 'Cola 0.5L', 'Drinks', 75, 210),
	('prod-chips', 'SN-CHIPS-S', 'Sea Salt Chips', 'Snacks', 65, 170),
	('prod-nuts', 'SN-NUTS-45', 'Roasted Almonds', 'Snacks', 95, 240),
	('prod-protein', 'SN-PROTEIN', 'Cocoa Protein Bar', 'Bars', 110, 260),
	('prod-gummy', 'SN-GUMMY-80', 'Fruit Gums', 'Sweets', 55, 160),
	('prod-choco', 'SN-CHOCO-50', 'Dark Chocolate', 'Sweets', 70, 190);

INSERT OR IGNORE INTO machine (
	id, location_id, asset_code, name, manufacturer, model, position_notes, condition,
	last_inspected_at, last_refilled_at
) VALUES
	('mach-nh-lobby', 'loc-nordhafen', 'BER-NH-01', 'Lobby Snacks', 'Sielaff', 'FK 185', 'Ground floor beside reception.', 'operational', cast(strftime('%s', 'now', '-2 days') as integer) * 1000, cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('mach-nh-cafe', 'loc-nordhafen', 'BER-NH-02', 'Café Drinks', 'Sielaff', 'Robimat', 'Second floor kitchenette.', 'service_required', cast(strftime('%s', 'now', '-5 days') as integer) * 1000, cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('mach-campus-1', 'loc-campus', 'BER-MT-01', 'Atrium Mix', 'Necta', 'Snakky', 'Main atrium, floor 1.', 'operational', cast(strftime('%s', 'now', '-1 day') as integer) * 1000, cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('mach-campus-3', 'loc-campus', 'BER-MT-02', 'Studio Drinks', 'Necta', 'Kikko', 'Floor 3 near meeting rooms.', 'operational', cast(strftime('%s', 'now', '-4 days') as integer) * 1000, cast(strftime('%s', 'now', '-4 days') as integer) * 1000),
	('mach-havel-er', 'loc-havel', 'POT-HC-01', 'Emergency Wing', 'Wurlitzer', 'IVM', 'Emergency waiting room.', 'out_of_order', cast(strftime('%s', 'now', '-8 days') as integer) * 1000, cast(strftime('%s', 'now', '-8 days') as integer) * 1000),
	('mach-depot', 'loc-depot', 'LEI-LH-01', 'Loading Hall', 'Sielaff', 'FK 170', 'Employee break zone.', 'operational', cast(strftime('%s', 'now', '-6 days') as integer) * 1000, cast(strftime('%s', 'now', '-6 days') as integer) * 1000);

INSERT OR IGNORE INTO machine_slot (
	id, machine_id, product_id, code, capacity, target_quantity, refill_threshold,
	last_verified_quantity, last_verified_at
) VALUES
	('slot-nh1-a1', 'mach-nh-lobby', 'prod-mate', 'A1', 20, 18, 6, 11, cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('slot-nh1-a2', 'mach-nh-lobby', 'prod-chips', 'A2', 18, 16, 5, 10, cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('slot-nh1-a3', 'mach-nh-lobby', 'prod-protein', 'A3', 16, 14, 4, 9, cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('slot-nh2-b1', 'mach-nh-cafe', 'prod-water', 'B1', 24, 22, 8, 13, cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('slot-nh2-b2', 'mach-nh-cafe', 'prod-cola', 'B2', 24, 22, 8, 13, cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('slot-nh2-b3', 'mach-nh-cafe', 'prod-mate', 'B3', 20, 18, 6, 8, cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('slot-mt1-c1', 'mach-campus-1', 'prod-gummy', 'C1', 20, 18, 6, 14, cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('slot-mt1-c2', 'mach-campus-1', 'prod-choco', 'C2', 18, 16, 5, 12, cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('slot-mt1-c3', 'mach-campus-1', 'prod-nuts', 'C3', 16, 14, 4, 11, cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('slot-mt2-d1', 'mach-campus-3', 'prod-water', 'D1', 24, 22, 8, 13, cast(strftime('%s', 'now', '-4 days') as integer) * 1000),
	('slot-mt2-d2', 'mach-campus-3', 'prod-cola', 'D2', 24, 22, 8, 12, cast(strftime('%s', 'now', '-4 days') as integer) * 1000),
	('slot-mt2-d3', 'mach-campus-3', 'prod-protein', 'D3', 16, 14, 4, 7, cast(strftime('%s', 'now', '-4 days') as integer) * 1000),
	('slot-hc-e1', 'mach-havel-er', 'prod-water', 'E1', 24, 22, 8, 2, cast(strftime('%s', 'now', '-8 days') as integer) * 1000),
	('slot-hc-e2', 'mach-havel-er', 'prod-chips', 'E2', 18, 16, 5, 3, cast(strftime('%s', 'now', '-8 days') as integer) * 1000),
	('slot-hc-e3', 'mach-havel-er', 'prod-choco', 'E3', 18, 16, 5, 1, cast(strftime('%s', 'now', '-8 days') as integer) * 1000),
	('slot-lh-f1', 'mach-depot', 'prod-water', 'F1', 24, 22, 8, 10, cast(strftime('%s', 'now', '-6 days') as integer) * 1000),
	('slot-lh-f2', 'mach-depot', 'prod-mate', 'F2', 20, 18, 6, 7, cast(strftime('%s', 'now', '-6 days') as integer) * 1000),
	('slot-lh-f3', 'mach-depot', 'prod-nuts', 'F3', 16, 14, 4, 7, cast(strftime('%s', 'now', '-6 days') as integer) * 1000);

INSERT OR IGNORE INTO location_inventory (
	id, location_id, product_id, quantity, refill_threshold, last_verified_at
) VALUES
	('inv-nh-mate', 'loc-nordhafen', 'prod-mate', 34, 20, cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('inv-nh-water', 'loc-nordhafen', 'prod-water', 38, 20, cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('inv-nh-cola', 'loc-nordhafen', 'prod-cola', 22, 18, cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('inv-nh-chips', 'loc-nordhafen', 'prod-chips', 19, 16, cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('inv-nh-protein', 'loc-nordhafen', 'prod-protein', 12, 12, cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('inv-campus-water', 'loc-campus', 'prod-water', 17, 20, cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('inv-campus-cola', 'loc-campus', 'prod-cola', 15, 18, cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('inv-campus-gummy', 'loc-campus', 'prod-gummy', 26, 14, cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('inv-campus-choco', 'loc-campus', 'prod-choco', 21, 14, cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('inv-campus-nuts', 'loc-campus', 'prod-nuts', 14, 12, cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('inv-campus-protein', 'loc-campus', 'prod-protein', 9, 12, cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('inv-havel-water', 'loc-havel', 'prod-water', 8, 18, cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('inv-havel-chips', 'loc-havel', 'prod-chips', 6, 14, cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('inv-havel-choco', 'loc-havel', 'prod-choco', 11, 12, cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('inv-depot-water', 'loc-depot', 'prod-water', 13, 24, cast(strftime('%s', 'now', '-4 days') as integer) * 1000),
	('inv-depot-mate', 'loc-depot', 'prod-mate', 7, 20, cast(strftime('%s', 'now', '-4 days') as integer) * 1000),
	('inv-depot-nuts', 'loc-depot', 'prod-nuts', 10, 12, cast(strftime('%s', 'now', '-4 days') as integer) * 1000);

INSERT OR IGNORE INTO service_visit (
	id, machine_id, performer_name_snapshot, state, started_at, completed_at,
	condition_before, condition_after, cash_collected_minor, idempotency_key, notes
) VALUES
	('visit-nh1-01', 'mach-nh-lobby', 'Seeded operator', 'completed', cast(strftime('%s', 'now', '-2 days', '-25 minutes') as integer) * 1000, cast(strftime('%s', 'now', '-2 days') as integer) * 1000, 'operational', 'operational', 4200, 'seed-visit-nh1-01', 'Routine count and refill.'),
	('visit-nh2-01', 'mach-nh-cafe', 'Seeded operator', 'completed', cast(strftime('%s', 'now', '-5 days', '-30 minutes') as integer) * 1000, cast(strftime('%s', 'now', '-5 days') as integer) * 1000, 'operational', 'service_required', 5100, 'seed-visit-nh2-01', 'Coin return is sticking.'),
	('visit-mt1-01', 'mach-campus-1', 'Seeded operator', 'completed', cast(strftime('%s', 'now', '-1 day', '-20 minutes') as integer) * 1000, cast(strftime('%s', 'now', '-1 day') as integer) * 1000, 'operational', 'operational', 3600, 'seed-visit-mt1-01', 'All checks passed.'),
	('visit-mt2-01', 'mach-campus-3', 'Seeded operator', 'completed', cast(strftime('%s', 'now', '-4 days', '-20 minutes') as integer) * 1000, cast(strftime('%s', 'now', '-4 days') as integer) * 1000, 'operational', 'operational', 4800, 'seed-visit-mt2-01', 'Routine visit.'),
	('visit-hc-01', 'mach-havel-er', 'Seeded operator', 'completed', cast(strftime('%s', 'now', '-8 days', '-35 minutes') as integer) * 1000, cast(strftime('%s', 'now', '-8 days') as integer) * 1000, 'service_required', 'out_of_order', 1900, 'seed-visit-hc-01', 'Cooling fan stopped; machine taken out of service.'),
	('visit-lh-01', 'mach-depot', 'Seeded operator', 'completed', cast(strftime('%s', 'now', '-6 days', '-25 minutes') as integer) * 1000, cast(strftime('%s', 'now', '-6 days') as integer) * 1000, 'operational', 'operational', 4400, 'seed-visit-lh-01', 'High depletion since previous visit.');

INSERT OR IGNORE INTO service_visit_line (
	id, service_visit_id, slot_id, product_id, product_sku_snapshot, product_name_snapshot,
	previous_verified_quantity, sellable_remaining_quantity, removed_quantity, refill_quantity,
	resulting_quantity, inferred_dispensed_quantity, purchase_price_minor_snapshot,
	sale_price_minor_snapshot, estimated_revenue_minor, estimated_cost_minor,
	estimated_gross_profit_minor
) VALUES
	('line-nh1-1', 'visit-nh1-01', 'slot-nh1-a1', 'prod-mate', 'DR-MATE-05', 'Club Mate 0.5L', 18, 5, 1, 6, 11, 12, 90, 220, 2640, 1080, 1560),
	('line-nh1-2', 'visit-nh1-01', 'slot-nh1-a2', 'prod-chips', 'SN-CHIPS-S', 'Sea Salt Chips', 16, 7, 0, 3, 10, 9, 65, 170, 1530, 585, 945),
	('line-nh1-3', 'visit-nh1-01', 'slot-nh1-a3', 'prod-protein', 'SN-PROTEIN', 'Cocoa Protein Bar', 14, 6, 0, 3, 9, 8, 110, 260, 2080, 880, 1200),
	('line-nh2-1', 'visit-nh2-01', 'slot-nh2-b1', 'prod-water', 'DR-WATER-05', 'Mineral Water 0.5L', 22, 3, 0, 10, 13, 19, 35, 150, 2850, 665, 2185),
	('line-nh2-2', 'visit-nh2-01', 'slot-nh2-b2', 'prod-cola', 'DR-COLA-05', 'Cola 0.5L', 22, 5, 0, 8, 13, 17, 75, 210, 3570, 1275, 2295),
	('line-nh2-3', 'visit-nh2-01', 'slot-nh2-b3', 'prod-mate', 'DR-MATE-05', 'Club Mate 0.5L', 18, 2, 0, 6, 8, 16, 90, 220, 3520, 1440, 2080),
	('line-mt1-1', 'visit-mt1-01', 'slot-mt1-c1', 'prod-gummy', 'SN-GUMMY-80', 'Fruit Gums', 18, 10, 0, 4, 14, 8, 55, 160, 1280, 440, 840),
	('line-mt1-2', 'visit-mt1-01', 'slot-mt1-c2', 'prod-choco', 'SN-CHOCO-50', 'Dark Chocolate', 16, 9, 1, 3, 12, 6, 70, 190, 1140, 420, 720),
	('line-mt1-3', 'visit-mt1-01', 'slot-mt1-c3', 'prod-nuts', 'SN-NUTS-45', 'Roasted Almonds', 14, 8, 0, 3, 11, 6, 95, 240, 1440, 570, 870),
	('line-mt2-1', 'visit-mt2-01', 'slot-mt2-d1', 'prod-water', 'DR-WATER-05', 'Mineral Water 0.5L', 22, 5, 0, 8, 13, 17, 35, 150, 2550, 595, 1955),
	('line-mt2-2', 'visit-mt2-01', 'slot-mt2-d2', 'prod-cola', 'DR-COLA-05', 'Cola 0.5L', 22, 4, 1, 8, 12, 17, 75, 210, 3570, 1275, 2295),
	('line-mt2-3', 'visit-mt2-01', 'slot-mt2-d3', 'prod-protein', 'SN-PROTEIN', 'Cocoa Protein Bar', 14, 3, 0, 4, 7, 11, 110, 260, 2860, 1210, 1650),
	('line-lh-1', 'visit-lh-01', 'slot-lh-f1', 'prod-water', 'DR-WATER-05', 'Mineral Water 0.5L', 22, 2, 0, 8, 10, 20, 35, 150, 3000, 700, 2300),
	('line-lh-2', 'visit-lh-01', 'slot-lh-f2', 'prod-mate', 'DR-MATE-05', 'Club Mate 0.5L', 18, 1, 0, 6, 7, 17, 90, 220, 3740, 1530, 2210),
	('line-lh-3', 'visit-lh-01', 'slot-lh-f3', 'prod-nuts', 'SN-NUTS-45', 'Roasted Almonds', 14, 4, 0, 3, 7, 10, 95, 240, 2400, 950, 1450),
	('line-hc-1', 'visit-hc-01', 'slot-hc-e1', 'prod-water', 'DR-WATER-05', 'Mineral Water 0.5L', 22, 2, 0, 0, 2, 20, 35, 150, 3000, 700, 2300),
	('line-hc-2', 'visit-hc-01', 'slot-hc-e2', 'prod-chips', 'SN-CHIPS-S', 'Sea Salt Chips', 16, 3, 0, 0, 3, 13, 65, 170, 2210, 845, 1365),
	('line-hc-3', 'visit-hc-01', 'slot-hc-e3', 'prod-choco', 'SN-CHOCO-50', 'Dark Chocolate', 16, 1, 0, 0, 1, 15, 70, 190, 2850, 1050, 1800);

INSERT OR IGNORE INTO inventory_movement (
	id, product_id, location_id, machine_id, slot_id, service_visit_id,
	type, quantity_delta, reason, actor_name_snapshot, created_at
) VALUES
	('move-nh1-a1-refill', 'prod-mate', 'loc-nordhafen', 'mach-nh-lobby', 'slot-nh1-a1', 'visit-nh1-01', 'machine_refill', -6, 'Seeded transfer from location reserve into slot A1', 'Seeded operator', cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('move-nh1-a1-remove', 'prod-mate', 'loc-nordhafen', 'mach-nh-lobby', 'slot-nh1-a1', 'visit-nh1-01', 'machine_removal', -1, 'Seeded damaged unit removal from slot A1', 'Seeded operator', cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('move-nh1-a2-refill', 'prod-chips', 'loc-nordhafen', 'mach-nh-lobby', 'slot-nh1-a2', 'visit-nh1-01', 'machine_refill', -3, 'Seeded transfer from location reserve into slot A2', 'Seeded operator', cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('move-nh1-a3-refill', 'prod-protein', 'loc-nordhafen', 'mach-nh-lobby', 'slot-nh1-a3', 'visit-nh1-01', 'machine_refill', -3, 'Seeded transfer from location reserve into slot A3', 'Seeded operator', cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('move-nh2-b1-refill', 'prod-water', 'loc-nordhafen', 'mach-nh-cafe', 'slot-nh2-b1', 'visit-nh2-01', 'machine_refill', -10, 'Seeded transfer from location reserve into slot B1', 'Seeded operator', cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('move-nh2-b2-refill', 'prod-cola', 'loc-nordhafen', 'mach-nh-cafe', 'slot-nh2-b2', 'visit-nh2-01', 'machine_refill', -8, 'Seeded transfer from location reserve into slot B2', 'Seeded operator', cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('move-nh2-b3-refill', 'prod-mate', 'loc-nordhafen', 'mach-nh-cafe', 'slot-nh2-b3', 'visit-nh2-01', 'machine_refill', -6, 'Seeded transfer from location reserve into slot B3', 'Seeded operator', cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('move-mt1-c1-refill', 'prod-gummy', 'loc-campus', 'mach-campus-1', 'slot-mt1-c1', 'visit-mt1-01', 'machine_refill', -4, 'Seeded transfer from location reserve into slot C1', 'Seeded operator', cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('move-mt1-c2-refill', 'prod-choco', 'loc-campus', 'mach-campus-1', 'slot-mt1-c2', 'visit-mt1-01', 'machine_refill', -3, 'Seeded transfer from location reserve into slot C2', 'Seeded operator', cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('move-mt1-c2-remove', 'prod-choco', 'loc-campus', 'mach-campus-1', 'slot-mt1-c2', 'visit-mt1-01', 'machine_removal', -1, 'Seeded damaged unit removal from slot C2', 'Seeded operator', cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('move-mt1-c3-refill', 'prod-nuts', 'loc-campus', 'mach-campus-1', 'slot-mt1-c3', 'visit-mt1-01', 'machine_refill', -3, 'Seeded transfer from location reserve into slot C3', 'Seeded operator', cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('move-mt2-d1-refill', 'prod-water', 'loc-campus', 'mach-campus-3', 'slot-mt2-d1', 'visit-mt2-01', 'machine_refill', -8, 'Seeded transfer from location reserve into slot D1', 'Seeded operator', cast(strftime('%s', 'now', '-4 days') as integer) * 1000),
	('move-mt2-d2-refill', 'prod-cola', 'loc-campus', 'mach-campus-3', 'slot-mt2-d2', 'visit-mt2-01', 'machine_refill', -8, 'Seeded transfer from location reserve into slot D2', 'Seeded operator', cast(strftime('%s', 'now', '-4 days') as integer) * 1000),
	('move-mt2-d2-remove', 'prod-cola', 'loc-campus', 'mach-campus-3', 'slot-mt2-d2', 'visit-mt2-01', 'machine_removal', -1, 'Seeded damaged unit removal from slot D2', 'Seeded operator', cast(strftime('%s', 'now', '-4 days') as integer) * 1000),
	('move-mt2-d3-refill', 'prod-protein', 'loc-campus', 'mach-campus-3', 'slot-mt2-d3', 'visit-mt2-01', 'machine_refill', -4, 'Seeded transfer from location reserve into slot D3', 'Seeded operator', cast(strftime('%s', 'now', '-4 days') as integer) * 1000),
	('move-lh-f1-refill', 'prod-water', 'loc-depot', 'mach-depot', 'slot-lh-f1', 'visit-lh-01', 'machine_refill', -8, 'Seeded transfer from location reserve into slot F1', 'Seeded operator', cast(strftime('%s', 'now', '-6 days') as integer) * 1000),
	('move-lh-f2-refill', 'prod-mate', 'loc-depot', 'mach-depot', 'slot-lh-f2', 'visit-lh-01', 'machine_refill', -6, 'Seeded transfer from location reserve into slot F2', 'Seeded operator', cast(strftime('%s', 'now', '-6 days') as integer) * 1000),
	('move-lh-f3-refill', 'prod-nuts', 'loc-depot', 'mach-depot', 'slot-lh-f3', 'visit-lh-01', 'machine_refill', -3, 'Seeded transfer from location reserve into slot F3', 'Seeded operator', cast(strftime('%s', 'now', '-6 days') as integer) * 1000);

INSERT OR IGNORE INTO machine_issue (
	id, machine_id, service_visit_id, severity, description, state,
	reporter_name_snapshot, reported_at
) VALUES
	('issue-nh2-coin', 'mach-nh-cafe', 'visit-nh2-01', 'medium', 'Coin return sticks intermittently.', 'open', 'Seeded operator', cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('issue-hc-fan', 'mach-havel-er', 'visit-hc-01', 'critical', 'Cooling fan stopped; machine must remain out of service.', 'open', 'Seeded operator', cast(strftime('%s', 'now', '-8 days') as integer) * 1000);

INSERT OR IGNORE INTO audit_event (
	id, actor_name_snapshot, action, entity_type, entity_id, summary,
	location_id, machine_id, occurred_at
) VALUES
	('audit-seed-1', 'System seed', 'create', 'location', 'loc-nordhafen', 'Created Nordhafen Works location', 'loc-nordhafen', NULL, cast(strftime('%s', 'now', '-30 days') as integer) * 1000),
	('audit-seed-2', 'System seed', 'create', 'machine', 'mach-nh-lobby', 'Added Lobby Snacks machine', 'loc-nordhafen', 'mach-nh-lobby', cast(strftime('%s', 'now', '-29 days') as integer) * 1000),
	('audit-seed-3', 'Seeded operator', 'complete_service_visit', 'service_visit', 'visit-nh1-01', 'Refilled Lobby Snacks and verified three slots', 'loc-nordhafen', 'mach-nh-lobby', cast(strftime('%s', 'now', '-2 days') as integer) * 1000),
	('audit-seed-4', 'Seeded operator', 'report_issue', 'machine_issue', 'issue-nh2-coin', 'Reported a sticking coin return', 'loc-nordhafen', 'mach-nh-cafe', cast(strftime('%s', 'now', '-5 days') as integer) * 1000),
	('audit-seed-5', 'Seeded operator', 'complete_service_visit', 'service_visit', 'visit-mt1-01', 'Refilled Atrium Mix and verified three slots', 'loc-campus', 'mach-campus-1', cast(strftime('%s', 'now', '-1 day') as integer) * 1000),
	('audit-seed-6', 'Seeded operator', 'change_condition', 'machine', 'mach-havel-er', 'Marked Emergency Wing out of order', 'loc-havel', 'mach-havel-er', cast(strftime('%s', 'now', '-8 days') as integer) * 1000);
