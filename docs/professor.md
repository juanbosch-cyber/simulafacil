# Página para o professor (`professor.html`)

Desde a 5.46.0, `professor.html` traz roteiros de aula prontos para imprimir, com passo a passo no simulador,
perguntas e gabarito. A página é gerada: não edite o HTML à mão.

## Arquivos (`tools/professor/`)

| Arquivo | O que faz |
|---|---|
| `roteiros.js` | Os roteiros: tema, objetivos, conceitos, cenários (exemplo ou fluxograma + mudanças de parâmetros), leituras que alimentam o gabarito, passos, perguntas e respostas. Nas respostas, `{id}` vira o valor lido no simulador. |
| `rodar.js` | Abre `simulador.html` num navegador sem tela (Playwright), roda cada cenário e lê os valores. Grava `saida/valores.json`. Sai com erro se um cenário não convergir ou uma leitura faltar. |
| `gerar.js` | Junta tudo e escreve `professor.html` (arquivo único, temas claro e escuro, fontes do site). |
| `gerar.sh` | Roda os dois passos na ordem, com um servidor local (porta em `PORTA`, padrão 8767). |

## Como refazer (a cada versão nova)

```bash
bash tools/professor/gerar.sh
```

Isso é obrigatório quando o cálculo muda: o gabarito vem do simulador, e um número velho no gabarito confunde o aluno.
Depois, confira a página em 320, 390 e 1440 px, a impressão de um roteiro (A4) e faça o commit de `professor.html` e de
`tools/professor/saida/`.

## Regras

- Cada roteiro cabe numa aula de 50 a 100 min, para alunos de graduação que já viram as equações na disciplina.
- 4 a 5 perguntas, misturando: ler um resultado no simulador, conferir com a conta à mão e mudar um parâmetro e
  explicar o que aconteceu.
- Na impressão saem a folha do aluno (nome, turma, data), os passos e as perguntas com linhas para resposta. O gabarito
  e os botões não saem. Cada folha leva o crédito: "SIMULA FÁCIL IA – Prof. Juan Canellas Bosch Neto (UFSJ) – CC BY 4.0".
- O botão "Abrir no simulador" usa `simulador.html?exemplo=<chave>` ou `simulador.html#fluxograma=<base64url>`.

## Licença

O texto dos roteiros está sob CC BY 4.0: qualquer professor pode copiar, adaptar e distribuir, citando o autor. O
simulador continua sob GPL-3.0-only (veja o `README.md`).
