import { describe, expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const HOME = 'C:/Users/fulano'
const EXTENSOES = `${HOME}/.vscode/extensions`
const PASTA = 'anthropic.claude-code-9.9.9-win32-x64'
const ALVO = `${EXTENSOES}/${PASTA}/webview/index.css`
// A versão nova trocou o hash do módulo 07S1Yg por NOVOH1.
const ORIGINAL = '.timelineMessage_NOVOH1{padding-left:30px}.dotSuccess_NOVOH1{}.outra_ABCDEF{}'
const MOD = '.timelineMessage_07S1Yg::before{content:"●"}\n.dotSuccess_07S1Yg::before{color:green}\n.sumiu_ZZZZZZ{}'

const INICIO = { cwd: 'C:/x', surface: null, isInteractive: false } as const

function comando(args: string) {
  return {
    command: 'terminal-look',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  } as const
}

// O engine entrega os caminhos já normalizados (com \ no Windows).
const norm = (path: string) => path.replaceAll('\\', '/')

function mundo(on: On, modo?: string) {
  const arquivos = new Map<string, string>([[ALVO, ORIGINAL]])
  let escritas = 0
  let aviso: string | undefined
  mock.env(on, { USERPROFILE: HOME })
  mock.store(on, modo === undefined ? {} : { mode: modo })
  on('fs.exists', ($, e) => ({ value: norm(e.path) === EXTENSOES || arquivos.has(norm(e.path)) }))
  on('fs.list', ($, e) => ({
    value: norm(e.path) === EXTENSOES
      ? [
          { name: PASTA, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false },
          { name: 'ms-python.python-1.0.0', kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false },
        ]
      : [],
  }))
  on('fs.read', ($, e) => ({ value: norm(e.path).endsWith('/assets/terminal-look.css') ? MOD : (arquivos.get(norm(e.path)) ?? '') }))
  on('fs.write', ($, e) => {
    escritas += 1
    arquivos.set(norm(e.path), e.text)
    return { value: undefined }
  })
  on('ui.toast', ($, e) => {
    aviso = e.text
    return { value: undefined }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('command.register', ($, e) => ({ value: { command: e.name } }))
  return { css: () => arquivos.get(ALVO) ?? '', escritas: () => escritas, aviso: () => aviso }
}

describe('terminal-look', () => {
  test('no início da sessão aplica o CSS e remapeia o hash que mudou', async ($, on) => {
    const m = mundo(on)
    await $.session.start(INICIO)

    expect(m.css().startsWith(ORIGINAL)).toBe(true)
    expect(m.css()).toContain('/* >>> terminal-look */')
    expect(m.css()).toContain('.timelineMessage_NOVOH1::before')
    expect(m.css()).toContain('.dotSuccess_NOVOH1::before')
    expect(m.css()).not.toContain('_07S1Yg')
    expect(m.aviso()).toContain('Reload Window')
  })

  test('não reescreve o arquivo quando já está em dia', async ($, on) => {
    const m = mundo(on)
    await $.session.start(INICIO)
    await $.session.start(INICIO)

    expect(m.escritas()).toBe(1)
  })

  test('/terminal-look off devolve o arquivo original e não reaplica no início', async ($, on) => {
    const m = mundo(on)
    await $.session.start(INICIO)
    const saida = await $.command.run(comando('off'))

    expect(m.css()).toBe(ORIGINAL)
    expect(saida.text).toContain('removido')

    await $.session.start(INICIO)
    expect(m.css()).toBe(ORIGINAL)
  })

  test('status lista a extensão e avisa das classes que sumiram', async ($, on) => {
    mundo(on)
    await $.session.start(INICIO)
    const status = await $.command.run(comando('status'))
    expect(status.text).toContain('.vscode 9.9.9-win32-x64 (visual antigo): ligado')

    const ligar = await $.command.run(comando('on'))
    expect(ligar.text).toContain('em dia')
    expect(ligar.text).toContain('.sumiu_ZZZZZZ')
  })

  test('fonte 15 fixa o tamanho no CSS aplicado; fonte padrão tira', async ($, on) => {
    const m = mundo(on)
    await $.session.start(INICIO)
    const saida = await $.command.run(comando('fonte 15'))

    expect(saida.text).toContain('fonte: 15px')
    expect(m.css()).toContain('html { --tl-size: 15px; }')

    await $.command.run(comando('fonte padrão'))
    expect(m.css()).not.toContain('--tl-size: 15px')
    expect(m.css().startsWith(ORIGINAL)).toBe(true)
  })

  test('fonte fora da faixa não mexe em nada', async ($, on) => {
    const m = mundo(on)
    await $.session.start(INICIO)
    const saida = await $.command.run(comando('fonte 99'))

    expect(saida.text).toContain('Use /terminal-look fonte')
    expect(m.escritas()).toBe(1)
  })

  test('o visual novo (newLook.css) recebe o próprio CSS, com o hash remapeado', async ($, on) => {
    const NOVO = `${EXTENSOES}/${PASTA}/webview/newLook.css`
    const BASE = '.timelineMessage_NOVOH2{padding-left:20px}'
    const arquivos = new Map<string, string>([[NOVO, BASE]])
    mock.env(on, { USERPROFILE: HOME })
    mock.store(on, {})
    on('fs.exists', ($, e) => ({ value: norm(e.path) === EXTENSOES || arquivos.has(norm(e.path)) }))
    on('fs.list', ($, e) => ({
      value: norm(e.path) === EXTENSOES ? [{ name: PASTA, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false }] : [],
    }))
    on('fs.read', ($, e) => ({
      value: norm(e.path).endsWith('/assets/terminal-look-new.css')
        ? 'body[data-look=new] .timelineMessage_C0wPdg::after{display:none}'
        : (arquivos.get(norm(e.path)) ?? ''),
    }))
    on('fs.write', ($, e) => {
      arquivos.set(norm(e.path), e.text)
      return { value: undefined }
    })
    on('ui.toast', () => ({ value: undefined }))
    on('session.start', ($, e) => ({ cwd: e.cwd }))
    on('command.register', ($, e) => ({ value: { command: e.name } }))

    await $.session.start(INICIO)
    const css = arquivos.get(NOVO) ?? ''
    expect(css.startsWith(BASE)).toBe(true)
    expect(css).toContain('.timelineMessage_NOVOH2::after')

    const status = await $.command.run(comando('status'))
    expect(status.text).toContain('(visual novo): ligado')
  })

  test('modo off guardado: o início da sessão não mexe no arquivo', async ($, on) => {
    const m = mundo(on, 'off')
    await $.session.start(INICIO)

    expect(m.escritas()).toBe(0)
  })
})
