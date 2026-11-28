import {execFileSync} from 'node:child_process';
import {existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const episodes = fileURLToPath(new URL('./episodes/', import.meta.url));
const names = readdirSync(episodes, {withFileTypes: true})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
const requested = process.argv.slice(2);
for (const name of requested) {
  if (!names.includes(name)) throw new Error(`找不到课程目录：${name}`);
}

for (const name of requested.length ? requested : names) {
  const prepare = join(episodes, name, 'prepare.py');
  if (existsSync(prepare)) {
    execFileSync('python3', [prepare], {stdio: 'inherit'});
  }
}
