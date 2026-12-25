import { cancel, isCancel, select, text } from '@clack/prompts';
import { SECTION_NAMES } from './args.ts';
import { FORMATS, GENDERS, LEVELS, type Query, type Section } from './usta.ts';

const output = process.stderr; // keeps stdout clean for --json

function answered<T>(answer: T | symbol): T {
  if (isCancel(answer)) {
    cancel('Canceled.', { output });
    process.exit(130);
  }
  return answer as T;
}

const choose = async <T extends string>(message: string, options: { value: T; label: string }[], initialValue?: T): Promise<T> =>
  answered(await select<string>({ message, options, output, ...(initialValue !== undefined && { initialValue }) })) as T;

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** Asks for whatever the command line left out. */
export async function askForMissing(command: 'get' | 'list', query: Partial<Query>): Promise<Query> {
  const name =
    query.name ??
    (command === 'get'
      ? answered<string>(await text({ message: 'Player name', output, validate: (value) => (value?.trim() ? undefined : 'Enter a name') })).trim()
      : undefined);
  const level = query.level ?? (await choose('NTRP level', LEVELS.map((value) => ({ value, label: value })), '4.0'));
  const gender = query.gender ?? (await choose('Gender', GENDERS.map((value) => ({ value, label: value === 'M' ? 'Men' : 'Women' }))));
  const format = query.format ?? (await choose('Format', FORMATS.map((value) => ({ value, label: capitalize(value) }))));
  const section =
    query.section ??
    ((await choose<Section | ''>('Section', [
      { value: '', label: 'Whole country' },
      ...SECTION_NAMES.map((value) => ({ value, label: value })),
    ])) ||
      undefined);
  return { name, level, gender, format, section };
}
