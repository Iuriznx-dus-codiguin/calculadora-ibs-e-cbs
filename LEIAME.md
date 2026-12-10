# Calculadora Reforma Fácil — IBS e CBS

Versão online do kit de planilhas da reforma tributária. Roda inteira no navegador: sem backend, sem banco de dados, sem login e sem envio de dados. O que o usuário salva fica no `localStorage`, em chaves `rf:v1:…`.

## Acesso de demonstração

| Código          | Produtos incluídos                                        |
| --------------- | --------------------------------------------------------- |
| `RF-CORE-DEMO`  | Calculadora (`core`)                                      |
| `RF-SPLIT-DEMO` | `core` e `split`                                          |
| `RF-PRO-DEMO`   | `core`, `lifetime`, `split`, `planejamento` e `combo_pro` |

Maiúsculas e espaços não fazem diferença. **Por padrão eles só funcionam em desenvolvimento** (`npm run dev` e pré-visualização do editor), porque este repositório é público e o `RF-PRO-DEMO` libera tudo. Para aceitá-los também no site publicado, mude `CODIGOS_DEMO` para `"sempre"` em `src/config/access.ts` — e volte para `"desenvolvimento"` antes de começar a vender.

O bloqueio por código é uma conveniência de interface, não uma proteção forte: o app e os dados estão no navegador.

## Preencher produtos, preços e links

Edite `src/config/products.ts`. Para cada produto:

- `preco`: valor em reais (`47`, `26`…). `null` esconde o preço.
- `checkout`: link `https://` da página de pagamento. Vazio desativa o botão "Comprar".
- `promessa`: frase curta exibida no cartão e na tela bloqueada.

Preencha também `kitUrl` (landing page, usada em "Conheça o kit"). Os módulos e o produto que libera cada um ficam na lista `modulos` do mesmo arquivo.

## Criar um código de acesso novo

1. Escolha um código **longo e aleatório** (16+ caracteres, ex.: `RF-CORE-7Q4M-X2KD-9TPA`). O hash fica público; código curto pode ser adivinhado.
2. Rode:

   ```sh
   npm run hash RF-CORE-7Q4M-X2KD-9TPA
   ```

3. Cole a linha impressa em `accessCodes`, em `src/config/access.ts`, e ajuste `produtos` e `versaoMaxima`.
4. Nunca grave o código em texto no repositório: só o hash.

`versaoMaxima` é a última versão de parâmetros que o código inclui. Quem tem `lifetime` usa sempre a versão mais recente; os demais usam a maior `versaoMaxima` entre os códigos ativados.

## Publicar uma versão nova dos parâmetros

O `src/lib/reforma/rfData.json` não é editado. Cada versão entra no fim da lista de `src/data/versoes.ts` com `versao`, `data`, `changelog` e um `payload` só com o que mudou (objetos são mesclados; listas, como `scenarios`, entram inteiras). Depois rode `npm test`: os testes conferem se a versão gera dados completos. O passo a passo completo está em `docs/ATUALIZAR_PARAMETROS.md`.

## Dados no navegador

| Chave               | Conteúdo                                               |
| ------------------- | ------------------------------------------------------ |
| `rf:v1:acesso`      | Hashes dos códigos ativados (nunca o código)           |
| `rf:v1:calculadora` | Últimos dados digitados na Calculadora                 |
| `rf:v1:ajustes`     | Cenário escolhido, personalizado e parâmetros editados |

Toda leitura passa por `try/catch` e validação com zod; dado vazio, corrompido ou bloqueado volta ao padrão sem derrubar a tela. As chaves antigas `rf:access` e `rf:calculator` são migradas automaticamente.

## Motor de cálculo

`engine.ts`, `engine.test.ts`, `rfData.json` e `checklist.json` em `src/lib/reforma/` são a fonte da verdade e ficam idênticos aos originais. A interface só calcula através de `useEngine` (`src/hooks/use-engine.ts`), que monta o motor com o `rfData`, a versão de parâmetros do código e os ajustes do usuário.

## Comandos

```sh
npm run dev      # servidor local
npm test         # testes (motor, armazenamento, versões, códigos)
npm run build    # build de produção
npm run lint     # ESLint + Prettier
```
