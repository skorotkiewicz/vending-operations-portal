import { auditEvent } from '$lib/server/db/schema';
import type { dbFor } from './request';

type Database = ReturnType<typeof dbFor>;

export interface AuditActor {
	id: string;
	name: string;
	email: string;
}

export interface AuditInput {
	action: string;
	entityType: string;
	entityId: string;
	summary: string;
	before?: unknown;
	after?: unknown;
	metadata?: unknown;
	locationId?: string | null;
	machineId?: string | null;
}

const toJson = (value: unknown) => (value === undefined ? null : JSON.stringify(value));

export function auditInsert(db: Database, actor: AuditActor, input: AuditInput) {
	return db.insert(auditEvent).values({
		id: crypto.randomUUID(),
		occurredAt: new Date(),
		actorUserId: actor.id,
		actorNameSnapshot: actor.name,
		actorEmailSnapshot: actor.email,
		action: input.action,
		entityType: input.entityType,
		entityId: input.entityId,
		summary: input.summary,
		beforeJson: toJson(input.before),
		afterJson: toJson(input.after),
		metadataJson: toJson(input.metadata),
		locationId: input.locationId ?? null,
		machineId: input.machineId ?? null
	});
}
