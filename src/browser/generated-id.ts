/** Ids a framework numbers in the order it renders controls, so another load or another path gives another number. */
const FRAMEWORK_ID =
  /^(?:v-\d+(?:-\d+)*|:[a-z]?r?[\da-z]+:|«[\da-z]+»|_[a-z]?r?_[\da-z]+_|ember\d+|mui-\d+|(?:radix|headlessui|react-aria|react-select|el-id|cdk|mat|reka|ark)-.*\d.*)$/i;
const UUID = /[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/i;
const MIN_RANDOM_LENGTH = 7;

/** Whether letters alone cannot be a word or an abbreviation of a few of them: five consonants in a row, or almost no vowel. */
function unpronounceable(letters: string): boolean {
  if (letters.length < MIN_RANDOM_LENGTH) return false;
  const vowels = letters.match(/[aeiouy]/g)?.length ?? 0;
  return /[^aeiouy]{5,}/.test(letters) || vowels / letters.length < 0.2;
}

function looksRandom(part: string): boolean {
  if (part.length < MIN_RANDOM_LENGTH || !/^[\da-z]+$/i.test(part)) return false;
  // camelCase is written by a person; a random part is in one case or mixes digits in.
  if (/^\d+$/.test(part)) return false;
  if (!/\d/.test(part)) return part === part.toLowerCase() && unpronounceable(part);
  // A word with a number after it ("address2", "february2027") is a name; digits anywhere else are not.
  const word = /^([a-z]+)\d{1,4}$/i.exec(part)?.[1];
  return word === undefined || unpronounceable(word.toLowerCase());
}

/**
 * Whether an element id looks made up on each page load (`task-add-textarea-mwqwxgely`, `:r1:`, `v-12`) rather than
 * written by the application's author. A step that names such an id cannot be replayed: the next load has another one.
 * It is a guess, so a caller should prefer another locator when it says yes, not refuse the id outright.
 */
export function looksGeneratedId(id: string): boolean {
  return FRAMEWORK_ID.test(id) || UUID.test(id) || id.split(/[^\da-z]+/i).some(looksRandom);
}
