const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING_MARKER = 'CONTRATAME_UPLOAD_STORE_FILE';

const signingPropertiesBlock = `
def releaseSigningProperties = new Properties()
def releaseSigningPropertiesFile = rootProject.file('release-signing.properties')
if (releaseSigningPropertiesFile.exists()) {
    releaseSigningPropertiesFile.withInputStream { releaseSigningProperties.load(it) }
}

def releaseSigningValue = { String name ->
    def projectValue = findProperty(name)
    def fileValue = releaseSigningProperties.getProperty(name)
    def environmentValue = System.getenv(name)
    return projectValue ?: fileValue ?: environmentValue
}

def releaseStoreFile = releaseSigningValue('CONTRATAME_UPLOAD_STORE_FILE')
def releaseStorePassword = releaseSigningValue('CONTRATAME_UPLOAD_STORE_PASSWORD')
def releaseKeyAlias = releaseSigningValue('CONTRATAME_UPLOAD_KEY_ALIAS')
def releaseKeyPassword = releaseSigningValue('CONTRATAME_UPLOAD_KEY_PASSWORD')
def hasReleaseSigning = [releaseStoreFile, releaseStorePassword, releaseKeyAlias, releaseKeyPassword]
    .every { value -> value != null && !value.toString().trim().isEmpty() }
`;

const releaseSigningConfigBlock = `
        if (hasReleaseSigning) {
            release {
                storeFile file(releaseStoreFile)
                storePassword releaseStorePassword
                keyAlias releaseKeyAlias
                keyPassword releaseKeyPassword
            }
        }
`;

function applyReleaseSigning(contents) {
  if (contents.includes(SIGNING_MARKER)) return contents;

  const projectRootLine = 'def projectRoot = rootDir.getAbsoluteFile().getParentFile().getAbsolutePath()';
  if (!contents.includes(projectRootLine)) {
    throw new Error('[withReleaseSigning] Expo Android template changed: project root marker not found.');
  }
  let next = contents.replace(projectRootLine, `${projectRootLine}\n${signingPropertiesBlock}`);

  const debugSigningBlock = /(signingConfigs\s*\{[\s\S]*?debug\s*\{[\s\S]*?keyPassword\s+'android'\s*\})/;
  if (!debugSigningBlock.test(next)) {
    throw new Error('[withReleaseSigning] Expo Android template changed: debug signing block not found.');
  }
  next = next.replace(debugSigningBlock, `$1${releaseSigningConfigBlock}`);

  const debugReleaseSigning = /(\n\s*release\s*\{\s*)(?:(?:\/\/[^\r\n]*)\r?\n\s*){0,3}signingConfig\s+signingConfigs\.debug/;
  if (!debugReleaseSigning.test(next)) {
    throw new Error('[withReleaseSigning] Expo Android template changed: release debug signing marker not found.');
  }
  next = next.replace(
    debugReleaseSigning,
    `$1// A final distributable is signed only with credentials kept outside Git.\n            if (hasReleaseSigning) {\n                signingConfig signingConfigs.release\n            }`,
  );

  return next;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (gradleConfig) => {
    if (gradleConfig.modResults.language !== 'groovy') {
      throw new Error('[withReleaseSigning] Only Groovy app/build.gradle files are supported.');
    }
    gradleConfig.modResults.contents = applyReleaseSigning(gradleConfig.modResults.contents);
    return gradleConfig;
  });
};

module.exports.applyReleaseSigning = applyReleaseSigning;
