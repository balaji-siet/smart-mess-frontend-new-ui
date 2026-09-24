import { DatabaseError } from './DatabaseError';

export const DB_NAME = 'smartmess-web';

const STORE_NAMES = [
  'app_metadata',
  'cached_menu',
  'cached_meal_settings',
  'cached_reservations',
  'cached_profile',
  'cached_notifications',
  'operations',
] as const;

type StoreName = typeof STORE_NAMES[number];

let dbInstance: IDBDatabase | null = null;

const makeRows = (rows: any[]) => ({
  length: rows.length,
  item: (index: number) => rows[index],
});

const openIndexedDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new DatabaseError('IndexedDB is unavailable in this browser'));
      return;
    }

    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const storeName of STORE_NAMES) {
        if (!db.objectStoreNames.contains(storeName)) {
          const keyPath = storeName === 'operations' ? 'id' : 'id';
          const store = db.createObjectStore(storeName, {
            keyPath,
            autoIncrement: storeName === 'operations',
          });
          if (storeName === 'operations') {
            store.createIndex('operation_id', 'operation_id', { unique: true });
            store.createIndex('status', 'status', { unique: false });
            store.createIndex('created_at', 'created_at', { unique: false });
          }
          if (storeName === 'cached_menu') store.createIndex('menu_date', 'menu_date', { unique: false });
          if (storeName === 'cached_meal_settings') store.createIndex('settings_date', 'settings_date', { unique: false });
          if (storeName === 'cached_reservations') store.createIndex('roll_date', ['roll_number', 'reservation_date'], { unique: false });
          if (storeName === 'cached_profile') store.createIndex('user_identifier', 'user_identifier', { unique: false });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new DatabaseError('Failed to open IndexedDB', request.error));
  });

export const initializeDatabase = async (): Promise<void> => {
  try {
    if (!dbInstance) dbInstance = await openIndexedDb();
    await executeSafeQuery(`INSERT OR REPLACE INTO app_metadata (id, key, value) VALUES (?, ?, ?);`, [
      'schema_version',
      'schema_version',
      '1',
    ]);
  } catch (err) {
    throw new DatabaseError('Failed to initialize browser database', err);
  }
};

export const getDatabase = (): IDBDatabase => {
  if (!dbInstance) {
    throw new DatabaseError('Database not initialized. Call initializeDatabase() first.');
  }
  return dbInstance;
};

export const closeDatabase = (): void => {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
};

const withStore = <T>(storeName: StoreName, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    const tx = getDatabase().transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const request = fn(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new DatabaseError(`IndexedDB ${storeName} request failed`, request.error));
    tx.onerror = () => reject(new DatabaseError(`IndexedDB ${storeName} transaction failed`, tx.error));
  });

const getAllFromIndex = <T>(storeName: StoreName, indexName: string, query: IDBValidKey | IDBKeyRange): Promise<T[]> =>
  withStore<T[]>(storeName, 'readonly', store => store.index(indexName).getAll(query));

const normalizeSql = (sql: string): string => sql.replace(/\s+/g, ' ').trim().toUpperCase();

