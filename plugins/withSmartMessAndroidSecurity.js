const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const NETWORK_SECURITY_CONFIG_XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <!-- Disallow cleartext HTTP and user-installed proxy CAs in production builds -->
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
  <!-- Allow user CAs only in debuggable dev builds for local debugging -->
  <debug-overrides>
    <trust-anchors>
      <certificates src="system" />
      <certificates src="user" />
    </trust-anchors>
  </debug-overrides>
</network-security-config>
`;

/**
 * Preserves SMART MESS Android security settings across future `expo prebuild` runs:
 * - android:allowBackup="false"
 * - android:networkSecurityConfig="@xml/network_security_config"
 * - android.permission.CAMERA
 * - res/xml/network_security_config.xml
 */
const withSmartMessAndroidSecurity = (config) => {
  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;

    // Ensure CAMERA and REQUEST_INSTALL_PACKAGES permissions are declared
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    for (const permName of [
      'android.permission.CAMERA',
      'android.permission.REQUEST_INSTALL_PACKAGES',
    ]) {
      const hasPerm = manifest['uses-permission'].some(
        (p) => p.$ && p.$['android:name'] === permName,
      );
      if (!hasPerm) {
        manifest['uses-permission'].push({
          $: { 'android:name': permName },
        });
      }
    }

    // Apply allowBackup="false" and networkSecurityConfig on <application>
    const application = manifest.application && manifest.application[0];
    if (application && application.$) {
      application.$['android:allowBackup'] = 'false';
      application.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    }

    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const xmlDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'xml',
      );
      fs.mkdirSync(xmlDir, { recursive: true });
      const targetPath = path.join(xmlDir, 'network_security_config.xml');
      fs.writeFileSync(targetPath, NETWORK_SECURITY_CONFIG_XML, 'utf8');
      return modConfig;
    },
  ]);

  return config;
};

module.exports = withSmartMessAndroidSecurity;
