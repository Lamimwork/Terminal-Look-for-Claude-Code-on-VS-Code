import type { EngineInterface, Register } from 'claude-code'

import { compose, remap, strip, START } from './patch'

const NAME = 'terminal-look'
const EDITORS = ['.vscode', '.vscode-insiders', '.cursor', '.windsurf']
const EXTENSION = 'anthropic.claude-code-'
const MIN_SIZE = 8
const MAX_SIZE = 32
const RELOAD = 'Recarregue a janela para ver: Ctrl+Shift+P → "Developer: Reload Window".'

type Mode = 'on' | 'off'
// O visual antigo carrega webview/index.css; o novo (claudeCode.newLook), webview/newLook.css.
// Cada um recebe o seu CSS; os dois ficam aplicados, então trocar de visual não pede nada.
const LOOKS = [
  { file: 'index.css', asset: 'terminal-look.css', look: 'visual antigo' },
  { file: 'newLook.css', asset: 'terminal-look-new.css', look: 'visual novo' },
] as const

type Target = { file: string; label: string; asset: string }
type Outcome = Target & { result: 'aplicado' | 'em dia' | 'removido' | 'não estava' | 'ligado' | 'desligado'; missing: string[] }

async function targets($: EngineInterface): Promise<Target[]> {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  if (home === undefined) return []
  const found: Target[] = []
  for (const editor of EDITORS) {
    const dir = `${home}/${editor}/extensions`
    if (!(await $.fs.exists(dir))) continue
    for (const entry of await $.fs.list(dir)) {
      if (entry.kind !== 'dir' || !entry.name.startsWith(EXTENSION)) continue
      for (const one of LOOKS) {
        const file = `${dir}/${entry.name}/webview/${one.file}`
        const label = `${editor} ${entry.name.slice(EXTENSION.length)} (${one.look})`
        if (await $.fs.exists(file)) found.push({ file, label, asset: one.asset })
      }
    }
  }
  return found
}

async function run($: EngineInterface, mode: Mode): Promise<Outcome[]> {
  const size = await savedSize($)
  const assets = new Map<string, string>()
  const modFor = async (asset: string): Promise<string> => {
    let css = assets.get(asset)
    if (css === undefined) {
      css = await $.fs.read(`${$.plugin.root}/assets/${asset}`)
      assets.set(asset, css)
    }
    if (size === undefined) return css
    // O visual novo mede o chat por --vscode-chat-font-size; o antigo, por --tl-size.
    const chat = asset === 'terminal-look-new.css' ? `\nhtml { --vscode-chat-font-size: ${size}px !important; }` : ''
    return `${css.trim()}\nhtml { --tl-size: ${size}px; }${chat}\n`
  }
  const outcomes: Outcome[] = []
  for (const target of await targets($)) {
    const current = await $.fs.read(target.file)
    const base = strip(current)
    if (mode === 'off') {
      if (base !== current) await $.fs.write(target.file, base)
      outcomes.push({ ...target, result: base === current ? 'não estava' : 'removido', missing: [] })
      continue
    }
    const { text, missing } = remap(await modFor(target.asset), base)
    const patched = compose(base, text)
    if (patched !== current) await $.fs.write(target.file, patched)
    outcomes.push({ ...target, result: patched === current ? 'em dia' : 'aplicado', missing })
  }
  return outcomes
}

async function status($: EngineInterface): Promise<Outcome[]> {
  const outcomes: Outcome[] = []
  for (const target of await targets($)) {
    const isOn = (await $.fs.read(target.file)).includes(START)
    outcomes.push({ ...target, result: isOn ? 'ligado' : 'desligado', missing: [] })
  }
  return outcomes
}

function report(outcomes: Outcome[], mode: Mode, size: number | undefined): string {
  if (outcomes.length === 0) return 'Terminal Look: nenhuma extensão do Claude Code encontrada nas pastas do VS Code.'
  const font = size === undefined ? 'a do editor do VS Code' : `${size}px`
  const lines = [`Terminal Look (${mode === 'on' ? 'ligado' : 'desligado'}; fonte: ${font}):`]
  for (const one of outcomes) {
    lines.push(`  ${one.label}: ${one.result}`)
    if (one.missing.length > 0) {
      lines.push(`    ${one.missing.length} classe(s) sumiram nesta versão; parte do visual pode não pegar: ${one.missing.join(' ')}`)
    }
  }
  if (outcomes.some(one => one.result === 'aplicado' || one.result === 'removido')) lines.push(RELOAD)
  return lines.join('\n')
}

async function savedMode($: EngineInterface): Promise<Mode> {
  return (await $.store.get('mode')) === 'off' ? 'off' : 'on'
}

async function savedSize($: EngineInterface): Promise<number | undefined> {
  const size = await $.store.get('fontSize')
  return typeof size === 'number' ? size : undefined
}

// "/terminal-look fonte 15" fixa 15px; "fonte padrão" volta à fonte do editor.
async function setFont($: EngineInterface, value: string): Promise<string> {
  const isReset = ['padrão', 'padrao', 'editor'].includes(value)
  const size = Number(value.replace(/px$/, ''))
  if (!isReset && !(Number.isFinite(size) && size >= MIN_SIZE && size <= MAX_SIZE)) {
    return `Use /terminal-look fonte <${MIN_SIZE} a ${MAX_SIZE}> (ex.: fonte 15) ou fonte padrão.`
  }
  await $.store.set('fontSize', isReset ? null : size)
  const mode = await savedMode($)
  if (mode === 'off') return 'Tamanho guardado; vale quando ligar com /terminal-look on.'
  return report(await run($, 'on'), mode, await savedSize($))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: NAME,
      description: 'Visual de terminal no chat do Claude Code no VS Code',
      argumentHint: '[on|off|status|fonte <px>]',
    })
    try {
      if ((await savedMode($)) === 'on') {
        const outcomes = await run($, 'on')
        if (outcomes.some(one => one.result === 'aplicado')) $.ui.toast(`Terminal Look aplicado. ${RELOAD}`)
      }
    } catch (error) {
      $.ui.log(`não aplicou: ${String(error)}`, { to: 'debug' })
    }
    return next(e)
  })

  on('command.run', { command: NAME }, async ($, e) => {
    const [arg = '', value = ''] = e.args.trim().toLowerCase().split(/\s+/)
    if (arg === 'on' || arg === 'off') {
      await $.store.set('mode', arg)
      return { text: report(await run($, arg), arg, await savedSize($)) }
    }
    if (arg === 'fonte' || arg === 'font') return { text: await setFont($, value) }
    if (arg === '' || arg === 'status') return { text: report(await status($), await savedMode($), await savedSize($)) }
    return { text: 'Use /terminal-look on, off, status ou fonte <px>.' }
  })
}
