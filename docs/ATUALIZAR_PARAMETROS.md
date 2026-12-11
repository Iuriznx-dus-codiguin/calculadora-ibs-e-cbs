# Atualizar os parâmetros: publicar a v1.2 (CBS de 2027)

Passo a passo para publicar a **v1.2** quando a alíquota de referência da CBS de 2027 for decidida. Há dois desfechos possíveis, e este guia tem um modelo para cada um:

- **A. O Plenário do Senado aprovou uma resolução** com a CBS de referência de 2027.
- **B. O Plenário não votou até 15/12/2026.** Nesse caso vale o cálculo do TCU (CBS de 11,3%), como diz a nota do próprio cenário no `rfData.json`.

> Este guia não traz o valor decidido. Preencha cada `[COLCHETE]` com o que estiver na publicação oficial e não publique com nada em aberto. Enquanto houver colchetes, o modelo reprova no typecheck ou nos testes, de propósito.

Leva cerca de 1 hora, contando a revisão e o CI.

---

## 0. Antes de começar: junte as informações

| Informação                         | Onde achar                                     | Valor                 |
| ---------------------------------- | ---------------------------------------------- | --------------------- |
| Desfecho (A ou B)                  | Site do Senado e Diário Oficial da União (DOU) | `[A ou B]`            |
| CBS de referência de 2027          | Texto da resolução (só no desfecho A)          | `[X,X]%`              |
| Número e data da resolução         | DOU (só no desfecho A)                         | `[Nº NN/2026, DD/MM]` |
| A resolução muda 2029 em diante?   | Texto da resolução                             | `[sim/não]`           |
| A resolução muda a referência IBS? | Texto da resolução                             | `[sim/não]`           |
| Data de publicação da v1.2         | Dia em que você vai publicar                   | `[DD/MM/AAAA]`        |
| Link oficial da fonte              | DOU ou site do Senado                          | `[https://…]`         |

Se algum item estiver incerto (por exemplo, a resolução foi aprovada, mas ainda não saiu no DOU), espere. Publicar um valor errado custa mais do que publicar um dia depois.

## 1. Regras que não mudam

- **`rfData.json`, `engine.ts`, `engine.test.ts` e `checklist.json` não são editados.** A v1.2 entra só em `src/data/versoes.ts`. `VERSAO_BASE` continua `"1.1"`.
- **Os cenários ficam nas mesmas posições.** O app guarda a escolha do usuário pelo índice (`rf:v1:ajustes`). Por isso:
  - O índice 0 é o padrão e passa a ser **o valor em vigor**.
  - Um índice deve continuar com os mesmos números sempre que possível. Quem escolheu "TCU" de propósito continua com 11,3%.
  - Não remova, não reordene e não acrescente cenários. O "Personalizado" continua por último, com o nome começando por `Personalizado`.
  - O teste `mantém os cenários nas mesmas posições` reprova a versão se essa regra for quebrada.
- **A lista `scenarios` entra inteira no payload.** O `mergeData` mescla objetos, mas substitui listas. Os 4 cenários precisam estar lá, inclusive os que não mudam.
- **Uma versão publicada nunca é editada.** Simulações salvas no histórico guardam a versão e são recalculadas com ela. Se achar um erro depois de publicar, publique a v1.3 com a correção.

### Valores atuais (v1.1, no `rfData.json`)

Taxas em decimal: `0.105` = 10,5%.

| Índice | Cenário                                        | `cbs2728` | `cbs2933` | `ibsRef` |
| ------ | ---------------------------------------------- | --------- | --------- | -------- |
| 0      | Proposta do Senado: CBS 10,5% em 2027 (padrão) | 0.105     | 0.088     | 0.177    |
| 1      | Cálculo do TCU: CBS 11,3% em 2027              | 0.113     | 0.088     | 0.177    |
| 2      | Conservador: estimativa CGIBS 27,91%           | 0.113     | 0.0921    | 0.187    |
| 3      | Personalizado                                  | 0.105     | 0.088     | 0.177    |

O que cada campo é:

- `cbs2728`: CBS de referência de 2027 e 2028, **como publicada**. O motor já desconta sozinho o 0,1 ponto do IBS-teste nesses dois anos. Não desconte de novo.
- `cbs2933`: CBS de 2029 a 2033.
- `ibsRef`: referência do IBS, aplicada na proporção da transição a partir de 2029.

Só mude `cbs2933` e `ibsRef` se a resolução fixar esses valores.

## 2. Crie a branch

Nunca edite a `main` direto: o Lovable publica a partir dela.

```bash
git checkout main
```

```bash
git pull
```