export const executeSafeQuery = async (sql: string, params: any[] = []): Promise<any> => {
  try {
    if (!dbInstance) dbInstance = await openIndexedDb();
    const normalized = normalizeSql(sql);

    if (normalized.startsWith('CREATE TABLE') || normalized.startsWith('CREATE INDEX')) {
      return { rows: makeRows([]), rowsAffected: 0 };
    }

    if (normalized.startsWith('INSERT INTO APP_METADATA') || normalized.startsWith('INSERT OR REPLACE INTO APP_METADATA')) {
      await withStore('app_metadata', 'readwrite', store => store.put({ id: params[0], key: params[1], value: params[2] }));
      return { rows: makeRows([]), rowsAffected: 1 };
    }
    if (normalized.startsWith('SELECT VALUE FROM APP_METADATA')) {
      const row = await withStore<any>('app_metadata', 'readonly', store => store.get(params[0]));
      return { rows: makeRows(row ? [row] : []), rowsAffected: 0 };
    }

    if (normalized.startsWith('INSERT OR REPLACE INTO CACHED_MENU')) {
      const [id, menu_date, meal_type, payload_json, updated_at] = params;
      await withStore('cached_menu', 'readwrite', store => store.put({ id, menu_date, meal_type, payload_json, updated_at }));
      return { rows: makeRows([]), rowsAffected: 1 };
    }
    if (normalized.startsWith('SELECT * FROM CACHED_MENU WHERE MENU_DATE')) {
      const rows = await getAllFromIndex<any>('cached_menu', 'menu_date', params[0]);
      return { rows: makeRows(rows), rowsAffected: 0 };
    }

    if (normalized.startsWith('INSERT OR REPLACE INTO CACHED_MEAL_SETTINGS')) {
      const [id, settings_date, payload_json, updated_at] = params;
      await withStore('cached_meal_settings', 'readwrite', store => store.put({ id, settings_date, payload_json, updated_at }));
      return { rows: makeRows([]), rowsAffected: 1 };
    }
    if (normalized.startsWith('SELECT * FROM CACHED_MEAL_SETTINGS WHERE SETTINGS_DATE')) {
      const rows = await getAllFromIndex<any>('cached_meal_settings', 'settings_date', params[0]);
      return { rows: makeRows(rows), rowsAffected: 0 };
    }

    if (normalized.startsWith('INSERT OR REPLACE INTO CACHED_RESERVATIONS')) {
      const [id, server_id, roll_number, reservation_date, meal_type, status, payload_json, updated_at] = params;
      await withStore('cached_reservations', 'readwrite', store => store.put({ id, server_id, roll_number, reservation_date, meal_type, status, payload_json, updated_at }));
      return { rows: makeRows([]), rowsAffected: 1 };
    }
    if (normalized.startsWith('SELECT * FROM CACHED_RESERVATIONS WHERE ROLL_NUMBER')) {
      const rows = await getAllFromIndex<any>('cached_reservations', 'roll_date', [params[0], params[1]]);
      return { rows: makeRows(rows), rowsAffected: 0 };
    }
    if (normalized.startsWith('DELETE FROM CACHED_RESERVATIONS')) {
      await withStore('cached_reservations', 'readwrite', store => store.clear());
      return { rows: makeRows([]), rowsAffected: 0 };
    }

    if (normalized.startsWith('INSERT OR REPLACE INTO CACHED_PROFILE')) {
      const [id, user_identifier, user_role, payload_json, updated_at] = params;
      await withStore('cached_profile', 'readwrite', store => store.put({ id, user_identifier, user_role, payload_json, updated_at }));
      return { rows: makeRows([]), rowsAffected: 1 };
    }
    if (normalized.startsWith('SELECT * FROM CACHED_PROFILE WHERE USER_IDENTIFIER')) {
      const rows = await getAllFromIndex<any>('cached_profile', 'user_identifier', params[0]);
      return { rows: makeRows(rows), rowsAffected: 0 };
    }

    if (normalized.startsWith('INSERT INTO OPERATIONS')) {
      const [operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count] = params;
      await withStore('operations', 'readwrite', store => store.add({ operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count, last_error: null, last_attempt_at: null }));
      return { rows: makeRows([]), rowsAffected: 1 };
    }
    if (normalized.startsWith('SELECT * FROM OPERATIONS WHERE STATUS = ? ORDER BY CREATED_AT')) {
      const rows = (await getAllFromIndex<any>('operations', 'status', params[0])).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      return { rows: makeRows(rows), rowsAffected: 0 };
    }
    if (normalized.startsWith('SELECT * FROM OPERATIONS WHERE OPERATION_ID')) {
      const row = await withStore<any>('operations', 'readonly', store => store.index('operation_id').get(params[0]));
      return { rows: makeRows(row ? [row] : []), rowsAffected: 0 };
    }
    if (normalized.startsWith('SELECT * FROM OPERATIONS WHERE STATUS =')) {
      const all = await withStore<any[]>('operations', 'readonly', store => store.getAll());
      const rows = all
        .filter(row => row.status === 'PENDING' || (row.status === 'FAILED' && Number(row.retry_count || 0) < Number(params[0])))
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      return { rows: makeRows(rows), rowsAffected: 0 };
    }
    if (normalized.startsWith('SELECT COUNT(*) AS CNT FROM OPERATIONS WHERE STATUS = ?')) {
      const rows = await getAllFromIndex<any>('operations', 'status', params[0]);
      return { rows: makeRows([{ cnt: rows.length }]), rowsAffected: 0 };
    }
    if (normalized.startsWith('SELECT COUNT(*) AS CNT FROM OPERATIONS')) {
      const all = await withStore<any[]>('operations', 'readonly', store => store.getAll());
      const count = all.filter(row => row.status === 'PENDING' || (row.status === 'FAILED' && Number(row.retry_count || 0) < Number(params[0]))).length;
      return { rows: makeRows([{ cnt: count }]), rowsAffected: 0 };
    }

    if (normalized.startsWith('UPDATE OPERATIONS')) {
      if (normalized.includes("SET STATUS = 'PENDING'")) {
        const all = await withStore<any[]>('operations', 'readonly', store => store.getAll());
        let changed = 0;
        const cutoff = String(params[1]);
        for (const op of all) {
          if (op.status === 'SYNCING' && (!op.last_attempt_at || String(op.last_attempt_at) <= cutoff)) {
            await withStore('operations', 'readwrite', store => store.put({ ...op, status: 'PENDING', updated_at: params[0] }));
            changed++;
          }
        }
        return { rows: makeRows([]), rowsAffected: changed };
      }

      const operationId = String(params[params.length - 1]);
      const row = await withStore<any>('operations', 'readonly', store => store.index('operation_id').get(operationId));
      if (!row) return { rows: makeRows([]), rowsAffected: 0 };

      const patch: any = { ...row };
      if (normalized.includes('RETRY_COUNT = RETRY_COUNT + 1')) {
        patch.retry_count = Number(patch.retry_count || 0) + 1;
        patch.updated_at = params[0];
      } else if (normalized.includes('LAST_ERROR')) {
        patch.status = params[0];
        patch.last_error = params[1];
        patch.updated_at = params[2];
        patch.last_attempt_at = params[3];
      } else if (normalized.includes('LAST_ATTEMPT_AT')) {
        patch.status = params[0];
        patch.updated_at = params[1];
        patch.last_attempt_at = params[2];
      } else {
        patch.status = params[0];
        patch.updated_at = params[1];
      }
      await withStore('operations', 'readwrite', store => store.put(patch));
      return { rows: makeRows([]), rowsAffected: 1 };
    }

    if (normalized.startsWith('DELETE FROM OPERATIONS WHERE OPERATION_ID')) {
      const row = await withStore<any>('operations', 'readonly', store => store.index('operation_id').get(params[0]));
      if (row?.id !== undefined) await withStore('operations', 'readwrite', store => store.delete(row.id));
      return { rows: makeRows([]), rowsAffected: row ? 1 : 0 };
    }
    if (normalized.startsWith('DELETE FROM OPERATIONS')) {
      await withStore('operations', 'readwrite', store => store.clear());
      return { rows: makeRows([]), rowsAffected: 0 };
    }

    throw new DatabaseError(`Unsupported browser database query: ${sql}`);
  } catch (err) {
    if (err instanceof DatabaseError) throw err;
    throw new DatabaseError('IndexedDB query failed', err);
  }
};
