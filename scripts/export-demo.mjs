import { build } from 'esbuild';
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const dir = process.cwd();
const read = (path) => readFile(path, 'utf8');
const data = async (path, type) =>
  'data:' + type + ';base64,' + (await readFile(path)).toString('base64');

const covers = Object.fromEntries(
  await Promise.all(
    (await readdir('public/covers'))
      .filter((name) => name.endsWith('.webp'))
      .sort()
      .map(async (name) => [name.slice(0, -5), await data('public/covers/' + name, 'image/webp')]),
  ),
);
const bundled = await build({
  stdin: {
    contents:
      "import {createRoot} from 'react-dom/client';import Desk from './app/components/Desk';createRoot(document.getElementById('desk')).render(<Desk/>);",
    loader: 'tsx',
    resolveDir: dir,
  },
  jsx: 'automatic',
  platform: 'browser',
  target: 'es2022',
  bundle: true,
  write: false,
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'inline',
  plugins: [
    {
      name: 'portable-edition',
      setup(builder) {
        builder.onResolve({ filter: /^@\/lib\/edition$/ }, () => ({
          path: 'edition',
          namespace: 'offline',
        }));
        builder.onLoad({ filter: /.*/, namespace: 'offline' }, () => ({
          contents:
            'const covers=' +
            JSON.stringify(covers) +
            ';export const portable=true;export const coverUrl=(name)=>covers[name];',
        }));
      },
    },
  ],
});
const markup = bundled.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script');
const css = await build({
  stdin: {
    contents:
      "@import '@fontsource-variable/dm-sans';@import '@fontsource-variable/source-serif-4/standard.css';@import './app/globals.css';",
    loader: 'css',
    resolveDir: dir,
  },
  bundle: true,
  write: false,
  minify: true,
  loader: { '.woff2': 'dataurl', '.svg': 'dataurl' },
  plugins: [
    {
      name: 'paper',
      setup(builder) {
        builder.onResolve({ filter: /^\/paper\.svg$/ }, () => ({
          path: resolve('public/paper.svg'),
        }));
      },
    },
  ],
});
const icon = await data('app/icon.svg', 'image/svg+xml');
const styles = css.outputFiles[0].text.replaceAll(/<\/style/gi, '<\\/style');
const notices = (
  await Promise.all(
    [
      'LICENSE',
      'node_modules/react/LICENSE',
      'node_modules/react-dom/LICENSE',
      'node_modules/scheduler/LICENSE',
      'node_modules/lucide-react/LICENSE',
      'node_modules/qrcode.react/LICENSE',
      'node_modules/@fontsource-variable/dm-sans/LICENSE',
      'node_modules/@fontsource-variable/source-serif-4/LICENSE',
    ].map(async (path) => path + '\n' + (await read(path))),
  )
)
  .join('\n')
  .replaceAll('-->', '-- >');
await mkdir('out', { recursive: true });
const html = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; font-src data:; connect-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">",
  '<title>ShelfKnot · Offline demo</title><link rel="icon" href="' + icon + '">',
  '<style>' + styles + '</style></head><body><div id="desk"></div>',
  '<noscript>ShelfKnot needs JavaScript to calculate a swap.</noscript>',
  '<script>' + markup + '</script></body></html>',
  '<!--\n' + notices + '\n-->',
].join('\n');
await writeFile('out/ShelfKnot.html', html);
console.log('Wrote out/ShelfKnot.html (' + Buffer.byteLength(html) + ' bytes).');
