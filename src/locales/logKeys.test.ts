import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import en from './en.json';
import he from './he.json';

const ENGINE_DIR = path.resolve('src/engine');

function engineLogKeys(): string[] {
  const files = (fs.readdirSync(ENGINE_DIR, { recursive: true }) as string[])
    .filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts'));
  const keys = files.flatMap(f =>
    [...fs.readFileSync(path.join(ENGINE_DIR, f), 'utf8').matchAll(/\bkey: '([a-zA-Z]+\.[A-Za-z.]+)'/g)].map(m => m[1])
  );
  return [...new Set(keys)].sort();
}

function hasText(locale: unknown, key: string): boolean {
  const value = key.split('.').reduce<any>((node, part) => node?.[part], locale);
  return typeof value === 'string';
}

describe('engine log messages', () => {
  it.each([['en', en], ['he', he]])('all have text in %s', (_name, locale) => {
    const keys = engineLogKeys();
    expect(keys.length).toBeGreaterThan(150);
    expect(keys.filter(key => !hasText(locale, key))).toEqual([]);
  });
});
