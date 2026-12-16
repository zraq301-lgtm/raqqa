import { promises as fs } from 'node:fs';
import path from 'node:path';

const root = path.resolve('node_modules/@capacitor-community/sqlite/android/src/main/java');
const gradleFile = path.resolve('node_modules/@capacitor-community/sqlite/android/build.gradle');
const replacements = [
  ['net.sqlcipher.database.SQLiteException', 'android.database.SQLException'],
  ['net.sqlcipher.Cursor', 'android.database.Cursor'],
  ['net.zetetic.database.sqlcipher.SQLiteException', 'android.database.SQLException'],
  ['net.zetetic.database.Cursor', 'android.database.Cursor'],
  ['net.sqlcipher.database.', 'net.zetetic.database.sqlcipher.'],
  ['net.sqlcipher.', 'net.zetetic.database.'],
];

async function walk(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(fullPath));
    else if (entry.isFile() && fullPath.endsWith('.java')) files.push(fullPath);
  }
  return files;
}

try {
  const files = await walk(root);
  let changed = 0;
  for (const file of files) {
    const original = await fs.readFile(file, 'utf8');
    let updated = original;
    for (const [from, to] of replacements) updated = updated.replaceAll(from, to);
    if (updated !== original) {
      await fs.writeFile(file, updated);
      changed += 1;
    }
  }
  if (!changed) console.log('[sqlcipher] Java imports already use the modern package');

  const originalGradle = await fs.readFile(gradleFile, 'utf8');
  const legacyDependency = "implementation 'net.zetetic:android-database-sqlcipher:4.5.3'";
  const modernDependency = "implementation 'net.zetetic:sqlcipher-android:4.10.0'";
  if (!originalGradle.includes(legacyDependency) && !originalGradle.includes(modernDependency)) {
    throw new Error('لم توجد dependency SQLCipher المتوقعة داخل إضافة SQLite.');
  }
  const updatedGradle = originalGradle.replace(legacyDependency, modernDependency);
  if (updatedGradle !== originalGradle) await fs.writeFile(gradleFile, updatedGradle);

  console.log(`[sqlcipher] updated imports in ${changed} Java files`);
  console.log(`[sqlcipher] ${updatedGradle !== originalGradle ? 'replaced' : 'verified'} SQLite module dependency`);
} catch (error) {
  console.error(`[sqlcipher] ${error.message}`);
  process.exit(1);
}
