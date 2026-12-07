import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const file = (path) => new URL(path, root);

if (process.env.VITE_ADMOB_ENABLED === 'true') {
  throw new Error('Refusing to strip AdMob from a build that explicitly enables it.');
}

async function replaceRequired(path, pattern, replacement, label) {
  const target = file(path);
  const before = await readFile(target, 'utf8');
  const after = before.replace(pattern, replacement);
  if (after === before) throw new Error(`Expected ${label} in ${path}, but did not find it.`);
  await writeFile(target, after);
}

await replaceRequired(
  'android/capacitor.settings.gradle',
  /include ':capacitor-community-admob'\r?\nproject\(':capacitor-community-admob'\)\.projectDir = new File\([^\n]*\)\r?\n?/,
  '',
  'AdMob project registration',
);

await replaceRequired(
  'android/app/capacitor.build.gradle',
  /\s*implementation project\(':capacitor-community-admob'\)\r?\n/,
  '\n',
  'AdMob Gradle dependency',
);

const registryPath = file('android/app/src/main/assets/capacitor.plugins.json');
const registry = JSON.parse(await readFile(registryPath, 'utf8'));
const filteredRegistry = registry.filter((plugin) => plugin.pkg !== '@capacitor-community/admob');
if (filteredRegistry.length === registry.length) {
  throw new Error('Expected AdMob in Capacitor plugin registry, but did not find it.');
}
await writeFile(registryPath, `${JSON.stringify(filteredRegistry, null, 2)}\n`);

await replaceRequired(
  'android/app/src/main/AndroidManifest.xml',
  /\s*<!-- Google test App ID\. Replace with the production App ID before release\. -->\s*<meta-data\s+android:name="com\.google\.android\.gms\.ads\.APPLICATION_ID"\s+android:value="@string\/admob_app_id"\s*\/>\s*/,
  '\n        ',
  'AdMob manifest App ID',
);

await replaceRequired(
  'android/app/src/main/res/values/strings.xml',
  /\s*<!-- Production Android AdMob App ID supplied by the owner\. -->\s*<string name="admob_app_id">[^<]*<\/string>\s*/,
  '\n',
  'AdMob resource App ID',
);

const checks = [
  ['android/capacitor.settings.gradle', /capacitor-community-admob|admob/i],
  ['android/app/capacitor.build.gradle', /capacitor-community-admob|admob/i],
  ['android/app/src/main/AndroidManifest.xml', /APPLICATION_ID|admob_app_id|com\.google\.android\.gms\.ads/i],
  ['android/app/src/main/res/values/strings.xml', /admob_app_id/i],
];
for (const [path, pattern] of checks) {
  const contents = await readFile(file(path), 'utf8');
  if (pattern.test(contents)) throw new Error(`AdMob reference remains in ${path}.`);
}
if (filteredRegistry.some((plugin) => plugin.pkg === '@capacitor-community/admob')) {
  throw new Error('AdMob remains in the Capacitor plugin registry.');
}

console.log('AdMob native plugin, SDK registration, and App ID removed from this Android build.');
