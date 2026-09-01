import { executeSafeQuery } from '../services/localDatabase';
import { DatabaseError } from '../services/DatabaseError';

export const saveMealSettingsCache = async (settings: {
  id: string;
  settings_date: string;
  payload: any;
}) => {
  try {
    await executeSafeQuery(
      `INSERT OR REPLACE INTO cached_meal_settings (id, settings_date, payload_json, updated_at) VALUES (?, ?, ?, ?);`,
      [
        settings.id,
        settings.settings_date,
        JSON.stringify(settings.payload),
        new Date().toISOString(),
      ]
    );
  } catch (e) {
    throw new DatabaseError('Failed to save meal settings cache', e);
  }
};

export const getMealSettingsCacheByDate = async (settings_date: string) => {
  try {
    const rs = await executeSafeQuery(
      `SELECT * FROM cached_meal_settings WHERE settings_date = ?;`,
      [settings_date]
    );
    if (rs.rows.length === 0) return null;
    const row = rs.rows.item(0);
    return { ...row, payload_json: JSON.parse(row.payload_json) };
  } catch (e) {
    throw new DatabaseError('Failed to get meal settings cache', e);
  }
};
