import { existsSync, readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs';

export class SaveError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = 'SaveError';
  }
}

export function createStore(filePath) {
  const tmpPath = `${filePath}.tmp`;
  let data;

  if (existsSync(filePath)) {
    const text = readFileSync(filePath, 'utf8');
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new Error(`Data file ${filePath} is not valid JSON: ${err.message}`);
    }
    if (data === null || typeof data !== 'object' || Array.isArray(data)
      || data.events === null || typeof data.events !== 'object' || Array.isArray(data.events)) {
      throw new Error(`Data file ${filePath} does not have the expected { "events": {} } shape`);
    }
  } else {
    data = { events: {} };
  }

  return {
    /** Returns a copy of the last saved data. */
    load() {
      return JSON.parse(JSON.stringify(data));
    },

    /** Saves a full data object. Keeps old data and throws SaveError on failure. */
    save(newData) {
      try {
        const copy = JSON.parse(JSON.stringify(newData));
        writeFileSync(tmpPath, JSON.stringify(copy, null, 2));
        renameSync(tmpPath, filePath);
        data = copy;
      } catch (err) {
        try {
          if (existsSync(tmpPath)) rmSync(tmpPath, { recursive: true, force: true });
        } catch { /* ignore cleanup failure */ }
        throw new SaveError('The change was not saved', err);
      }
    },
  };
}
