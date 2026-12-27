import { FRESH, FRESH_LENGTH, FRESH_LETTERS } from '../verify/own-names.js';

const STRING_LITERAL = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;

/**
 * Writes the marked parts of a test's strings as a variable: `'Buy milk <FRESH>'` becomes `` `Buy milk ${unique}` ``.
 * Works on finished code because every kind of statement can hold such a string.
 */
export function useUniqueVariable(code: string): string {
  return code.replace(STRING_LITERAL, (literal, single?: string, double?: string) => {
    const content = single ?? double ?? '';
    if (!content.includes(FRESH)) return literal;
    const template = content.replace(/\\.|`|\$(?=\{)/gs, (part) => (part.length === 2 ? part : `\\${part}`));
    return `\`${template.replaceAll(FRESH, '${unique}')}\``;
  });
}

export const UNIQUE_VARIABLE = [
  '// Records this test creates get a new name on every run, so the ones earlier runs left behind are not in the way.',
  `const unique = Array.from({ length: ${FRESH_LENGTH} }, () => '${FRESH_LETTERS}'[Math.floor(Math.random() * ${FRESH_LETTERS.length})]).join('');`,
];
