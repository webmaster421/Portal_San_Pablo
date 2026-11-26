import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`tags\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`description\` text,
  	\`active\` integer DEFAULT true,
  	\`seo_title\` text,
  	\`seo_description\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`tags_slug_idx\` ON \`tags\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`tags_updated_at_idx\` ON \`tags\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`tags_created_at_idx\` ON \`tags\` (\`created_at\`);`)

  await db.run(sql`ALTER TABLE \`products_rels\` ADD COLUMN \`tags_id\` integer REFERENCES \`tags\`(\`id\`) ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX \`products_rels_tags_id_idx\` ON \`products_rels\` (\`tags_id\`);`)

  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD COLUMN \`tags_id\` integer REFERENCES \`tags\`(\`id\`) ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_tags_id_idx\` ON \`payload_locked_documents_rels\` (\`tags_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX IF EXISTS \`payload_locked_documents_rels_tags_id_idx\`;`)
  await db.run(sql`DROP INDEX IF EXISTS \`products_rels_tags_id_idx\`;`)
  await db.run(sql`DROP INDEX IF EXISTS \`tags_slug_idx\`;`)
  await db.run(sql`DROP INDEX IF EXISTS \`tags_updated_at_idx\`;`)
  await db.run(sql`DROP INDEX IF EXISTS \`tags_created_at_idx\`;`)
  await db.run(sql`DROP TABLE \`tags\`;`)
  // SQLite does not support DROP COLUMN in older versions; columns remain nullable and unused on down.
}
