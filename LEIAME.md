# Calculadora Reforma Fácil — IBS e CBS

Base em português do Brasil, executada no navegador, sem backend de aplicação, banco de dados, conta ou login. O projeto mantém React, TypeScript, Vite, Tailwind v4, shadcn/ui e a estrutura TanStack Start do ambiente Lovable. Não foi convertido em outro framework.

## Acesso de demonstração

Digite um destes códigos na primeira tela:

| Código          | Produtos incluídos                                        |
| --------------- | --------------------------------------------------------- |
| `RF-CORE-DEMO`  | Calculadora e parâmetros (`core`)                         |
| `RF-SPLIT-DEMO` | `core` e `split`                                          |
| `RF-PRO-DEMO`   | `core`, `lifetime`, `split`, `planejamento` e `combo_pro` |

Maiúsculas e espaços não fazem diferença. Os códigos são comparados por SHA-256 com `src/config/access.ts`. O acesso ativado fica em `rf:access`, com os hashes, não o código em texto. Novos códigos podem ser ativados em Módulos. `combo_pro` libera classificação, checklist e comparador; split e planejamento exigem seus próprios produtos. `lifetime` inclui a calculadora e não expira por versão.

**Este bloqueio é uma conveniência de interface, não uma proteção forte.** Os hashes, o motor e os dados estão disponíveis no navegador; uma pessoa com conhecimento técnico pode contornar o bloqueio ou alterar o armazenamento local. Não use esta base para proteger informação confidencial.

## Configuração

- Preencha os nomes, preços e links de checkout em `src/config/products.ts`.
- Preencha `kitUrl` nesse arquivo com o endereço da landing page. Enquanto estiver vazio, “Conheça o kit” não navega para um endereço inventado.
- Gere um hash com `npm run hash CODIGO` e adicione `{ hash, produtos, versaoMaxima }` a `src/config/access.ts`. A versão numérica atual está em `APP_VERSION`.
- `rf:calculator` guarda os dados e seletores da última simulação, não um histórico. Leituras e escritas estão protegidas com try/catch. Limpar os dados do navegador remove acesso e simulação.

## Motor original

Os quatro arquivos em `src/lib/reforma/` (`engine.ts`, `engine.test.ts`, `rfData.json`, `checklist.json`) foram copiados sem alterações. Vitest já estava instalado. Os 14 testes de referência passaram antes da implementação das telas.

`useEngine` é a única entrada do cálculo da interface. A interface apenas formata resultados, agrupa tributos retornados pelo motor e calcula a variação entre totais. O exemplo inicial retorna R$ 17.530,00 hoje e R$ 25.638,89 em 2033 (R$ 25.639 arredondados).

A configuração `noUncheckedIndexedAccess` foi desativada para compilar os arquivos originais sem modificá-los; as demais verificações estritas são mantidas e os valores salvos são validados antes do uso.

## Etapa atual

- Calculadora completa: regimes, setor, valores mensais, ano, cenário, resultados e evolução anual.
- Simples: RBT12, anexo e opção; MEI: atividade; Lucro Real: margem; cenário personalizado: referências de CBS e IBS.
- Início, Histórico, Parâmetros e Atualizações: “Em construção”.
- Módulos: cinco módulos, “Em construção” para incluídos e cadeado para os demais.
- Menu lateral no computador e barra inferior no celular.
- Aviso educativo em toda tela de resultado, com referência em 09/12/2026.

## Testes e execução

```sh
npm run dev
npm run test -- --maxWorkers=2
npm run hash RF-NOVO-CODIGO
```
