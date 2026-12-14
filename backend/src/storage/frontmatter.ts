import yaml from 'js-yaml';
import { unreadable } from '../utils/errors';

/** CORE_SCHEMA keeps dates as the text they are in the file instead of turning them into Date objects. */
const SCHEMA = yaml.CORE_SCHEMA;
const FRONTMATTER = /^---\n([\s\S]*?)\n---(?:\n|$)/;

export type Metadata = Record<string, unknown>;

export const normalizeText = (text: string) => text.replace(/^﻿/, '').replace(/\r\n/g, '\n');

export function parseYaml(text: string, file: string): Metadata {
  try {
    const data = yaml.load(text, { schema: SCHEMA }) ?? {};
    if (typeof data !== 'object' || Array.isArray(data)) throw new Error('expected `key: value` lines');
    return data as Metadata;
  } catch (err) {
    throw unreadable(file, `its frontmatter is not valid YAML (${(err as Error).message.split('\n')[0]})`);
  }
}

/** Lists go on one line, so the metadata block stays short above the text people read. */
export function dumpYaml(data: Metadata): string {
  const present = Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined && value !== null));
  return yaml.dump(present, { schema: SCHEMA, flowLevel: 1, lineWidth: -1 }).trimEnd();
}

export function parseDocument(text: string, file: string): { data: Metadata; body: string } {
  const source = normalizeText(text);
  const match = source.match(FRONTMATTER);
  if (!match) return { data: {}, body: source.trim() };
  return { data: parseYaml(match[1], file), body: source.slice(match[0].length).trim() };
}

export const renderDocument = (data: Metadata, body: string) => `---\n${dumpYaml(data)}\n---\n\n${body.trim()}\n`;
