import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/postgres";

// Reuse connection pool across dev reloads and warm serverless invocations
const globalForDb = globalThis as unknown as {
  conn: postgres.Sql | undefined;
};

const maxConnections = process.env.DB_MAX_CONNECTIONS
  ? Number(process.env.DB_MAX_CONNECTIONS)
  : process.env.NODE_ENV === "production"
  ? 3
  : 5;

const client =
  globalForDb.conn ??
  postgres(connectionString, {
    prepare: false,
    max: maxConnections,
    idle_timeout: 10,
    connect_timeout: 8,
    max_lifetime: 300,
    keep_alive: 30,
  });

globalForDb.conn = client;

export const db = drizzle(client, { schema });
