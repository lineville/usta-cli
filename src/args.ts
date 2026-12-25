import { parseArgs } from 'node:util';
import { FORMATS, GENDERS, LEVELS, SECTIONS, UserError, type Query, type Section } from './usta.ts';

export const SECTION_NAMES = Object.keys(SECTIONS) as Section[];

export const HELP = `Look up USTA NTRP tennis rankings.

Usage
  usta-cli get   [options]   One player's ranking
  usta-cli list  [options]   The top players at a level

Options
  -n, --name <name>        Player to look up (get only)
  -l, --level <level>      ${LEVELS.join(', ')}
  -g, --gender <gender>    ${GENDERS.join(', ')}
  -f, --format <format>    ${FORMATS.join(', ')}
  -s, --section <section>  USTA section. Leave it out for the whole country
  -t, --top <number>       How many players to show (list only, default 20)
      --json               Print JSON
  -h, --help               Show this help
  -v, --version            Show the version

Sections
  ${SECTION_NAMES.slice(0, 9).join(', ')},
  ${SECTION_NAMES.slice(9).join(', ')}

In a terminal, you're asked for any required option you leave out.

Examples
  usta-cli get -n "Jane Doe" -l 4.0 -g F -f singles
  usta-cli list -l 4.5 -g M -f doubles -s "New England" -t 50
`;

export interface Command {
  command: 'get' | 'list';
  query: Partial<Query>;
  top: number;
  json: boolean;
}

function oneOf<T extends string>(flag: string, value: string | undefined, allowed: readonly T[]): T | undefined {
  if (value === undefined) return undefined;
  const match = allowed.find((option) => option.toLowerCase() === value.toLowerCase());
  if (!match) throw new UserError(`--${flag} must be one of: ${allowed.join(', ')}`);
  return match;
}

export function parseCommand(argv: string[]): Command | 'help' | 'version' {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        name: { type: 'string', short: 'n' },
        level: { type: 'string', short: 'l' },
        gender: { type: 'string', short: 'g' },
        format: { type: 'string', short: 'f' },
        section: { type: 'string', short: 's' },
        top: { type: 'string', short: 't' },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (error) {
    throw new UserError((error as Error).message);
  }
  const { values, positionals } = parsed;
  if (values.version) return 'version';
  const [command, ...extra] = positionals;
  if (values.help || command === undefined) return 'help';
  if (command !== 'get' && command !== 'list') throw new UserError(`Unknown command "${command}". Run usta-cli --help to see the commands.`);
  if (extra.length > 0) throw new UserError(`Unexpected "${extra.join(' ')}". Put names with spaces in quotes.`);
  if (command === 'list' && values.name !== undefined) throw new UserError('--name only works with get.');
  if (command === 'get' && values.top !== undefined) throw new UserError('--top only works with list.');
  if (values.name !== undefined && !values.name.trim()) throw new UserError("--name can't be empty.");
  if (values.top !== undefined && !/^[1-9]\d*$/.test(values.top)) throw new UserError('--top must be a whole number above 0.');

  return {
    command,
    query: {
      name: values.name?.trim(),
      level: oneOf('level', values.level, LEVELS),
      gender: oneOf('gender', values.gender, GENDERS),
      format: oneOf('format', values.format, FORMATS),
      section: oneOf('section', values.section, SECTION_NAMES),
    },
    top: Number(values.top ?? 20),
    json: values.json,
  };
}
