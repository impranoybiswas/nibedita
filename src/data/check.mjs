import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(dir, "channels.ts"), "utf8");
const re = /name:\s*"([^"]+)"[\s\S]*?streamUrl:\s*"([^"]+)"/g;

await Promise.all(
  [...src.matchAll(re)].map(async ([, name, url]) => {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (!res.ok) console.log(res.status, name, url);
      await res.body?.cancel();
    } catch {
      console.log("FAIL", name, url);
    }
  }),
);
console.log("Check shesh");
