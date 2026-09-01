/**
 * SRI SHAKTHI SMART MESS - CANONICAL ROLE MANAGEMENT SYSTEM
 * Centralized role definitions, normalization, and permission guards.
 */

export type UserRole = 'student' | 'supervisor' | 'unknown';

/**
 * Normalizes any role string into a canonical UserRole.
 * Supported Supervisor aliases: 'supervisor', 'admin', 'manager'
 * Supported Student aliases: 'student', 'user'
 */
export const normalizeRole = (role?: any): UserRole => {
  if (!role || typeof role !== 'string') {
    if (role && typeof role === 'object' && role.role) {
      return normalizeRole(role.role);
    }
    return 'unknown';
  }
  
  const normalized = role.toLowerCase().trim();
  
  if (normalized === 'supervisor' || normalized === 'admin' || normalized === 'manager') {
    return 'supervisor';
  }
  
  if (normalized === 'student' || normalized === 'user') {
    return 'student';
  }
  
  return 'unknown';
};

/**
 * Returns true if the provided role or user object represents a Supervisor/Admin.
 */
export const isSupervisor = (roleOrUser?: any): boolean => {
  if (!roleOrUser) return false;
  if (typeof roleOrUser === 'object' && roleOrUser.role) {
    return normalizeRole(roleOrUser.role) === 'supervisor';
  }
  return normalizeRole(roleOrUser) === 'supervisor';
};

/**
 * Returns true if the provided role or user object represents a Student.
 */
export const isStudent = (roleOrUser?: any): boolean => {
  if (!roleOrUser) return false;
  if (typeof roleOrUser === 'object' && roleOrUser.role) {
    return normalizeRole(roleOrUser.role) === 'student';
  }
  return normalizeRole(roleOrUser) === 'student';
};
