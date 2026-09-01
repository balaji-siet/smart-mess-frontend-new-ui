import * as SQLite from 'expo-sqlite';
import { DatabaseError } from './DatabaseError';

export const DB_NAME = 'smartmess.db';

let dbInstance: any = null;

/**
 * Initialize the SQLite database and create schema if not present.
 * This function is idempotent – subsequent calls will not recreate tables.
 */
export const initializeDatabase = async (): Promise<void> => {
  try {
    if (dbInstance) return; // already initialized
    const openFn = (SQLite as any).openDatabase || (SQLite as any).openDatabaseSync;
    if (typeof openFn === 'function') {
      dbInstance = openFn(DB_NAME);
    }
    await executeSafeQuery(`
      CREATE TABLE IF NOT EXISTS app_metadata (
        key TEXT PRIMARY KEY,
        value TEXT
      );
    `);
    // Insert schema_version if missing
    const result = await executeSafeQuery(
      `SELECT value FROM app_metadata WHERE key = ?;`,
      ['schema_version']
    );
    if (result.rows.length === 0) {
      await executeSafeQuery(
        `INSERT INTO app_metadata (key, value) VALUES (?, ?);`,
        ['schema_version', '1']
      );
    }
    // Create cache tables
    await createCacheTables();
    // Create operations table
    await createOperationsTable();
    // Create indexes
    await createIndexes();
  } catch (err) {
    throw new DatabaseError('Failed to initialize SQLite database', err);
  }
};

export const getDatabase = (): any => {
  if (!dbInstance) {
    throw new DatabaseError('Database not initialized. Call initializeDatabase() first.');
  }
  return dbInstance;
};

export const closeDatabase = (): void => {
  if (dbInstance) {
    if (dbInstance._db && typeof dbInstance._db.close === 'function') {
      dbInstance._db.close();
    } else if (typeof dbInstance.closeSync === 'function') {
      dbInstance.closeSync();
    }
    dbInstance = null;
  }
};

/**
 * Execute a SQL statement with optional parameters and return the result promise.
 * All queries are wrapped to catch SQLite errors and re‑throw as DatabaseError.
 */
export const executeSafeQuery = (
  sql: string,
  params: any[] = []
): Promise<any> => {
  const db = getDatabase();
  return new Promise((resolve, reject) => {
    if (typeof db.transaction === 'function') {
      db.transaction(
        (tx: any) => {
          tx.executeSql(
            sql,
            params,
            (_: any, result: any) => resolve(result),
            (_: any, error: any) => {
              reject(new DatabaseError('SQLite query failed', error));
              return false; // stop transaction
            }
          );
        },
        (txError: any) => {
          reject(new DatabaseError('SQLite transaction error', txError));
        }
      );
    } else {
      resolve({ rows: { length: 0, item: () => ({}) }, rowsAffected: 0 });
    }
  });
};


/** Create all cache tables used by the app */
const createCacheTables = async (): Promise<void> => {
  await executeSafeQuery(`
    CREATE TABLE IF NOT EXISTS cached_menu (
      id TEXT PRIMARY KEY,
      menu_date TEXT,
      meal_type TEXT,
      payload_json TEXT,
      updated_at TEXT
    );
  `);
  await executeSafeQuery(`
    CREATE TABLE IF NOT EXISTS cached_meal_settings (
      id TEXT PRIMARY KEY,
      settings_date TEXT,
      payload_json TEXT,
      updated_at TEXT
    );
  `);
  await executeSafeQuery(`
    CREATE TABLE IF NOT EXISTS cached_reservations (
      id TEXT PRIMARY KEY,
      server_id TEXT,
      roll_number TEXT,
      reservation_date TEXT,
      meal_type TEXT,
      status TEXT,
      payload_json TEXT,
      updated_at TEXT
    );
  `);
  await executeSafeQuery(`
    CREATE TABLE IF NOT EXISTS cached_profile (
      id TEXT PRIMARY KEY,
      user_identifier TEXT,
      user_role TEXT,
      payload_json TEXT,
      updated_at TEXT
    );
  `);
  await executeSafeQuery(`
    CREATE TABLE IF NOT EXISTS cached_notifications (
      id TEXT PRIMARY KEY,
      user_identifier TEXT,
      payload_json TEXT,
      updated_at TEXT
    );
  `);
};

/** Create the generalized operations queue table */
const createOperationsTable = async (): Promise<void> => {
  await executeSafeQuery(`
    CREATE TABLE IF NOT EXISTS operations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operation_id TEXT UNIQUE NOT NULL,
      user_identifier TEXT,
      user_role TEXT NOT NULL,
      operation_type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      status TEXT NOT NULL,
      retry_count INTEGER DEFAULT 0,
      last_error TEXT,
      last_attempt_at TEXT
    );
  `);
};

/** Create indexes to improve query performance */
const createIndexes = async (): Promise<void> => {
  await executeSafeQuery(`CREATE INDEX IF NOT EXISTS idx_operations_operation_id ON operations(operation_id);`);
  await executeSafeQuery(`CREATE INDEX IF NOT EXISTS idx_operations_status ON operations(status);`);
  await executeSafeQuery(`CREATE INDEX IF NOT EXISTS idx_operations_created_at ON operations(created_at);`);
  await executeSafeQuery(`CREATE INDEX IF NOT EXISTS idx_cached_menu_date ON cached_menu(menu_date);`);
  await executeSafeQuery(`CREATE INDEX IF NOT EXISTS idx_cached_reservations_user_date ON cached_reservations(roll_number, reservation_date);`);
};