```bash
git checkout -b parametros-v1.2
```

## 3. Acrescente a v1.2 em `src/data/versoes.ts`

Cole **um** dos modelos abaixo no fim da lista `versoes`, depois da v1.1. Não mexa nas entradas v1.0 e v1.1: o changelog delas é histórico.

### Modelo A: o Plenário aprovou a resolução

```ts
  {
    versao: "1.2",
    data: "[DD/MM/AAAA]",
    changelog: [
      "CBS de referência de 2027 em [X,X]%, fixada pela Resolução do Senado nº [NN]/2026, aprovada no Plenário em [DD/MM/AAAA]. É o novo cenário padrão.",
      "O cálculo do TCU (CBS de 11,3% em 2027) continua disponível só para comparação.",
      "Em 2027 e 2028 a CBS cobrada continua 0,1 ponto menor, por causa do IBS-teste de 0,1%.",
      // Se a resolução mudou 2029 em diante ou o IBS, diga aqui o que mudou.
    ],
    payload: {
      version: "v1.2 — [DD/MM/AAAA]",
      scenarios: [
        {
          name: "Resolução do Senado nº [NN]/2026 — CBS [X,X]% em 2027",
          cbs2728: [0.XXX],
          cbs2933: 0.088, // troque só se a resolução fixar outro valor
          ibsRef: 0.177, // troque só se a resolução fixar outro valor
          note: "Resolução do Senado nº [NN]/2026, publicada no DOU em [DD/MM/AAAA]. Em 2027–2028 a CBS cobrada é 0,1 ponto menor (IBS-teste de 0,1%). Referência total de 2033 = teto legal 26,5%.",
        },
        {
          name: "Cálculo do TCU — CBS 11,3% em 2027 (substituído pela resolução do Senado)",
          cbs2728: 0.113,
          cbs2933: 0.088,
          ibsRef: 0.177,
          note: "Cálculo do TCU de 28/10/2026. Deixou de valer com a Resolução do Senado nº [NN]/2026; fica só para comparação.",
        },
        {
          name: "Conservador — estimativa CGIBS 27,91% (CBS 9,21% + IBS 18,7%)",
          cbs2728: 0.113,
          cbs2933: 0.0921,
          ibsRef: 0.187,
          note: "Resolução CGIBS nº 14/2026 (estimativa acima do teto de 26,5%). Cenário de estresse.",
        },
        {
          name: "Personalizado (edite as células amarelas)",
          cbs2728: [0.XXX], // mesmo valor do cenário padrão
          cbs2933: 0.088,
          ibsRef: 0.177,
          note: "Preencha suas próprias alíquotas de referência.",
        },
      ],
    },
  },
```

Se a resolução fixar um valor igual a um dos atuais (por exemplo, 10,5%), use o modelo mesmo assim: o nome, a nota e a data mudam, e quem tem a v1.1 vê o "falta o Plenário" sumir.

### Modelo B: o Plenário não votou até 15/12/2026

O índice 0 passa a ser o valor do TCU, que entra em vigor. O índice 1 continua TCU, com o mesmo valor, para não mudar os números de quem já o tinha escolhido. A proposta de 10,5% sai da lista; quem quiser compará-la pode usar o Personalizado.

```ts
  {
    versao: "1.2",
    data: "[DD/MM/AAAA]",
    changelog: [
      "O Plenário do Senado não votou a alíquota de referência até 15/12/2026, e vale o cálculo do TCU: CBS de 11,3% em 2027. É o novo cenário padrão.",
      "A proposta de 10,5% aprovada na CAE saiu da lista de cenários. Para compará-la, use o cenário Personalizado.",
      "Em 2027 e 2028 a CBS cobrada é 0,1 ponto menor, por causa do IBS-teste de 0,1%.",
    ],
    payload: {
      version: "v1.2 — [DD/MM/AAAA]",
      scenarios: [
        {
          name: "Em vigor — CBS 11,3% em 2027 (cálculo do TCU; o Senado não votou até 15/12/2026)",
          cbs2728: 0.113,
          cbs2933: 0.088,
          ibsRef: 0.177,
          note: "Sem resolução do Senado no prazo, vale o cálculo do TCU de 28/10/2026. Em 2027–2028 a CBS cobrada é 0,1 ponto menor (IBS-teste de 0,1%). Referência total de 2033 = teto legal 26,5%.",
        },
        {
          name: "Cálculo do TCU — CBS 11,3% em 2027 (igual ao padrão desde a v1.2)",
          cbs2728: 0.113,
          cbs2933: 0.088,
          ibsRef: 0.177,
          note: "Cálculo do TCU de 28/10/2026. Desde a v1.2 é o valor em vigor, o mesmo do cenário padrão.",
        },
        {
          name: "Conservador — estimativa CGIBS 27,91% (CBS 9,21% + IBS 18,7%)",
          cbs2728: 0.113,
          cbs2933: 0.0921,
          ibsRef: 0.187,
          note: "Resolução CGIBS nº 14/2026 (estimativa acima do teto de 26,5%). Cenário de estresse.",
        },
        {
          name: "Personalizado (edite as células amarelas)",
          cbs2728: 0.113,
          cbs2933: 0.088,
          ibsRef: 0.177,
          note: "Preencha suas próprias alíquotas de referência.",
        },
      ],
    },
  },
```

