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
5. Abra um PR, confira o CI e faça o merge na `main`; o Lovable publica a partir dela. Só então coloque o código no e-mail de entrega (próxima seção), para nenhum comprador receber um código que o site ainda não aceita.

`versaoMaxima` é a última versão de parâmetros que o código inclui. Quem tem `lifetime` usa sempre a versão mais recente; os demais usam a maior `versaoMaxima` entre os códigos ativados.

## E-mail de entrega do checkout

O app não recebe dados da plataforma de pagamento: o código chega ao comprador pelo e-mail de entrega que a própria plataforma envia após a compra aprovada. Configure um e-mail por produto, cada um com o seu código:

| Produto no checkout       | `produtos` do código   | O e-mail entrega        |
| ------------------------- | ---------------------- | ----------------------- |
| Calculadora Reforma Fácil | `["core"]`             | o código da calculadora |
| Acesso Vitalício          | `["core", "lifetime"]` | o código vitalício      |
| Split payment             | `["split"]`            | o código do módulo      |
| Planejamento tributário   | `["planejamento"]`     | o código do módulo      |
| Combo PRO                 | `["combo_pro"]`        | o código do combo       |

Sugestão de texto (troque o que está entre colchetes):

> Obrigado pela compra! Seu código de acesso é **[CÓDIGO]**.
> Abra [endereço do site], digite o código e pronto: não há cadastro nem senha. Seus dados ficam só no seu navegador; para usar em outro aparelho, digite o mesmo código lá e, se quiser levar as simulações, use **Histórico → Baixar backup**.
> Se comprou um módulo à parte, digite o código dele em **Módulos → Ativar outro código**, no mesmo navegador.

Cuidados:

- O código vai **só** na configuração da plataforma de checkout, nunca no repositório, em issues ou em mensagens de commit.
- Um mesmo código serve para todos os compradores daquele produto (não há como validar códigos individuais sem servidor). Se um código vazar, crie outro, troque o e-mail de entrega e, se quiser bloquear o antigo, remova o hash dele de `accessCodes` (quem já o ativou perde o acesso ao recarregar; avise esses clientes antes).
- Módulos avulsos (`split`, `planejamento`, `combo_pro`) liberam só o próprio módulo, não a Calculadora. Se a plataforma vender o módulo para quem ainda não comprou a calculadora e a oferta incluir as duas coisas, ponha `"core"` também nos `produtos` desse código.

## Publicar uma versão nova dos parâmetros

O `src/lib/reforma/rfData.json` não é editado. Cada versão entra no fim da lista de `src/data/versoes.ts` com `versao`, `data`, `changelog` e um `payload` só com o que mudou (objetos são mesclados; listas, como `scenarios`, entram inteiras). Depois rode `npm test`: os testes conferem se a versão gera dados completos. O passo a passo completo está em `docs/ATUALIZAR_PARAMETROS.md`.

## Dados no navegador

| Chave                | Conteúdo                                               |
| -------------------- | ------------------------------------------------------ |
| `rf:v1:acesso`       | Hashes dos códigos ativados (nunca o código)           |
| `rf:v1:calculadora`  | Últimos dados digitados na Calculadora                 |
| `rf:v1:ajustes`      | Cenário escolhido, personalizado e parâmetros editados |
| `rf:v1:historico`    | Simulações salvas (até 50), com a versão de parâmetros |
| `rf:v1:split`        | Últimos dados do módulo Split payment                  |
| `rf:v1:planejamento` | Últimos dados do módulo Planejamento                   |
| `rf:v1:comparador`   | Itens do Comparador                                    |
| `rf:v1:checklist`    | Itens marcados no Checklist                            |

Toda leitura passa por `try/catch` e validação com zod; dado vazio, corrompido ou bloqueado volta ao padrão sem derrubar a tela. As chaves antigas `rf:access` e `rf:calculator` são migradas automaticamente. A página `/privacidade` (aberta sem código) explica isso ao cliente e apaga todas as chaves `rf:` do navegador. O backup do Histórico leva tudo, menos `rf:v1:acesso`.

## Motor de cálculo

`engine.ts`, `engine.test.ts`, `rfData.json` e `checklist.json` em `src/lib/reforma/` são a fonte da verdade e ficam idênticos aos originais. A interface só calcula através de `useEngine` (`src/hooks/use-engine.ts`), que monta o motor com o `rfData`, a versão de parâmetros do código e os ajustes do usuário.

## Comandos

```sh
npm run dev        # servidor local (os códigos de demonstração funcionam aqui)
npm test           # testes unitários e de componentes (Vitest)
npm run typecheck  # verificação de tipos
npm run lint       # ESLint + Prettier
npm run build      # build de produção
npm run orcamento  # depois do build: JavaScript inicial <= 180 KB gzip e PDF fora dele
npm run e2e        # ponta a ponta com Playwright: código, calculadora, histórico, PDF e axe
```

Na primeira vez em uma máquina nova, o `npm run e2e` precisa do navegador: `npx playwright install chromium`.

O CI (`.github/workflows/ci.yml`) roda tudo isso em cada PR e em cada push na `main`. Ele só verifica: quem publica o site continua sendo o Lovable.
