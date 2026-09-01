import { executeSafeQuery } from '../services/localDatabase';
import { DatabaseError } from '../services/DatabaseError';

export const saveReservationCache = async (reservation: {
  id: string;
  server_id?: string;
  roll_number: string;
  reservation_date: string;
  meal_type: string;
  status: string;
  payload: any;
}) => {
  try {
    await executeSafeQuery(
      `INSERT OR REPLACE INTO cached_reservations (id, server_id, roll_number, reservation_date, meal_type, status, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        reservation.id,
        reservation.server_id || null,
        reservation.roll_number,
        reservation.reservation_date,
        reservation.meal_type,
        reservation.status,
        JSON.stringify(reservation.payload),
        new Date().toISOString(),
      ]
    );
  } catch (e) {
    throw new DatabaseError('Failed to save reservation cache', e);
  }
};

export const getReservationCache = async (roll_number: string, reservation_date: string) => {
  try {
    const rs = await executeSafeQuery(
      `SELECT * FROM cached_reservations WHERE roll_number = ? AND reservation_date = ?;`,
      [roll_number, reservation_date]
    );
    if (rs.rows.length === 0) return null;
    const row = rs.rows.item(0);
    return { ...row, payload_json: JSON.parse(row.payload_json) };
  } catch (e) {
    throw new DatabaseError('Failed to get reservation cache', e);
  }
};
