#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { HELP, parseCommand, type Command } from './args.ts';
import { playerCard, playerTable, title } from './format.ts';
import { askForMissing } from './prompts.ts';
import { UserError, fetchRankings, findPlayer, type Query } from './usta.ts';

async function completeQuery({ command, query }: Command): Promise<Query> {
  const required = ['level', 'gender', 'format', ...(command === 'get' ? ['name'] : [])] as (keyof Query)[];
  const missing = required.filter((key) => query[key] === undefined);
  if (missing.length === 0) return query as Query;
  if (!process.stdin.isTTY || !process.stderr.isTTY) {
    throw new UserError(`Missing ${missing.map((key) => `--${key}`).join(', ')}. Run usta-cli --help to see the options.`);
  }
  return askForMissing(command, query);
}

async function main(): Promise<void> {
  const parsed = parseCommand(process.argv.slice(2));
  if (parsed === 'help') return console.log(HELP);
  if (parsed === 'version') {
    const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
    return console.log(version);
  }

  const query = await completeQuery(parsed);

  if (parsed.command === 'list') {
    const rankings = await fetchRankings(query, parsed.top);
    if (parsed.json) return console.log(JSON.stringify(rankings, null, 2));
    if (rankings.players.length === 0) return console.log(`No one is on the ${title(query)} list published ${rankings.published}.`);
    console.log(`${title(query)}: ${rankings.players.length} of ${rankings.total.toLocaleString('en-US')} players, published ${rankings.published}\n`);
    return console.log(playerTable(rankings.players));
  }

  const name = query.name!;
  const { searchedNationally, ...found } = await findPlayer({ ...query, name });
  if (found.players.length === 0) {
    const where = title({ ...query, section: undefined });
    throw new UserError(`No one matching "${name}" is on the ${where} list. Check the spelling, level and format.`);
  }
  if (searchedNationally) console.error(`"${name}" isn't ranked in ${query.section}, so this is from the whole country.\n`);
  if (parsed.json) return console.log(JSON.stringify(found, null, 2));

  console.log(`${title(searchedNationally ? { ...query, section: undefined } : query)}, published ${found.published}\n`);
  const [first, ...others] = found.players;
  console.log(first && others.length === 0 ? playerCard(first) : playerTable(found.players));
}

main().catch((error: unknown) => {
  if (!(error instanceof UserError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
});
