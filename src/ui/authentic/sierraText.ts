import texts from './sierraText.json';

/** Lines `first` to `last` of an original text resource, both included. */
export function sierraLines(resource: keyof typeof texts, first: number, last: number): readonly string[] {
  return texts[resource].slice(first, last + 1);
}

/** One line of an original text resource, with each `%d` or `%s` filled in. */
export function sierraLine(resource: keyof typeof texts, index: number, ...values: (string | number)[]): string {
  let next = 0;
  return texts[resource][index].replace(/%[ds]/g, () => String(values[next++]));
}

export function pickLine(lines: readonly string[]): string {
  return lines[Math.floor(Math.random() * lines.length)];
}
