const { withInfoPlist, withAndroidManifest } = require('expo/config-plugins');

function withBackgroundAudio(config) {
  config = withIOSBackgroundAudio(config);
  config = withAndroidBackgroundAudio(config);
  return config;
}

function withIOSBackgroundAudio(config) {
  return withInfoPlist(config, (config) => {
    const existingModes = config.modResults.UIBackgroundModes ?? [];
    if (!existingModes.includes('audio')) {
      config.modResults.UIBackgroundModes = [...existingModes, 'audio'];
    }
    config.modResults.NSMicrophoneUsageDescription =
      config.modResults.NSMicrophoneUsageDescription ??
      'This app records meetings and needs microphone access to capture audio.';
    return config;
  });
}

function withAndroidBackgroundAudio(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults;
    const application = manifest.manifest?.application?.[0];
    if (!application) return config;

    const permissions = manifest.manifest['uses-permission'] ?? [];
    const permissionSet = new Set(permissions.map((p) => p.$['android:name']));

    [
      'android.permission.RECORD_AUDIO',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_MICROPHONE',
      'android.permission.POST_NOTIFICATIONS',
    ].forEach((perm) => {
      if (!permissionSet.has(perm)) {
        permissions.push({ $: { 'android:name': perm } });
        permissionSet.add(perm);
      }
    });
    manifest.manifest['uses-permission'] = permissions;

    return config;
  });
}

module.exports = withBackgroundAudio;
