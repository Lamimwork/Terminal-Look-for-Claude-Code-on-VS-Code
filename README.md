# Terminal Look for Claude Code on VS Code

Mod do Claude Code que deixa o chat da extensão do VS Code com a aparência do Claude Code no terminal: fonte monoespaçada, fundo do terminal, `●` colorido por status em cada passo, ferramentas como `Bash(comando)` com o resultado em `⎿`, mensagens e prompt com `>`, spinner `✻` laranja e caixa de entrada só com linhas finas.

| Antes | Depois |
| --- | --- |
| ![Chat do VS Code sem o mod](docs/antes.png) | ![Chat do VS Code com o mod](docs/depois.png) |

## Instalação

Numa sessão do Claude Code, digite:

```
/plugin install terminal-look --marketplace Lamimwork/Terminal-Look-for-Claude-Code-on-VS-Code
```

Confirme com `y` para adicionar o marketplace e escolha o escopo (usuário). Na próxima sessão o mod se aplica sozinho; depois, recarregue o VS Code: `Ctrl+Shift+P` → **Developer: Reload Window**.

## Comandos

- `/terminal-look status`: onde está aplicado e qual fonte está em uso
- `/terminal-look fonte 15`: fixa o tamanho da fonte do chat em 15px (de 8 a 32)
- `/terminal-look fonte padrão`: volta a seguir o tamanho da fonte do editor do VS Code
- `/terminal-look off`: tira o visual e não reaplica mais
- `/terminal-look on`: volta a aplicar

Depois de `on`, `off` ou `fonte`, recarregue a janela do VS Code.

## Como funciona

A extensão do Claude Code não aceita CSS próprio, então o mod acrescenta `assets/terminal-look.css` ao fim do `webview/index.css` da extensão (`~/.vscode/extensions/anthropic.claude-code-*/`; também procura nas pastas do VS Code Insiders, Cursor e Windsurf), entre os marcadores `/* >>> terminal-look */` e `/* <<< terminal-look */`. Tirar o bloco (`/terminal-look off`) devolve o arquivo original byte a byte.

- Cada sessão do Claude Code que começa reaplica o bloco se ele faltar, já que uma atualização da extensão troca a pasta e apaga o patch. Quando aplica, avisa para recarregar a janela.
- Se uma atualização trocar o hash das classes (`_07S1Yg` etc.), o mod remapeia sozinho para o módulo novo; o que não achar aparece no `/terminal-look status`.
- Funciona nos dois visuais da extensão: o antigo (`webview/index.css`, feito sobre a 2.1.299) e o novo, ligado por `claudeCode.newLook` (`webview/newLook.css`, com `assets/terminal-look-new.css`, feito sobre a 2.1.346). Os dois ficam aplicados, então trocar de visual não pede nada. Funciona em Windows, macOS e Linux.

## Atualizar

```
claude plugin marketplace update mods-daniel-terminal
claude plugin update terminal-look@mods-daniel-terminal
```

## Personalizar

Cores e símbolos (`●`, `>`, `⎿`) são as variáveis `--tl-*` no topo de [`assets/terminal-look.css`](assets/terminal-look.css). Para mudar, faça um fork, edite e instale a partir do seu fork.

## Desenvolvimento

`claude plugin validate .` e `claude plugin test .`
