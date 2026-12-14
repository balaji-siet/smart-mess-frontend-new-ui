/**
 * SRI SHAKTHI SMART MESS - APPLICATION VARIANT CONFIGURATION
 * 
 * Provides synchronous fallback constants for runtime package identity.
 * For the QA build, applicationId is com.shakthimess.smartmessv9.qa.
 * For the production build, applicationId is com.shakthimess.smartmessv9.
 */

export interface AppVariantConfig {
  applicationId: string;
  isQa: boolean;
  defaultApiUrl: string;
}

export const APP_VARIANT: AppVariantConfig = {
  applicationId: 'com.shakthimess.smartmessv9.qa',
  isQa: true,
  defaultApiUrl: 'https://bava-backend.onrender.com/api',
};
