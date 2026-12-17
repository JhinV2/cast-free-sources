// Checks each film site of sources.json, as the app does: a known film
// (Interstellar, TMDB 157336) must answer as the site. A site that moved
// with a redirection is put first by itself; one that answers nowhere is
// written in the "down" output, and the workflow then fails (GitHub mails
// the owner). Node 20, no dependency.
import { appendFile, readFile, writeFile } from "node:fs/promises";

const FILE = "sources.json";
const WAIT_MS = 15_000;
const KEPT_MAX = 5;
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36",
};

/** How each site is recognised (the same as the app's check, src/tv/<site>/<site>-site.ts). */
const CHECKS = {
  cinepulse: {
    path: "/api/fork-embeds/movie/157336",
    passes: (text) => {
      try {
        const players = JSON.parse(text).players;
        return Array.isArray(players) && players.length > 0;
      } catch {
        return false;
      }
    },
  },
  miaw: {
    path: "/film/157336/regarder",
    passes: (text) => text.includes('players\\":[') || text.includes('"players":['),
  },
};

function origin(address) {
  try {
    const url = new URL(address);
    return url.protocol === "https:" && url.hostname.includes(".") ? url.origin : null;
  } catch {
    return null;
  }
}

/** Where the site's home page leads (a site that moved sends its old address on). */
async function movedTo(address) {
  try {
    const answer = await fetch(`${address}/`, { headers: HEADERS, signal: AbortSignal.timeout(WAIT_MS) });
    await answer.body?.cancel();
    return origin(answer.url);
  } catch {
    return null;
  }
}

/** Whether `address` answers as the site; what it said instead goes in `seen`. */
async function passes(check, address, seen) {
  try {
    const answer = await fetch(`${address}${check.path}`, {
      headers: HEADERS,
      signal: AbortSignal.timeout(WAIT_MS),
    });
    const text = await answer.text();
    const isSite = answer.ok && check.passes(text);
    if (!isSite) {
      seen.push(`${address} : HTTP ${answer.status}, ${text.slice(0, 80).replace(/[\s|]+/g, " ")}`);
    }
    return isSite;
  } catch (error) {
    seen.push(`${address} : ${error.cause?.code ?? error.message}`);
    return false;
  }
}

async function findSite(name, list) {
  const check = CHECKS[name];
  if (check === undefined) {
    return { winner: list[0] ?? null, note: "pas de vérification connue" };
  }
  const seen = [];
  for (const candidate of list.map(origin).filter((address) => address !== null)) {
    const moved = (await movedTo(candidate)) ?? candidate;
    for (const address of new Set([moved, candidate])) {
      if (await passes(check, address, seen)) {
        return { winner: address, note: address === candidate ? "" : `redirigé depuis ${candidate}` };
      }
    }
  }
  return { winner: null, note: seen.join(" ; ") };
}

async function output(name, value) {
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
  }
}

const file = JSON.parse(await readFile(FILE, "utf8"));
const changed = [];
const down = [];
const lines = ["| Site | Adresse | Note |", "| --- | --- | --- |"];
for (const [name, list] of Object.entries(file.sources)) {
  const { winner, note } = await findSite(name, list);
  lines.push(`| ${name} | ${winner ?? "**ne répond plus**"} | ${note} |`);
  if (winner === null) {
    down.push(name);
  } else if (winner !== list[0]) {
    file.sources[name] = [winner, ...list.filter((address) => address !== winner)].slice(0, KEPT_MAX);
    changed.push(name);
  }
}
console.log(lines.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
}
if (changed.length > 0) {
  await writeFile(FILE, `${JSON.stringify(file, null, 2)}\n`);
}
await output("changed", changed.join(" "));
await output("down", down.join(" "));
