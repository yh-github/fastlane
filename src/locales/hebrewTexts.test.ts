import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import he from './he.json';

const SRC = join(__dirname, '..');

/** Screens only developers open stay in English. */
const DEVELOPER_ONLY = /DebugEventsModal|ApartmentMockupSandbox|home\/(PantryCard|ChoresCards|LeisureCards)\.tsx$|[\\/]cli/;

interface UsedText {
  where: string;
  /** The key, or only its fixed beginning when the rest is worked out while playing. */
  key: string;
  isPrefix: boolean;
  /** The values handed to the text; unknown when they are not written out on the spot. */
  values?: string[];
}

function listSources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return listSources(path);
    return /\.tsx?$/.test(path) && !/\.test\.|\.d\.ts$/.test(path) && !DEVELOPER_ONLY.test(path) ? [path] : [];
  });
}

function readKey(node?: ts.Expression): { key: string; isPrefix: boolean } | undefined {
  if (!node) return undefined;
  if (ts.isStringLiteralLike(node)) return { key: node.text, isPrefix: false };
  if (ts.isTemplateExpression(node) && node.head.text) return { key: node.head.text, isPrefix: true };
  return undefined;
}

function readValues(node?: ts.Expression): string[] | undefined {
  if (!node) return [];
  if (!ts.isObjectLiteralExpression(node) || node.properties.some(ts.isSpreadAssignment)) return undefined;
  return node.properties.flatMap(property => (property.name ? [property.name.getText()] : []));
}

function findTexts(path: string): UsedText[] {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  const texts: UsedText[] = [];
  const add = (call: ts.CallExpression, section: string, options?: ts.Expression) => {
    const key = readKey(call.arguments[0]);
    if (!key) return;
    const line = source.getLineAndCharacterOfPosition(call.getStart()).line + 1;
    texts.push({
      where: `${relative(SRC, path)}:${line}`,
      key: section + key.key,
      isPrefix: key.isPrefix,
      values: readValues(options),
    });
  };

  /** `sections` are the names given to `scopedTranslate(t, 'section')` where the node is. */
  const visit = (node: ts.Node, sections: Map<string, string>) => {
    const inner = ts.isBlock(node) ? new Map(sections) : sections;
    if (ts.isVariableDeclaration(node) && node.initializer && ts.isCallExpression(node.initializer)
      && node.initializer.expression.getText() === 'scopedTranslate') {
      const section = readKey(node.initializer.arguments[1]);
      if (section) inner.set(node.name.getText(), `${section.key}.`);
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText();
      const section = inner.get(callee);
      if (section) add(node, section, node.arguments[2]);
      else if (callee === 't' || callee.endsWith('.t')) add(node, '', node.arguments[1]);
    }
    ts.forEachChild(node, child => visit(child, inner));
  };
  visit(source, new Map());
  return texts;
}

function flatten(node: unknown, prefix = ''): Array<[string, string]> {
  if (typeof node === 'string') return [[prefix, node]];
  return Object.entries(node as Record<string, unknown>)
    .flatMap(([key, child]) => flatten(child, prefix ? `${prefix}.${key}` : key));
}

const hebrew = new Map(flatten(he));
const used = listSources(SRC).flatMap(findTexts);

describe('Hebrew texts', () => {
  it('finds the texts the game uses', () => {
    expect(used.length).toBeGreaterThan(500);
  });

  it('has a Hebrew version of every text', () => {
    const missing = used
      .filter(({ key, isPrefix }) => (isPrefix
        ? ![...hebrew.keys()].some(known => known.startsWith(key))
        : !hebrew.has(key)))
      .map(({ key, where }) => `${key} (${where})`);
    expect([...new Set(missing)]).toEqual([]);
  });

  it('only mentions values the code hands over', () => {
    const wrong = used.flatMap(({ key, isPrefix, values, where }) => {
      const text = hebrew.get(key);
      if (isPrefix || !text || !values) return [];
      return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)]
        .filter(([, value]) => !values.includes(value))
        .map(([, value]) => `${key} mentions ${value} (${where})`);
    });
    expect(wrong).toEqual([]);
  });
});
