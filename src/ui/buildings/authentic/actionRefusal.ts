import type { TFunction } from 'i18next';

interface LogEntry { key: string; params?: Record<string, unknown> }

/**
 * What the clerk says when the engine turned an action down, or undefined when it went through.
 *
 * @param lines The clerk's own words by log key. Other refusals use the game's general text.
 */
export function describeRefusal(
  result: LogEntry | LogEntry[] | null | undefined | void,
  lines: Record<string, string>,
  t: TFunction
): string | undefined {
  const log = Array.isArray(result) ? result[0] : result;
  if (!log?.key?.startsWith('action.error.')) return undefined;
  return lines[log.key] ?? String(t(log.key, log.params ?? {}));
}
