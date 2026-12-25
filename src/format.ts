import { styleText } from 'node:util';
import type { Player, Query } from './usta.ts';

const location = ({ city, state }: Player) => [city, state].filter(Boolean).join(', ') || '-';
const cell = (value: string | number | null) => (value === null ? '-' : value.toLocaleString('en-US'));

export function title({ section, gender, level, format }: Query): string {
  return `${section ?? 'National'} ${gender === 'M' ? "men's" : "women's"} ${level} ${format}`;
}

export function playerCard(player: Player): string {
  const rows: [string, string][] = [
    ['National', cell(player.rank.national)],
    [player.section ?? 'Section', cell(player.rank.section)],
    [player.district === player.section ? 'District' : (player.district ?? 'District'), cell(player.rank.district)],
    ['Points', cell(player.points)],
    ['Location', location(player)],
  ];
  const width = Math.max(...rows.map(([label]) => label.length));
  return [styleText('bold', player.name), ...rows.map(([label, value]) => `${styleText('dim', label.padEnd(width))}  ${value}`)].join('\n');
}

export function playerTable(players: Player[]): string {
  const header = ['National', 'Section', 'District', 'Name', 'Points', 'Location'];
  const rightAligned = new Set([0, 1, 2, 4]);
  const rows = players.map((player) => [
    cell(player.rank.national),
    cell(player.rank.section),
    cell(player.rank.district),
    player.name,
    cell(player.points),
    location(player),
  ]);
  const widths = header.map((label, i) => Math.max(label.length, ...rows.map((row) => row[i]!.length)));
  const line = (cells: string[]) =>
    cells.map((text, i) => (rightAligned.has(i) ? text.padStart(widths[i]!) : text.padEnd(widths[i]!))).join('  ').trimEnd();
  return [styleText('dim', line(header)), ...rows.map(line)].join('\n');
}
