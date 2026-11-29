const assert = require('node:assert/strict');
const { applyReleaseSigning } = require('../apps/mobile/plugins/withReleaseSigning');

const expoTemplateExcerpt = `
def projectRoot = rootDir.getAbsoluteFile().getParentFile().getAbsolutePath()

android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug
        }
    }
}
`;

const transformed = applyReleaseSigning(expoTemplateExcerpt);
assert.match(transformed, /CONTRATAME_UPLOAD_STORE_FILE/);
assert.match(transformed, /signingConfig signingConfigs\.release/);
assert.doesNotMatch(transformed, /release\s*\{[^}]*signingConfig signingConfigs\.debug/s);
assert.equal(applyReleaseSigning(transformed), transformed, 'plugin must be idempotent');
assert.throws(
  () => applyReleaseSigning('android { }'),
  /template changed/,
  'template drift must stop prebuild instead of silently restoring debug signing',
);

console.log('Release signing config plugin verified.');
