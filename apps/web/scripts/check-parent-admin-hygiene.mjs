import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../', import.meta.url));

const TARGETS = [
  join(workspace, 'src', 'features', 'parent'),
  join(workspace, 'src', 'features', 'admin'),
  join(workspace, 'src', 'services', 'parentRepository.ts'),
  join(workspace, 'src', 'services', 'adminRepository.ts'),
];

// Unicode string properties include flags, ZWJ sequences, keycaps and skin tones.
// The last alternative also catches text-default emoji explicitly followed by VS16.
const EMOJI_RE = /\p{RGI_Emoji}|\p{Emoji_Presentation}|\p{Emoji}\uFE0F/gv;

// Matches prohibited Russian legal citations in UI/source copy (uses \p{L} so Cyrillic
// inflections such as "Федерального закона" are caught reliably in JS).
const LEGAL_RE = /152-?\s*фз|фз-?\s*152|федеральн[\p{L}\w]*\s+закон|ст\.\s*9/giu;

const TEST_FILE_RE = /\.(test|spec)\.[^.]+$/i;

function isTestEntry(name) {
  return name === '__tests__' || TEST_FILE_RE.test(name);
}

async function* collectFiles(targetPath) {
  const info = await stat(targetPath);
  if (info.isFile()) {
    if (!isTestEntry(basename(targetPath))) {
      yield targetPath;
    }
    return;
  }
  if (info.isDirectory()) {
    const entries = await readdir(targetPath, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (isTestEntry(entry.name)) continue;
      const fullPath = join(targetPath, entry.name);
      if (entry.isDirectory()) yield* collectFiles(fullPath);
      else if (entry.isFile()) yield fullPath;
    }
  }
}

let emojiHits = 0;
let legalHits = 0;
let filesScanned = 0;

for (const target of TARGETS) {
  for await (const filePath of collectFiles(target)) {
    filesScanned += 1;
    const content = await readFile(filePath, 'utf8');
    const relPath = relative(workspace, filePath);

    for (const [index, line] of content.split(/\r?\n/).entries()) {
      for (const match of line.matchAll(EMOJI_RE)) {
        console.error(`${relPath}:${index + 1}:${match.index + 1} Emoji: ${match[0]}`);
        emojiHits += 1;
      }
      for (const match of line.matchAll(LEGAL_RE)) {
        console.error(`${relPath}:${index + 1}:${match.index + 1} Legal citation: ${match[0]}`);
        legalHits += 1;
      }
    }
  }
}

console.log(`FILES_SCANNED=${filesScanned}`);
console.log(`EMOJI_HITS=${emojiHits}`);
console.log(`LEGAL_HITS=${legalHits}`);

if (emojiHits > 0 || legalHits > 0) {
  process.exitCode = 1;
}
