import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

const dataDirectory = path.join(process.cwd(), "server", "data");
const defaultDatabasePath = path.join(dataDirectory, "restaurant.db");
const databasePath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : defaultDatabasePath;
if (!process.env.DATABASE_PATH) {
  fs.mkdirSync(dataDirectory, { recursive: true });
} else {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
}
const db = new Database(databasePath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Bump this number when schema.sql changes in a way that needs a new run
const SCHEMA_VERSION = 1;

function migrate() {
  const current = db.pragma("user_version", { simple: true }) as number;

  if (current >= SCHEMA_VERSION) {
    return; // already set up, do nothing
  }

  const schemaPath = path.join(process.cwd(), "server", "src", "schema.sql");
  const schema = fs.readFileSync(schemaPath, "utf-8");

  // All or nothing: if any statement fails, nothing is kept
  db.transaction(() => {
    db.exec(schema);
    db.pragma(`user_version = ${SCHEMA_VERSION}`);
  })();

  console.log(`Database schema applied (version ${SCHEMA_VERSION})`);
}

migrate();

export default db;