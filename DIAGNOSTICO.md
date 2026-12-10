# Diagnóstico da base (Fase 0) — 10/12/2026

Leitura completa do repositório, instalação, testes, typecheck, lint, build e execução local. Nenhum arquivo do projeto foi alterado nesta fase.

## Resultado dos comandos

| Comando | Resultado |
| --- | --- |
| `bun install --frozen-lockfile` | OK, 521 pacotes, lockfile respeitado |
| `vitest run` | **25/25 passaram** (14 do motor, 10 de acesso/armazenamento, 1 de rota) |
| `tsc --noEmit` | OK, sem erros |
| `vite build` | OK em ~2 s (SSR via Nitro, preset `cloudflare-module`) |
| `eslint .` | 143 erros, todos de formatação Prettier em `engine.ts` e `engine.test.ts` (arquivos intocáveis); 7 avisos `react-refresh` |
| `vite dev` | Sobe e renderiza sem erros no console (precisa de `--host 127.0.0.1` neste ambiente) |

Bundle do cliente: `index` 388 KB (123 KB gzip), rota `calculadora` 35 KB (12 KB gzip, inclui o `rfData.json`), CSS 83 KB (15 KB gzip).

## O que a base já tem

- **Pilha:** TanStack Start + React 19 + Vite 8 + Tailwind 4 + shadcn/ui (47 componentes, quase todos sem uso), zod 4 e recharts 2 instalados e ainda sem uso.
- **Motor:** `engine.ts`, `engine.test.ts`, `rfData.json` (v1.1, 4 cenários, 13 setores, 8 tratamentos, 26 grupos) e `checklist.json` (54 ações em 9 áreas), copiados sem alteração.
- **Acesso:** código validado por SHA-256 contra `src/config/access.ts`; só os hashes ficam em `rf:access`; três códigos de demonstração; `npm run hash`.
- **Navegação:** menu lateral no computador e barra inferior no celular; 6 rotas.
- **Calculadora (parcial):** chips de regime, setor, faturamento, compras, campos de Simples/MEI/Real, ano, cenário (incluindo personalizado), 3 cartões, tabela ano a ano, aviso educativo. Tudo passa por `useEngine`.
- **Módulos:** grade com cadeado conforme o acesso; conteúdo "Em construção".
- **Início, Histórico, Parâmetros, Atualizações:** "Em construção".

## O que falta frente ao pedido

- **Fase 1:** armazenamento tipado com zod e chaves `rf:v1:` (hoje: `rf:access` e `rf:calculator`, sem versão e sem zod); `src/data/versoes.ts` e `mergeData`; regra de versão por `versaoMaxima`/lifetime; `useEngine` com versão + ajustes do usuário; telas Início e Atualizações; promessa e preços em `products.ts`.
- **Fase 2:** ICMS/ISS efetivos, IPI, avisos de inelegibilidade, Módulos A/B/C, 4º cartão (IBS/CBS líquido) e diferença em p.p., gráfico, "Como calculamos", Linha do tempo, tela Parâmetros.
- **Fase 3:** os cinco módulos pagos (hoje só a grade).
- **Fase 4:** histórico, backup JSON e PDF.
- **Fase 5:** testes de componente e ponta a ponta, `/privacidade`, CI, orçamento de bundle, revisão de acessibilidade.
- **Fase 6:** `docs/ATUALIZAR_PARAMETROS.md`.

## Desvios das restrições fixas

1. **Regra de versão diferente da pedida.** `access-provider.tsx` recusa códigos com `versaoMaxima` menor que `APP_VERSION`. O pedido é: lifetime usa a versão mais recente; os demais usam a maior `versaoMaxima` ativada. Corrigido na Fase 1.
2. **Chamada a terceiro:** a fonte Manrope vem de `fonts.googleapis.com` (o IP do visitante chega ao Google). Não envia dados do usuário, mas é uma chamada de rede externa. Proposta: servir a fonte junto com o app (Fase 5).
3. **Armazenamento sem validação de esquema:** as leituras têm try/catch, mas a validação é manual. Passa a usar zod na Fase 1.
4. **Sem backend indevido:** não há Supabase, banco, edge functions nem server functions. `src/server.ts` e `src/start.ts` são o bootstrap SSR do template (mantidos, conforme o AGENTS.md).
5. `reportLovableError` só age dentro do editor do Lovable (`window.__lovableEvents`); o código do app não envia nada em produção.

## Riscos e pontos de atenção

- **O repositório é público.** O LEIAME traz `RF-PRO-DEMO`, que libera tudo, inclusive o lifetime. Qualquer pessoa que leia o repositório entra no app publicado sem pagar. Os hashes também ficam públicos: SHA-256 sem sal de um código curto pode ser descoberto por força bruta. Códigos reais precisam ser longos e aleatórios.
- **Valores de referência de Split e Comparador vêm de outro cenário.** O exemplo da calculadora (R$ 17.530 hoje, R$ 25.639 em 2033) bate nos cenários Senado e TCU. Já os de Split (R$ 46.618 / R$ 15.821) e do Comparador (R$ 69.535 depois) só batem no cenário "Cálculo do TCU — CBS 11,3%" em 2027. No cenário padrão do `rfData` v1.1 (Senado, CBS 10,5%) o resultado é R$ 43.631,22 / R$ 14.807,69 / R$ 67.413,94, os mesmos valores dos testes do motor. **Não é erro do motor:** é a escolha do cenário (os valores do pedido são os da v1.0). Os testes vão cobrir os dois cenários.
- **Lint quebrado por arquivos intocáveis:** a solução é ignorar `engine.ts`/`engine.test.ts` no Prettier, sem tocar neles.
- **Acessibilidade:** há fontes de 7 a 10 px; o verde primário como texto sobre branco (botão `link`, "Código ativado.") fica abaixo do contraste AA. Revisão na Fase 5.
- **SSR:** o `localStorage` não existe no servidor; toda leitura tem que ficar em efeito do cliente (a base já faz isso).
- **Sincronização com o Lovable:** o trabalho fica em branches por fase; nada vai para `main` sem o seu merge.
