exports.up = async function up(knex) {
  await knex.schema.raw('create extension if not exists "pgcrypto"');

  await knex.schema.createTable("queues", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.text("name").notNullable().unique();
    table.integer("max_attempts").notNullable().defaultTo(3);
    table.integer("visibility_timeout_seconds").notNullable().defaultTo(60);
    table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable("jobs", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("queue_id").notNullable().references("id").inTable("queues").onDelete("CASCADE");
    table.text("type").notNullable();
    table.jsonb("payload").notNullable();
    table.text("status").notNullable().defaultTo("pending");
    table.integer("priority").notNullable().defaultTo(0);
    table.integer("attempts").notNullable().defaultTo(0);
    table.integer("max_attempts").notNullable();
    table.timestamp("run_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.text("locked_by").nullable();
    table.timestamp("locked_until", { useTz: true }).nullable();
    table.text("last_error").nullable();
    table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp("updated_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp("completed_at", { useTz: true }).nullable();
  });

  await knex.schema.createTable("job_attempts", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("job_id").notNullable().references("id").inTable("jobs").onDelete("CASCADE");
    table.text("worker_id").notNullable();
    table.integer("attempt_no").notNullable();
    table.text("status").notNullable();
    table.text("error").nullable();
    table.timestamp("started_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp("finished_at", { useTz: true }).nullable();
  });

  await knex.schema.createTable("workers", (table) => {
    table.text("id").primary();
    table.text("hostname").notNullable();
    table.text("status").notNullable();
    table.timestamp("last_heartbeat_at", { useTz: true }).notNullable();
    table.timestamp("started_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.raw(`
    alter table jobs
    add constraint jobs_status_check
    check (status in ('pending', 'running', 'succeeded', 'failed', 'dead', 'cancelled'))
  `);

  await knex.raw(`
    alter table job_attempts
    add constraint job_attempts_status_check
    check (status in ('running', 'succeeded', 'failed'))
  `);

  await knex.raw(`
    alter table workers
    add constraint workers_status_check
    check (status in ('online', 'offline'))
  `);

  await knex.raw(`
    create index jobs_pickup_idx
    on jobs(queue_id, status, run_at, priority desc, created_at)
    where status = 'pending'
  `);

  await knex.raw(`
    create index jobs_expired_lock_idx
    on jobs(locked_until)
    where status = 'running'
  `);

  await knex.schema.table("job_attempts", (table) => {
    table.index(["job_id"], "job_attempts_job_id_idx");
  });

  await knex("queues").insert({
    name: "default",
    max_attempts: 3,
    visibility_timeout_seconds: 60
  });
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists("workers");
  await knex.schema.dropTableIfExists("job_attempts");
  await knex.schema.dropTableIfExists("jobs");
  await knex.schema.dropTableIfExists("queues");
};
