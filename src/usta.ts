// The JSON service behind https://www.usta.com/en/home/play/rankings.html.
// It needs no key, but it isn't documented, so USTA may change it.
const SEARCH_URL = 'https://services.usta.com/v1/dataexchange/rankings/search/public';
const PAGE_SIZE = 100; // the most the service allows

export const LEVELS = ['2.5', '3.0', '3.5', '4.0', '4.5', '5.0'] as const;
export const FORMATS = ['singles', 'doubles'] as const;
export const GENDERS = ['M', 'F'] as const;
export const SECTIONS = {
  Caribbean: 'S05',
  Eastern: 'S10',
  Florida: 'S15',
  'Hawaii Pacific': 'S20',
  Intermountain: 'S25',
  'Mid-Atlantic': 'S30',
  'Middle States': 'S35',
  Midwest: 'S85',
  'Missouri Valley': 'S40',
  'New England': 'S45',
  Northern: 'S55',
  'Northern California': 'S50',
  'Pacific NW': 'S60',
  Southern: 'S70',
  'Southern California': 'S65',
  Southwest: 'S75',
  Texas: 'S80',
} as const;

export type Section = keyof typeof SECTIONS;

export interface Query {
  level: (typeof LEVELS)[number];
  format: (typeof FORMATS)[number];
  gender: (typeof GENDERS)[number];
  section?: Section | undefined;
  name?: string | undefined;
}

export interface Player {
  name: string;
  city: string | null;
  state: string | null;
  section: string | null;
  district: string | null;
  points: number;
  rank: { national: number | null; section: number | null; district: number | null };
}

export interface Rankings {
  /** When USTA published the list, as YYYY-MM-DD. */
  published: string;
  /** How many players match in all, which can be more than were fetched. */
  total: number;
  players: Player[];
}

interface Page {
  publishDate: string | null;
  data: (Omit<Player, 'section' | 'district'> & { section: { name: string } | null; district: { name: string } | null })[] | null;
  pagination: { totalResults: number } | null;
}

/** An error whose message is meant for the person running the command. */
export class UserError extends Error {}

async function fetchPage(query: Query, currentPage: number): Promise<Page> {
  const selection = {
    playerType: 'ADULT',
    listType: 'STANDING',
    ageRestriction: 'Y18',
    ageRestrictionModifier: 'OVER',
    rankListGender: query.gender,
    playerLevel: `L${query.level.replace('.', '_')}`,
    matchFormat: query.format.toUpperCase(),
    // Doubles is ranked per player, and the service finds no list without this.
    ...(query.format === 'doubles' && { matchFormatType: 'INDIVIDUAL' }),
    ...(query.section && { region: { sectionCode: SECTIONS[query.section] } }),
    ...(query.name && { searchText: query.name }),
  };

  let response: Response;
  try {
    response = await fetch(SEARCH_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ selection, pagination: { pageSize: PAGE_SIZE, currentPage } }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (cause) {
    throw new UserError("Couldn't reach the USTA rankings service. Check your connection and try again.", { cause });
  }
  if (!response.ok) throw new UserError(`The USTA rankings service returned an error (HTTP ${response.status}).`);
  try {
    return (await response.json()) as Page;
  } catch (cause) {
    throw new UserError("The USTA rankings service sent a reply this version can't read.", { cause });
  }
}

/** Fetches up to `limit` players, best ranked first. */
export async function fetchRankings(query: Query, limit: number): Promise<Rankings> {
  const players: Player[] = [];
  for (let page = 1; ; page++) {
    const { publishDate, data, pagination } = await fetchPage(query, page);
    // The service answers with nulls when it has no such list.
    if (!publishDate || !data || !pagination) throw new UserError('USTA has no rankings list for that level, format and gender.');

    for (const { name, city, state, section, district, points, rank } of data) {
      players.push({ name, city, state, section: section?.name ?? null, district: district?.name ?? null, points, rank });
    }
    if (players.length >= limit || players.length >= pagination.totalResults || data.length === 0) {
      return { published: publishDate.slice(0, 10), total: pagination.totalResults, players: players.slice(0, limit) };
    }
  }
}

/**
 * Finds a player by name. An exact match wins over partial ones, and if the player
 * isn't in the given section the whole country is searched.
 */
export async function findPlayer(query: Query & { name: string }): Promise<Rankings & { searchedNationally: boolean }> {
  let found = await fetchRankings(query, PAGE_SIZE);
  const searchedNationally = found.total === 0 && query.section !== undefined;
  if (searchedNationally) found = await fetchRankings({ ...query, section: undefined }, PAGE_SIZE);

  const wanted = query.name.trim().toLowerCase();
  const exact = found.players.filter((player) => player.name.toLowerCase() === wanted);
  return { ...found, ...(exact.length > 0 && { players: exact, total: exact.length }), searchedNationally };
}
