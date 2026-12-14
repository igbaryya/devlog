/** Names for the same thing, one group on each line: "Jenkins = build server, build machine". */
export const formatWords = (words: string[][]) => words.map(([name, ...others]) => `${name} = ${others.join(', ')}`).join('\n');

/** Throws with the line to fix when one of them doesn't say what the name stands for. */
export function parseWords(text: string): string[][] {
  return text.split('\n').flatMap((line) => {
    if (!line.trim()) return [];
    const [name, others, ...rest] = line.split('=');
    const words = [name, ...(others ?? '').split(',')].map((word) => word.trim()).filter(Boolean);
    if (!name.trim() || words.length < 2 || rest.length) throw new Error(`“${line.trim()}” should look like this: Jenkins = build server`);
    return [words];
  });
}
