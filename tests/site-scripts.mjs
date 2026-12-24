// The site's own scripts, loaded as a browser would but with no browser: each attaches itself to `window`.
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
export const read = (path) => readFileSync(new URL(path, root), "utf8");
export const json = (path) => JSON.parse(read(path));

export function load(...names) {
  const window = { URLSearchParams, TextEncoder, TextDecoder, btoa, atob };
  window.window = window;
  const context = vm.createContext(window);
  for (const name of names) vm.runInContext(read(`assets/site/${name}.js`), context, { filename: `assets/site/${name}.js` });
  return window;
}

// A value made inside the vm, as this side's own objects, so deepEqual compares only what it holds
export const plain = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