Antes de publicar o modelo B, confirme na fonte oficial que nenhuma resolução saiu no prazo. A data de 15/12/2026 vem da nota do cenário na v1.1.

### Se outros parâmetros mudarem

Se a mesma decisão mudar outra coisa (por exemplo, um campo de `params`), acrescente ao `payload` só a chave alterada. Objetos são mesclados, então não é preciso repetir o resto de `params`. Uma lista que mudar, como `sectors`, entra inteira.

## 4. Rodapés e textos

Os rodapés leem a data da última versão do `versoes.ts` e se atualizam sozinhos:

- rodapé do app: "Parâmetros v1.2 — DD/MM/AAAA";
- rodapé da tela de acesso: "Legislação de referência · DD/MM/AAAA";
- aviso educativo no fim de cada resultado e em todas as páginas do PDF: "…decisões até DD/MM/AAAA…".

Confira que não sobrou texto preso à v1.1 fora do changelog histórico:

```bash
grep -rn "Plenário\|15/12/2026\|CAE" src --include=*.ts --include=*.tsx
```

Só as entradas v1.0 e v1.1 de `versoes.ts` e a nova v1.2 devem aparecer.

**Fora do repositório**, atualize também tudo o que cita "falta o Plenário" ou "CBS de 10,5% proposta":

- página de vendas (`kitUrl`);
- descrição dos produtos no checkout;
- e-mails automáticos.

## 5. Teste

1. Acrescente um teste da v1.2 em `src/lib/reforma/versao.test.ts`, dentro de `describe("versões publicadas …")`:

   ```ts
   it("v1.2: cenário padrão com a CBS de 2027 em vigor", () => {
     const dados = dadosDaVersao("1.2");
     expect(dados.scenarios[0].cbs2728).toBe([0.XXX]); // o valor em vigor
     expect(dados.scenarios[1].cbs2728).toBe(0.113); // TCU continua TCU
     expect(versaoMaisRecente().versao).toBe("1.2");
   });
   ```

2. Rode a bateria completa:

   ```bash
   npm run typecheck && npm run lint && npm test
   ```

   ```bash
   npm run build && npm run orcamento
   ```

   ```bash
   npm run e2e
   ```

   Três testes passam a valer automaticamente para a v1.2:
   - `v1.2 gera dados completos e calculáveis`;
   - `v1.2 mantém os cenários nas mesmas posições`;
   - `os valores de referência da planilha`, que ficam fixos na v1.1 e **não devem mudar**. Se mudarem, algo além dos cenários foi alterado.

3. Confira na tela, com `npm run dev`:
   - [ ] Com `RF-PRO-DEMO` (tem o Vitalício), o rodapé mostra "Parâmetros v1.2 — DD/MM/AAAA".
   - [ ] Em **Parâmetros**, o cenário marcado é o novo padrão, com o nome e a nota certos.
   - [ ] Na **Calculadora**, o resultado de 2027 mudou na direção esperada em relação à v1.1. Se o valor não mudou, só o texto muda.
   - [ ] Em uma janela anônima, com `RF-CORE-DEMO` (código da v1.1), o rodapé continua em v1.1. A Início mostra "Nova versão dos parâmetros: v1.2", e a tela Atualizações lista a v1.2 como "Não incluída no seu código".
   - [ ] No **Histórico**, uma simulação salva antes continua com "Parâmetros v1.1" e os mesmos números. Ao abri-la na ferramenta com o Vitalício, o aviso diz que será recalculada com a v1.2.

   Deixe os códigos de demonstração com `versaoMaxima: "1.1"`: assim o `RF-CORE-DEMO` continua mostrando o aviso de versão nova.

## 6. Código novo da Calculadora para quem comprar a partir de agora

Quem comprou a Calculadora antes fica na v1.1: foi o que comprou, e o app oferece o Acesso Vitalício para atualizar. Quem comprar depois da publicação deve receber a v1.2, e isso exige um código novo.

