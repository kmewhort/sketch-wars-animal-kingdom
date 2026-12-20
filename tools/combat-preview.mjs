import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { mkdirSync } from 'node:fs'
mkdirSync('reports', { recursive: true })
const gaits = process.argv.includes('--gaits')
const code = await build({
  stdin: {
    contents: `
import {Scene} from './web/src/scene'
import {Game} from './packages/sim/game'
import {byName} from './packages/sim/content'
import {examples} from './web/src/ink'
import {backdrop} from './web/src/render/art'
const land=document.createElement('canvas')
land.width=1380;land.height=820;backdrop(land,0,true)
window.preview=(left,right,frame)=>{
 const game=new Game(),scene=new Scene(game), probe=new Game()
 const c=document.querySelector('canvas').getContext('2d')
 for(const [side,name] of [left,right].entries()){
   const species=byName(name)
   game.submit({seq:0,side,lane:1.28,origin:.5,species,anatomy:0,quality:.5})
   probe.submit(game.log[side])
   scene.attach(game.units[side],examples[species],'Illustrated')
 }
 // Locate impact before rendering so frames before wind-up are reachable.
 while(probe.tick<500 && !probe.units[0]?.attacks && probe.winner<0)probe.step()
 if(!probe.units[0]?.attacks)throw Error('No strike')
 while(game.tick<probe.tick+frame && game.winner<0)game.step()
 scene.draw(c,'Illustrated',false,false,true)
 c.globalCompositeOperation='destination-over'
 c.drawImage(land,0,0)
 c.globalCompositeOperation='source-over'
 return game.tick
}`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
})
const b = await chromium.launch({ channel: 'chrome' })
try {
  const page = await b.newPage({ viewport: { width: 1380, height: 820 } })
  await page.setContent(
    '<style>body{margin:0;background:#b8d874}canvas{width:100vw;height:100vh}</style><canvas></canvas>',
  )
  await page.addScriptTag({ content: code.outputFiles[0].text })
  const pairs = gaits
    ? [
        ['Bee', 'Turtle'],
        ['Spider', 'Spider'],
      ]
    : [
        ['Tiger', 'Bear'],
        ['Crocodile', 'Zebra'],
        ['Ant', 'Elephant'],
        ['Frog', 'Bee'],
        ['Kangaroo', 'Dog'],
        ['Crab', 'Shark'],
      ]
  for (const [i, pair] of pairs.entries())
    for (const [k, n] of [-4, 0, 4].entries()) {
      await page.evaluate((args) => window.preview(...args), [...pair, n])
      await page.screenshot({
        path: 'reports/brawl' + i + k + '.jpg',
        quality: 92,
        clip: { x: 390, y: 210, width: 600, height: 380 },
      })
    }
  if (process.argv.includes('--video')) {
    const enc = spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        gaits ? '18' : '30',
        '-i',
        '-',
        '-pix_fmt',
        'yuv420p',
        '-c:v',
        'libx264',
        '-crf',
        '21',
        '-movflags',
        '+faststart',
        gaits ? 'reports/gaits.mp4' : 'reports/combat.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const exit = once(enc, 'exit')
    for (const pair of pairs.slice(0, 5)) {
      for (let frame = -29; frame <= 34; frame++) {
        const jpg = await page.evaluate(
          ({ pair, frame }) => {
            window.preview(...pair, frame)
            const crop = document.createElement('canvas')
            crop.width = 832
            crop.height = 560
            crop.getContext('2d').drawImage(document.querySelector('canvas'), -274, -52)
            return crop.toDataURL('image/jpeg', 0.94).split(',')[1]
          },
          { pair, frame },
        )
        if (!enc.stdin.write(Buffer.from(jpg, 'base64'))) await once(enc.stdin, 'drain')
      }
    }
    enc.stdin.end()
    const [code] = await exit
    if (code) throw Error('Video export failed')
  }
} finally {
  await b.close()
}
