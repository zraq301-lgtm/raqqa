import { promises as fs } from 'node:fs';
import path from 'node:path';

const root = path.resolve('node_modules/@capacitor-community/sqlite/android/src/main/java');
const replacements = [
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
  if (!changed) throw new Error('لم توجد imports قديمة لـ SQLCipher لتحديثها.');
  console.log(`[sqlcipher] updated imports in ${changed} Java files`);
} catch (error) {
  console.error(`[sqlcipher] ${error.message}`);
  process.exit(1);
}
