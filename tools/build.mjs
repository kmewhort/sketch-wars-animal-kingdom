import { build } from 'esbuild'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const bundle = async (entry) =>
  (
    await build({
      entryPoints: [entry],
      minify: true,
      write: false,
      bundle: true,
      loader: { '.woff2': 'dataurl' },
    })
  ).outputFiles[0].text
mkdirSync('dist', { recursive: true })
const css = await bundle('web/style.css')
const html = readFileSync('index.html', 'utf8').replace(
  '<link rel="stylesheet" href="/web/style.css">',
  () => '<style>' + css + '</style>',
)
const js = await bundle('web/src/main.ts')
writeFileSync(
  'dist/index.html',
  html.replace('<script type="module" src="/web/src/main.ts"></script>', () => '<script>' + js + '</script>'),
)

await build({
  entryPoints: ['web/src/animal-reader.ts'],
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: 'dist/reader.mjs',
})
