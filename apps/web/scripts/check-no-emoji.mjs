import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const source = join(workspace, 'src');
// Unicode string properties include flags, ZWJ sequences, keycaps and skin tones.
// The last alternative also catches text-default emoji explicitly followed by VS16.
const emoji = /\p{RGI_Emoji}|\p{Emoji_Presentation}|\p{Emoji}\uFE0F/gv;

const binaryAsset = /\.(?:png|jpe?g|webp|gif|ico|woff2?|ttf|eot|pdf|mp4|webm|avif)$/i;

async function* sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(path);
    else if (entry.isFile() && !binaryAsset.test(entry.name)) yield path;
  }
}

let found = 0;
for await (const path of sourceFiles(source)) {
  const content = await readFile(path, 'utf8');
  for (const [index, line] of content.split(/\r?\n/).entries()) {
    for (const match of line.matchAll(emoji)) {
      console.error(
        `${relative(workspace, path)}:${index + 1}:${match.index + 1} Emoji: ${match[0]}`,
      );
      found += 1;
    }
  }
}

console.log(`Emoji in apps/web/src: ${found}`);
if (found > 0) process.exitCode = 1;
