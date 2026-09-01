import { executeSafeQuery } from '../services/localDatabase';
import { DatabaseError } from '../services/DatabaseError';

export const saveProfileCache = async (profile: {
  id: string;
  user_identifier: string;
  user_role: string;
  payload: any;
}) => {
  try {
    await executeSafeQuery(
      `INSERT OR REPLACE INTO cached_profile (id, user_identifier, user_role, payload_json, updated_at) VALUES (?, ?, ?, ?, ?);`,
      [
        profile.id,
        profile.user_identifier,
        profile.user_role,
        JSON.stringify(profile.payload),
        new Date().toISOString(),
      ]
    );
  } catch (e) {
    throw new DatabaseError('Failed to save profile cache', e);
  }
};

export const getProfileCache = async (user_identifier: string) => {
  try {
    const rs = await executeSafeQuery(
      `SELECT * FROM cached_profile WHERE user_identifier = ?;`,
      [user_identifier]
    );
    if (rs.rows.length === 0) return null;
    const row = rs.rows.item(0);
    return { ...row, payload_json: JSON.parse(row.payload_json) };
  } catch (e) {
    throw new DatabaseError('Failed to get profile cache', e);
  }
};
