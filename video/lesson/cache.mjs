import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {copyFile, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';

export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export async function fileHash(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

export async function treeHash(directory) {
  const entries = [];
  async function walk(relative) {
    const children = await readdir(path.join(directory, relative), {withFileTypes: true});
    for (const child of children.sort((a, b) => a.name.localeCompare(b.name))) {
      const name = path.join(relative, child.name);
      if (child.isDirectory()) await walk(name);
      else entries.push([name, await fileHash(path.join(directory, name))]);
    }
  }
  await walk('');
  return digest(entries);
}

async function readEntry(directory, key, extension, destination) {
  try {
    const receipt = JSON.parse(await readFile(path.join(directory, 'receipt.json'), 'utf8'));
    if (receipt?.key !== key || receipt.extension !== extension) return false;
    await copyFile(path.join(directory, 'artifact.' + extension), destination);
    return receipt.sha256 === await fileHash(destination);
  } catch (error) {
    if (['ENOENT', 'ENOTDIR'].includes(error.code) || error instanceof SyntaxError) return false;
    throw error;
  }
}

export async function cachedArtifact({cacheDir, key, extension, destination, fresh = false, produce, validate}) {
  await mkdir(cacheDir, {recursive: true});
  const directory = path.join(cacheDir, key);
  if (!fresh && await readEntry(directory, key, extension, destination)) return {hit: true};
  await rm(destination, {force: true});
  await produce(destination);
  await validate(destination);
  const staging = await mkdtemp(path.join(cacheDir, '.write-'));
  try {
    await copyFile(destination, path.join(staging, 'artifact.' + extension));
    await writeFile(path.join(staging, 'receipt.json'), JSON.stringify({key, extension,
      sha256: await fileHash(destination)}));
    try {
      await rename(staging, directory);
    } catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
      const displaced = await mkdtemp(path.join(cacheDir, '.old-'));
      await rm(displaced, {recursive: true});
      try {
        await rename(directory, displaced);
      } catch (moveError) {
        if (moveError.code !== 'ENOENT') throw moveError;
      }
      try {
        await rename(staging, directory);
      } catch (publishError) {
        if (!['EEXIST', 'ENOTEMPTY'].includes(publishError.code)) throw publishError;
      } finally {
        await rm(displaced, {recursive: true, force: true});
      }
    }
  } finally {
    await rm(staging, {recursive: true, force: true});
  }
  return {hit: false};
}
