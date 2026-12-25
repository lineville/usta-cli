# USTA CLI

[![CI](https://github.com/lineville/usta-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/lineville/usta-cli/actions/workflows/ci.yml)

Look up [USTA](https://www.usta.com/en/home/play/rankings.html) NTRP tennis rankings from your terminal, by player or by section.

```console
$ usta-cli list -l 4.0 -g F -f singles -s "New England" -t 3
New England women's 4.0 singles: 3 of 120 players, published 2026-01-07

National  Section  District  Name          Points  Location
       4        1         1  Jane Doe       4,870  Boston, MA
      11        2         2  Ana Example    4,105  Hartford, CT
      32        3         3  Sam Sample     3,240  Portland, ME
```

## Install

You need [Node.js](https://nodejs.org) 22 or later. To run it without installing anything:

```console
npx github:lineville/usta-cli list
```

To install the `usta-cli` command:

```console
git clone https://github.com/lineville/usta-cli
cd usta-cli
npm install
npm install --global .
```

## Use

```console
usta-cli get  --name "Jane Doe" --level 4.0 --gender F --format singles
usta-cli list --level 4.5 --gender M --format doubles --section Texas --top 50
```

| Option | Values |
| --- | --- |
| `-n`, `--name` | The player to look up. `get` only. Part of a name works too |
| `-l`, `--level` | `2.5`, `3.0`, `3.5`, `4.0`, `4.5`, `5.0` |
| `-g`, `--gender` | `M`, `F` |
| `-f`, `--format` | `singles`, `doubles` |
| `-s`, `--section` | A USTA section, such as `"New England"`. Leave it out for the whole country |
| `-t`, `--top` | How many players to show. `list` only, 20 by default |
| `--json` | Print JSON, for use in scripts |

`usta-cli --help` lists every section. In a terminal, you're asked for any required option you leave out.

If a player isn't ranked in the section you give, `get` looks through the whole country instead.

### Weekly check

USTA publishes new lists on Wednesdays. To keep a record of a ranking, add a line like this to your crontab:

```console
0 18 * * 3 usta-cli get -n "Jane Doe" -l 4.0 -g F -f singles >> ~/ranking.txt 2>&1
```

## Coming from version 2

Version 3 is a rewrite in TypeScript. It reads the same data as the USTA website directly, so it no longer needs .NET or Chrome.

- `subscribe` and `unsubscribe` are gone, along with the weekly emails. Use the weekly check above instead.
- `--output json` is now `--json`, and the JSON has a new shape. `--output html` is gone.
- `--format DOUBLES` now shows doubles. Version 2 could show singles instead.
- Version 2 on NuGet no longer gets updates. Remove it with `dotnet tool uninstall --global usta-cli`.

## Develop

```console
npm install
npm test
node src/cli.ts list -l 4.0 -g F -f singles
```

The USTA service isn't documented, so it could change without notice. The code that talks to it is all in `src/usta.ts`.

This project isn't affiliated with the USTA. It's available under the [MIT License](LICENSE.md).
