/**
 * SMART MESS - CENTRALIZED INPUT VALIDATION UTILITIES
 */

import { normalizeIndianPhoneNumber, PhoneNormalizationResult } from './phoneUtils';

/**
 * Validates conventional email format:
 * - Must be non-empty string.
 * - Must not contain internal whitespace.
 * - Must have local part, '@', and valid domain with suffix (TLD >= 2 chars).
 * - Accepts institutional addresses (e.g., student@college.edu.in).
 */
export function isValidEmail(email?: string | null): boolean {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  const emailRegex = /^[^\s@]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
  return emailRegex.test(trimmed);
}

/**
 * Validates password:
 * - Minimum 8 characters.
 * - Reject passwords with 0-7 characters.
 * - Passwords are NOT automatically trimmed.
 */
export function isValidPassword(password?: string | null): boolean {
  if (!password || typeof password !== 'string') return false;
  return password.length >= 8;
}

/**
 * Validates and normalizes Indian mobile numbers:
 * - Must be 10 digits starting with 6, 7, 8, or 9.
 * - Supports +91 and 91 prefixes.
 */
export function validateIndianMobile(mobile?: string | null): PhoneNormalizationResult {
  return normalizeIndianPhoneNumber(mobile);
}

export { normalizeIndianPhoneNumber, PhoneNormalizationResult };
