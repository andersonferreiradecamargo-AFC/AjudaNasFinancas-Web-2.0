# Ajuda nas Finanças 2.1

Esta versão acrescenta estatísticas opcionais à página inicial, à Calculadora, ao ambiente Quero Aprender e ao Jogo Extra. O objetivo é saber **quando há visitas, quais áreas recebem atenção e por quanto tempo a página fica em foco**. Os registros começam após a permissão no navegador. A versão não recupera visitas anteriores.

## Conferir antes de publicar

1. Na página desta versão no GitHub, selecione **Code → Download ZIP**. Extraia a pasta inteira.
2. Abra o arquivo **index.html** da pasta principal no Chrome ou no Edge. Entre em **Quero Aprender**.
3. Clique em **Simular**, abra **Educação Financeira** e escolha **FAÇA**. Depois de alguns segundos, passe para **INTERPRETE**.
4. No fim da página, abra **Ver a prévia desta página**. Confira a duração acumulada por área e a lista de horários. Troque de aba por alguns segundos e volte. O tempo em segundo plano fica fora da soma.

A prévia roda no próprio navegador, sem conexão com o Analytics. As durações usam minutos e segundos inteiros na tela. A lista mostra as 60 ações mais recentes, no horário do aparelho. Ao mudar de página, a simulação termina. Clique em **Simular** novamente para testar outra página.

## O que observar no Analytics após a publicação

| Pergunta | Onde olhar | Como interpretar |
|---|---|---|
| Quando começaram as visitas? | Explorar → Formato livre. Use **Data** e **Hora**, **Sessões** e **Página de destino**. | Filtre o caminho de entrada que começa com `/AjudaNasFinancas-Web-2.0/`. Confira o fuso horário da propriedade antes de comparar com a aula. |
| Quais páginas abriram? | Relatórios → Páginas e telas. Escolha **Caminho da página e classe da tela**. | Uma visualização corresponde à abertura de uma página. Visitas repetidas podem gerar várias visualizações. |
| Para onde foram dentro de cada módulo? | Explorar → Formato livre. Linhas com **Área do site**, colunas com **Hora**, valores com **Contagem de eventos**. Filtre **Nome do evento** igual a `area_aberta`. | A área combina o módulo com a etapa. Exemplo — Quero Aprender / Educação Financeira / FAÇA. |
| Quanto tempo ficaram? | Na mesma exploração, troque o filtro para `tempo_area` e o valor para **Tempo em foco**. | A métrica soma os trechos em foco. Para a média por usuário ativo, divida o tempo total da área pelos usuários ativos da mesma área e período. |
| Quantos chegaram ao resultado do jogo? | Explorar → Análise detalhada de funil. Use um funil fechado com `jogo_iniciado` e depois `jogo_concluido`, permitindo outras ações entre eles. | O funil conta usuários. Para contar partidas iniciadas ou terminadas, consulte a contagem de cada evento separadamente. |
| Quantos voltaram? | Relatório de retenção ou métrica **Usuários recorrentes**. | Um mesmo visitante pode aparecer em mais de um dispositivo. Dispositivos compartilhados também afetam o resultado. |

O período em foco é uma aproximação. Uma janela visível e selecionada pode ficar aberta sem leitura. A soma reúne o tempo de todos os visitantes e não representa a duração de uma única sessão. Associar uma cidade ou um dispositivo a uma pessoa específica não é uma interpretação segura.

## Preparar o painel antes da ativação

A versão usa a propriedade atual, com uma única tag por página. Ela só envia dados no endereço HTTPS original do projeto no GitHub Pages. Salvar a versão em uma ramificação separada não altera o site em uso.

Em **Administrador → Exibição de dados → Definições personalizadas**, cadastre as duas primeiras linhas para obter o detalhamento por área e duração. Os nomes da coluna Parâmetro devem ser copiados exatamente. As outras linhas são opcionais.

| Nome no painel | Parâmetro | Tipo |
|---|---|---|
| Área do site | `area_site` | Dimensão de evento |
| Tempo em foco | `segundos_foco` | Métrica de evento, unidade de tempo em segundos |
| Versão do site | `versao_site` | Dimensão de evento. Use o valor `web_2_1` ao filtrar os eventos desta implementação |
| Módulo | `modulo` | Dimensão de evento |
| Etapa de aprendizagem | `etapa` | Dimensão de evento |
| Mês do jogo | `mes_jogo` | Dimensão de evento, com valores de M1 a M6 |

**Primeira conferência após a publicação** — Em Relatórios → Tempo real, permita as estatísticas, abra uma atividade e passe a outra para encerrar o primeiro trecho de tempo. Confira `page_view`, `area_aberta` e `tempo_area`. Com o modo de depuração ativo, use o DebugView para verificar os parâmetros. As definições novas podem levar de 24 a 48 horas para aparecer nos relatórios.

