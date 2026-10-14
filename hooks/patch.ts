// Costura o CSS do mod no index.css do webview da extensão, entre marcadores,
// de modo que tirar o bloco devolve o arquivo original byte a byte.

export const START = '/* >>> terminal-look */'
export const END = '/* <<< terminal-look */'

// Classe de CSS Module: nome_HASH, o hash com 6 caracteres (ex.: .root_-a7MRw).
const CLASS = /\.([A-Za-z][A-Za-z0-9_]*?)_([A-Za-z0-9_-]{6})(?![A-Za-z0-9_-])/g

export function strip(css: string): string {
  const start = css.indexOf(START)
  if (start === -1) return css
  const end = css.indexOf(END, start)
  const from = start > 0 && css[start - 1] === '\n' ? start - 1 : start
  if (end === -1) return css.slice(0, from)
  const to = css[end + END.length] === '\n' ? end + END.length + 1 : end + END.length
  return css.slice(0, from) + css.slice(to)
}

export function compose(base: string, mod: string): string {
  return `${base}\n${START}\n${mod.trim()}\n${END}\n`
}

function modules(css: string): Map<string, Set<string>> {
  const byHash = new Map<string, Set<string>>()
  for (const [, name, hash] of css.matchAll(CLASS)) {
    if (name === undefined || hash === undefined) continue
    const names = byHash.get(hash) ?? new Set<string>()
    names.add(name)
    byHash.set(hash, names)
  }
  return byHash
}

// Uma atualização da extensão pode trocar o hash de um módulo inteiro. Para cada
// hash do mod que sumiu, procura o único módulo novo que tem todas as classes que
// o mod usava dele e troca o hash; o que não achar volta em `missing`.
export function remap(mod: string, css: string): { text: string; missing: string[] } {
  const have = modules(css)
  const rename = new Map<string, string>()
  for (const [hash, names] of modules(mod)) {
    const covers = (own: Set<string>) => [...names].every(name => own.has(name))
    const own = have.get(hash)
    if (own !== undefined && covers(own)) continue
    const fits = [...have].filter(([, other]) => covers(other)).map(([other]) => other)
    const [only] = fits
    if (fits.length === 1 && only !== undefined) rename.set(hash, only)
  }
  const text = mod.replace(CLASS, (all: string, name: string, hash: string) => {
    const to = rename.get(hash)
    return to === undefined ? all : `.${name}_${to}`
  })
  const known = new Set(css.match(CLASS) ?? [])
  const missing = [...new Set(text.match(CLASS) ?? [])].filter(one => !known.has(one))
  return { text, missing }
}
