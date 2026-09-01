import { executeSafeQuery } from '../services/localDatabase';
import { DatabaseError } from '../services/DatabaseError';

/** Cache a menu entry */
export const saveMenuCache = async (menu: {
  id: string;
  menu_date: string;
  meal_type: string;
  payload: any;
}) => {
  try {
    await executeSafeQuery(
      `INSERT OR REPLACE INTO cached_menu (id, menu_date, meal_type, payload_json, updated_at) VALUES (?, ?, ?, ?, ?);`,
      [
        menu.id,
        menu.menu_date,
        menu.meal_type,
        JSON.stringify(menu.payload),
        new Date().toISOString(),
      ]
    );
  } catch (e) {
    throw new DatabaseError('Failed to save menu cache', e);
  }
};

/** Retrieve a menu cache by date */
export const getMenuCacheByDate = async (menu_date: string) => {
  try {
    const rs = await executeSafeQuery(
      `SELECT * FROM cached_menu WHERE menu_date = ?;`,
      [menu_date]
    );
    if (rs.rows.length === 0) return null;
    const row = rs.rows.item(0);
    return { ...row, payload_json: JSON.parse(row.payload_json) };
  } catch (e) {
    throw new DatabaseError('Failed to get menu cache', e);
  }
};
