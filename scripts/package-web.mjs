import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// ForgeAX 0.5.0 already pins this archive codec in its devkit dependency tree.
const { strFromU8, strToU8, unzipSync, zipSync } = createRequire(import.meta.resolve('@forgeax/engine/devkit'))('fflate')
const forgeax = fileURLToPath(new URL('../node_modules/@forgeax/engine/dist/bin/forgeax.mjs', import.meta.url))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

function runForgeax(command, args) {
  const child = spawnSync(process.execPath, [forgeax, 'project', command, ...args], { stdio: 'inherit' })
  if (child.error) throw child.error
  if (child.status !== 0) process.exitCode = child.status ?? 1
  return child.status === 0
}

function adaptPlayer(read, has, write, assetPrefix) {
  const html = strFromU8(read('index.html'))
  const manifest = JSON.parse(strFromU8(read('forgeax-dist.json')))
  const scripts = [...html.matchAll(/<script\b([^>]*)>\s*<\/script>/gi)].flatMap(match => {
    const attrs = match[1]
    const src = attrs.match(/\bsrc=(["'])([^"']+)\1/i)?.[2]
    return src && /\btype=(["'])module\1/i.test(attrs) ? [{ tag: match[0], src }] : []
  })
  if (scripts.length === 1 && /^(?:\.|)\/assets\/index-[\w-]+\.js$/.test(scripts[0].src)) return
  const isForgeaxAsset = path => /^(?:\.|)\/assets\/(?:rolldown-runtime|engine)-[\w-]+\.js$/.test(path)
  if (scripts.length < 2 || !scripts.some(({ src }) => src.includes('/engine-')) ||
      !scripts.every(({ src }) => isForgeaxAsset(src) && has('assets/' + basename(src)))) {
    throw new Error('Unexpected ForgeAX web module layout. Verify the packaging integration before previewing.')
  }
  const entry = strToU8(scripts.map(({ src }) => `await import(${JSON.stringify('./' + basename(src))})\n`).join(''))
  const entryPath = `assets/index-${digest(entry).slice(0, 12)}.js`
  const entryTag = `<script type="module" crossorigin src="${assetPrefix}${entryPath}"></script>`
  const info = (path, mediaType, bytes) => ({ path, mediaType, bytes: bytes.length, sha256: digest(bytes) })
  let adapted = html
  for (const [index, { tag }] of scripts.entries()) adapted = adapted.replace(tag, index === 0 ? entryTag : '')
  const adaptedHtml = strToU8(adapted)
  const indexRecord = manifest.artifacts.find(({ path }) => path === 'index.html')
  if (!indexRecord || manifest.artifacts.some(({ path }) => path === entryPath)) throw new Error('Invalid ForgeAX dist manifest.')
  Object.assign(indexRecord, info('index.html', indexRecord.mediaType, adaptedHtml))
  manifest.artifacts.push(info(entryPath, 'text/javascript', entry))
  manifest.artifacts.sort((left, right) => left.path.localeCompare(right.path))
  write(entryPath, entry)
  write('index.html', adaptedHtml)
  write('forgeax-dist.json', strToU8(JSON.stringify(manifest, null, 2) + '\n'))
}

const args = process.argv.slice(2)
const outputFlag = args.indexOf('--output')
if (args[0] === '--build') {
  if (runForgeax('build', ['--json'])) {
    const dist = resolve('dist')
    adaptPlayer(
      path => readFileSync(resolve(dist, path)),
      path => existsSync(resolve(dist, path)),
      (path, data) => writeFileSync(resolve(dist, path), data),
      '/',
    )
  }
} else if (!args.includes('web-zip') || outputFlag === -1 || !args[outputFlag + 1]) {
  runForgeax('package', args)
} else {
  const output = resolve(args[outputFlag + 1])
  const nativeArchive = `${output}.forgeax-${process.pid}.zip`
  const stagedArchive = `${output}.partial-${process.pid}`
  const stagedChecksum = `${output}.sha256.partial-${process.pid}`
  mkdirSync(dirname(output), { recursive: true })
  args[outputFlag + 1] = nativeArchive
  try {
    if (runForgeax('package', args)) {
      const files = unzipSync(readFileSync(nativeArchive))
      adaptPlayer(path => files[path], path => Boolean(files[path]), (path, data) => { files[path] = data }, './')
      const adapted = zipSync(files, { level: 4 })
      writeFileSync(stagedArchive, adapted)
      writeFileSync(stagedChecksum, `${digest(adapted)}  ${basename(output)}\n`)
      renameSync(stagedArchive, output)
      renameSync(stagedChecksum, `${output}.sha256`)
      console.log(`Voxel Horror web package: ${output} (${adapted.length} bytes)`)
    }
  } finally {
    for (const path of [nativeArchive, `${nativeArchive}.sha256`, stagedArchive, stagedChecksum]) rmSync(path, { force: true })
  }
}