1. Escolha um código longo e aleatório, diferente de todos os anteriores. Ex.: `RF-CORE-[16+ CARACTERES]`.
2. Gere o hash:

   ```bash
   npm run hash [CÓDIGO-NOVO]
   ```

3. Cole a linha em `accessCodes` (`src/config/access.ts`) com `produtos: ["core"]` e `versaoMaxima: "1.2"`.
4. **Não remova o hash do código antigo:** quem já comprou continua entrando com ele.
5. O código novo só vai para a configuração do checkout, nunca para o repositório, issues ou commits.

Cuidados:

- Códigos de **módulos avulsos** também contam: o app usa a maior `versaoMaxima` entre todos os códigos ativados. Um código de módulo novo com `"1.2"` dá a v1.2 da Calculadora para quem também tem um código de calculadora antigo. Se não quiser isso, mantenha os códigos de módulo em `"1.1"`.
- Códigos com `lifetime` não precisam de mudança: sempre usam a versão mais recente.

## 7. Publique

1. Commits pequenos, em português, por exemplo:
   - "Publica a v1.2 dos parâmetros com a CBS de 2027";
   - "Testa o cenário padrão da v1.2";
   - "Cria o código da Calculadora para a v1.2".
2. Abra o PR com o que mudou, a fonte oficial (link) e o resultado dos testes. Espere o CI ficar verde.
3. Faça o merge na `main` (merge comum, sem rebase nem force-push). O Lovable publica a partir dela.
4. No site publicado, confira o rodapé com um código Vitalício real e a tela Atualizações com um código antigo.
5. **Só depois** troque, no checkout, o e-mail de entrega da Calculadora para o código novo (veja o LEIAME). Assim ninguém recebe um código que o site ainda não aceita.

Se algo der errado depois do merge, reverta pelo GitHub com o botão "Revert" do PR, que cria um commit novo. Nunca reescreva o histórico da `main`.

## 8. Avise os clientes do Acesso Vitalício

O app não tem lista de clientes nem envia e-mails: nenhum dado pessoal é coletado. O aviso sai pela plataforma de checkout, para quem comprou o **Acesso Vitalício**. Dentro do app, esses clientes não veem banner: a versão muda sozinha, e só o rodapé e a tela Atualizações mostram a v1.2.

Envie só pelo canal da plataforma e respeite quem pediu para não receber e-mails.

Modelo de e-mail (troque os colchetes; o conteúdo deve bater com o changelog):

> **Assunto:** Calculadora Reforma Fácil: parâmetros atualizados (v1.2) com a CBS de 2027
>
> Olá!
>
> A calculadora já está com a versão 1.2 dos parâmetros, publicada em [DD/MM/AAAA]. O que mudou:
>
> - [primeira linha do changelog]
> - [segunda linha do changelog]
>
> Você não precisa fazer nada: como você tem o Acesso Vitalício, a calculadora já usa a versão nova. O rodapé mostra "Parâmetros v1.2". Se a página estava aberta, recarregue.
>
> As simulações que você salvou antes continuam com os números da versão em que foram feitas. Para refazê-las com a v1.2, abra o Histórico, clique em **Abrir** na simulação e salve de novo.
>
> Fonte: [link oficial].
>
> Lembrete: a calculadora faz estimativas educativas e não substitui a orientação de um contador.

**Opcional, para quem comprou só a Calculadora:** dentro do app, essas pessoas já veem o aviso "Nova versão dos parâmetros" com o botão do Acesso Vitalício. Se quiser mandar e-mail também, deixe claro que o código atual continua funcionando na v1.1.

## Checklist final

- [ ] Informações da seção 0 conferidas na fonte oficial
- [ ] v1.2 no fim de `versoes.ts`, com os 4 cenários na mesma ordem e nenhum `[COLCHETE]` sobrando (`grep -n "\[[A-Z0-9]" src/data/versoes.ts` não deve achar nada)
- [ ] `rfData.json`, `engine.ts`, `engine.test.ts` e `checklist.json` sem mudanças (`git diff main --stat`)
- [ ] Teste da v1.2 acrescentado; typecheck, lint, test, build, orçamento e e2e verdes
- [ ] Conferência na tela (seção 5)
- [ ] Código novo da Calculadora com `versaoMaxima: "1.2"`; hash antigo mantido
- [ ] PR com CI verde e merge na `main`; site publicado conferido
- [ ] E-mail de entrega do checkout trocado para o código novo
- [ ] Página de vendas e textos do checkout atualizados
- [ ] Clientes do Acesso Vitalício avisados