### Distinguir os meios de divulgação

Depois da ativação, acrescente uma das terminações abaixo ao endereço da página inicial. A origem indica qual link foi utilizado, mesmo se o destinatário o encaminhar a outras pessoas. Consulte **Aquisição de tráfego → Origem da sessão**.

| Divulgação | Terminação do link |
|---|---|
| Sala de aula | `?utm_source=sala&utm_medium=link&utm_campaign=ajuda_21` |
| Professores | `?utm_source=professores&utm_medium=link&utm_campaign=ajuda_21` |
| Pesquisa | `?utm_source=pesquisa&utm_medium=link&utm_campaign=ajuda_21` |
| Redes sociais | `?utm_source=redes&utm_medium=link&utm_campaign=ajuda_21` |

## O que cada ação registra

- `page_view` registra a página. `area_aberta` registra a área inicial e cada mudança de área, inclusive o retorno à lista. Contar os dois juntos duplicaria a abertura inicial.
- `tempo_area` leva a duração de cada trecho em segundos, incluindo frações. Ao mudar de área, perder o foco, ocultar ou sair da página, o trecho termina. Em visitas longas há um registro parcial por minuto. O fechamento abrupto do navegador pode perder o último trecho. Use a soma de segundos, nunca a contagem desses eventos como número de visitas.
- `modulo_aberto`, `etapa_aprenda`, `etapa_faca`, `etapa_interprete` e `etapa_decida` registram aberturas. Abrir uma etapa não demonstra que a pessoa a concluiu.
- `calculo_realizado` ocorre quando o comando Calcular preenche ao menos um campo antes vazio. O código observa se o campo foi preenchido e não envia o valor.
- `jogo_iniciado` corresponde à entrada no orçamento do primeiro mês. `mes_concluido` é registrado na tela de fechamento de cada mês. `jogo_concluido` exige chegar ao resultado final depois do sexto mês.
- `jogo_reiniciado` é uma marca adicional quando outra partida começa após o resultado na mesma página. Essa partida já conta em `jogo_iniciado`.

## Privacidade e limites

A biblioteca externa só é carregada após **Permitir**. A escolha fica neste navegador por até 90 dias, ou só na página se o armazenamento estiver indisponível. Para rever ou revogar sua escolha, use o link **Privacidade** no rodapé. Recusar mantém todas as atividades disponíveis. A revogação interrompe a medição futura e não apaga os registros já recebidos pelo Google.

O código da versão 2.1 não envia nomes, campos preenchidos, respostas, objetivos, pontuação ou identificadores de partidas nos eventos. Os sinais de publicidade estão desativados na tag. O Analytics pode empregar cookies e informações técnicas, como dispositivo e localização aproximada. Quem recusa, usa bloqueadores ou está sem conexão pode ficar fora dos dados.

Antes do uso escolar, alinhe com a escola o aviso de privacidade, as autorizações aplicáveis, o prazo de retenção e quem pode consultar os relatórios. Revise as configurações de medição otimizada, publicidade e compartilhamento da propriedade. Não use nomes, e-mails ou matrículas em links. O uso em pesquisa requer avaliação própria.

## Verificação técnica

Os testes usam Chromium e Playwright para Python. Na raiz, com o Playwright e seu Chromium instalados, execute `python testes/estatisticas.py`. A variável de ambiente `CHROMIUM` também aceita o caminho de um executável local. As rotas do site são simuladas com os arquivos desta versão e o carregamento externo do Google é interceptado. Os testes verificam a fila de eventos e o comportamento do navegador, sem enviar visitas para a propriedade.

As regras e os arquivos JavaScript do jogo R92 foram mantidos. A integração observa apenas as telas e a posição do mês. Os módulos mantêm seus scripts originais. Na calculadora, a seção **Informações** traz dois exemplos. Quando o montante é conhecido, a calculadora preenche também o tempo, a taxa ou o capital em um único clique se os dados permitirem. Os campos apagados deixam de reutilizar valores do cálculo anterior.

### Referências do Google

[Dimensões de evento](https://support.google.com/analytics/answer/14239696?hl=pt-BR) · [Métricas personalizadas](https://support.google.com/analytics/answer/14239619?hl=pt-BR) · [Funil](https://support.google.com/analytics/answer/9327974?hl=pt-BR) · [DebugView](https://support.google.com/analytics/answer/7201382?hl=pt-BR) · [Privacidade](https://support.google.com/analytics/answer/6366371?hl=pt-BR)
