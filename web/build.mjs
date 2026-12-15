import { rm } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { compile } from "tailwindcss";

const dist = resolve(import.meta.dir, "dist");
const worker = resolve(import.meta.dir, "dist-worker");
const client = resolve(import.meta.dir, "../client");
const theme = await Bun.file(`${client}/src/theme.css`).text();
const compiler = await compile(theme, {
  async loadStylesheet(id, base) {
    const path = id === "tailwindcss" ? import.meta.resolve("tailwindcss/index.css") : import.meta.resolve(id, base);
    const file = new URL(path);
    return { path: file.pathname, base: new URL(".", file).href, content: await Bun.file(file).text() };
  },
});
const candidates = new Set();
for await (const path of new Bun.Glob("src/**/*.{ts,tsx}").scan(client)) {
  const source = await Bun.file(`${client}/${path}`).text();
  for (const token of source.match(/[\w:/.-]+/g) ?? []) candidates.add(token);
}
const css = compiler.build([...candidates]);
const common = { target: "browser", format: "esm", minify: true, define: { "process.env.NODE_ENV": '"production"' } };
await Promise.all([dist, worker].map(path => rm(path, { recursive: true, force: true })));
const app = await Bun.build({
  ...common, entrypoints: [resolve(import.meta.dir, "main-web.tsx")], outdir: dist, splitting: true,
  naming: { entry: "assets/[name]-[hash].[ext]", chunk: "assets/[name]-[hash].[ext]", asset: "assets/[name]-[hash].[ext]" },
  publicPath: "/",
  plugins: [{ name: "echo-web", setup(build) {
    build.onResolve({ filter: /^@hatch\/space-sdk\/client$/ }, () => ({ path: resolve(import.meta.dir, "shim.ts") }));
    build.onLoad({ filter: /\/theme\.css$/ }, () => ({ contents: css, loader: "css" }));
  } }],
});
function url(ext) {
  const output = app.outputs.find(file => basename(file.path).startsWith("main-") && file.path.endsWith(ext));
  if (!output) throw new Error(`Missing main ${ext} output`);
  return `/assets/${basename(output.path)}`;
}
const html = (await Bun.file(`${client}/index.html`).text())
  .replace('lang="en"', 'lang="zh-CN"')
  .replace(/<title>.*?<\/title>/, "<title>回声英语 Echo · 雅思托福英语学习</title>")
  .replace('<script src="./src/main.tsx"', `<link rel="stylesheet" href="${url(".css")}" />\n    <script src="${url(".js")}"`);
await Bun.write(`${dist}/index.html`, html);
const api = await Bun.build({ ...common, entrypoints: [resolve(import.meta.dir, "worker.ts")], outdir: worker, naming: "worker.js" });
for (const { path } of [...app.outputs, { path: `${dist}/index.html` }, ...api.outputs]) {
  const bytes = await Bun.file(path).arrayBuffer();
  console.log(`${basename(path)}: ${bytes.byteLength} bytes, gzip ${Bun.gzipSync(new Uint8Array(bytes)).length} bytes`);
}
