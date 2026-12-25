import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { UserError, fetchRankings, findPlayer, type Query } from '../src/usta.ts';

const query: Query = { level: '4.0', format: 'singles', gender: 'F' };

const player = (name: string, national = 1) => ({
  name,
  uaid: '1',
  city: 'Springfield',
  state: 'MA',
  points: 1200,
  rank: { national, section: 1, district: 1 },
  section: { name: 'New England' },
  district: { name: 'New England' },
});

const page = (players: object[], totalResults = players.length) => ({
  publishDate: '2026-01-07T07:45:18.051Z',
  data: players,
  pagination: { totalResults },
});

/** Answers each request with the next reply, and records what was asked. */
function mockService(...replies: object[]) {
  const requests: any[] = [];
  mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(init.body as string));
    return Response.json(replies[requests.length - 1]);
  });
  return requests;
}

afterEach(() => mock.restoreAll());

test('sends the level, format, gender and section the service expects', async () => {
  const requests = mockService(page([player('Jane Doe')]));
  await fetchRankings({ ...query, section: 'New England' }, 20);
  const { selection } = requests[0];
  assert.equal(selection.playerLevel, 'L4_0');
  assert.equal(selection.matchFormat, 'SINGLES');
  assert.equal(selection.matchFormatType, undefined);
  assert.equal(selection.rankListGender, 'F');
  assert.deepEqual(selection.region, { sectionCode: 'S45' });
});

test('asks for the individual doubles list', async () => {
  const requests = mockService(page([player('Jane Doe')]));
  await fetchRankings({ ...query, format: 'doubles' }, 20);
  assert.equal(requests[0].selection.matchFormat, 'DOUBLES');
  assert.equal(requests[0].selection.matchFormatType, 'INDIVIDUAL');
});

test('keeps fetching pages until it has enough players', async () => {
  const full = Array.from({ length: 100 }, (_, i) => player(`Player ${i}`, i + 1));
  const requests = mockService(page(full, 250), page(full, 250));
  const rankings = await fetchRankings(query, 150);
  assert.equal(rankings.players.length, 150);
  assert.equal(rankings.total, 250);
  assert.equal(rankings.published, '2026-01-07');
  assert.deepEqual(requests.map((request) => request.pagination.currentPage), [1, 2]);
});

test('stops when the list runs out', async () => {
  const requests = mockService(page([player('Jane Doe')]));
  assert.equal((await fetchRankings(query, 500)).players.length, 1);
  assert.equal(requests.length, 1);
});

test('prefers an exact name over partial matches', async () => {
  mockService(page([player('Jane Doering'), player('Jane Doe', 2)]));
  const found = await findPlayer({ ...query, name: 'jane doe' });
  assert.deepEqual(found.players.map(({ name }) => name), ['Jane Doe']);
  assert.equal(found.total, 1);
});

test('searches the whole country when the section has no match', async () => {
  const requests = mockService(page([]), page([player('Jane Doe')]));
  const found = await findPlayer({ ...query, section: 'Texas', name: 'Jane Doe' });
  assert.equal(found.searchedNationally, true);
  assert.equal(requests[1].selection.region, undefined);
});

test('explains when USTA has no such list', async () => {
  mockService({ publishDate: null, data: null, pagination: null });
  await assert.rejects(fetchRankings(query, 20), /no rankings list/);
});

test('explains network and server failures', async () => {
  mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('fetch failed');
  });
  await assert.rejects(fetchRankings(query, 20), (error) => error instanceof UserError && /Couldn't reach/.test(error.message));
  mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  await assert.rejects(fetchRankings(query, 20), /HTTP 503/);
});
