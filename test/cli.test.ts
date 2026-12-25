import assert from 'node:assert/strict';
import { stripVTControlCharacters } from 'node:util';
import { test } from 'node:test';
import { parseCommand } from '../src/args.ts';
import { playerCard, playerTable, title } from '../src/format.ts';
import type { Player } from '../src/usta.ts';

const player: Player = {
  name: 'Jane Doe',
  city: 'Springfield',
  state: 'MA',
  section: 'New England',
  district: 'New England',
  points: 1234,
  rank: { national: 1050, section: 12, district: null },
};

test('reads options in any letter case', () => {
  assert.deepEqual(parseCommand(['get', '-n', ' Jane Doe ', '-l', '4.0', '-g', 'f', '-f', 'SINGLES', '-s', 'new england', '--json']), {
    command: 'get',
    query: { name: 'Jane Doe', level: '4.0', gender: 'F', format: 'singles', section: 'New England' },
    top: 20,
    json: true,
  });
});

test('shows help with no command, and the version', () => {
  assert.equal(parseCommand([]), 'help');
  assert.equal(parseCommand(['list', '--help']), 'help');
  assert.equal(parseCommand(['-v']), 'version');
});

test('rejects bad input with a useful message', () => {
  const cases: [string[], RegExp][] = [
    [['watch'], /Unknown command "watch"/],
    [['list', '-l', '9.0'], /--level must be one of: 2\.5/],
    [['list', '-t', '0'], /whole number/],
    [['list', '-n', 'Jane'], /only works with get/],
    [['get', '-t', '5'], /only works with list/],
    [['get', '-n', 'Jane', 'Doe'], /quotes/],
    [['get', '--nope'], /--nope/],
  ];
  for (const [argv, message] of cases) assert.throws(() => parseCommand(argv), message, argv.join(' '));
});

test('formats a player and a table', () => {
  assert.equal(title({ level: '4.0', format: 'doubles', gender: 'M' }), "National men's 4.0 doubles");
  const card = stripVTControlCharacters(playerCard(player));
  assert.match(card, /^Jane Doe\nNational +1,050\nNew England +12\nDistrict +-\n/);
  const [header, row] = stripVTControlCharacters(playerTable([player])).split('\n');
  assert.equal(header, 'National  Section  District  Name      Points  Location');
  assert.equal(row, '   1,050       12         -  Jane Doe   1,234  Springfield, MA');
});
