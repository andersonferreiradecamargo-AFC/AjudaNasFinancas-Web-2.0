/* DLF — conteúdo educacional, exemplos fictícios e fontes de consulta. */
const DLF_DADOS = {
  categorias: [
    {id:"banco", titulo:"Linguagem bancária", icone:"🏦"},
    {id:"seguro", titulo:"Seguros", icone:"🛡️"},
    {id:"matematica", titulo:"Matemática financeira", icone:"🧮"},
    {id:"educacao", titulo:"Educação financeira", icone:"📋"},
    {id:"investimentos", titulo:"Investimentos", icone:"📈"}
  ],
  termos: [
    ["amortizacao","banco","Amortização","Parte do pagamento que reduz o principal de uma dívida.","Uma dívida com principal de R$ 1.000 recebe uma amortização de R$ 200. O principal restante é de R$ 800, sem considerar novos encargos."],
    ["saldo","banco","Saldo devedor","Valor que ainda precisa ser pago em uma obrigação financeira, conforme o contrato.","Depois de pagar parte de um empréstimo, o contrato mostra um saldo devedor de R$ 800."],
    ["carencia","banco","Carência","Intervalo previsto no contrato antes de começar um pagamento ou de poder usar determinado direito. Não significa necessariamente ausência de juros.","Um empréstimo pode ter a primeira parcela prevista para daqui a 60 dias; o contrato informa se os juros são cobrados nesse intervalo."],
    ["cet","banco","CET — Custo Efetivo Total","Taxa que expressa o custo de uma operação de crédito, reunindo juros e demais despesas, como tarifas e tributos aplicáveis.","Duas propostas têm juros parecidos, mas CETs diferentes. O custo total do crédito pode ser diferente."],
    ["iof","banco","IOF — Imposto sobre Operações Financeiras","Tributo federal que incide sobre determinadas operações financeiras, incluindo operações de crédito, conforme as regras aplicáveis.","Uma proposta de empréstimo pode indicar IOF entre os custos da contratação."],
    ["rotativo","banco","Crédito rotativo","Financiamento do saldo não pago da fatura de cartão de crédito, nas condições previstas para essa modalidade.","Uma fatura de R$ 800 é paga parcialmente em R$ 500. Se os R$ 300 restantes entrarem no rotativo, haverá cobrança de juros e encargos segundo o contrato."],
    ["apolice","seguro","Apólice","Documento que registra o seguro contratado e suas condições, como coberturas e limites.","Ao contratar seguro de um automóvel, a pessoa consulta a apólice para conhecer as proteções contratadas."],
    ["premio","seguro","Prêmio","Preço pago para ter a proteção prevista no contrato de seguro.","Um prêmio anual fictício de R$ 600 é o custo do seguro por aquele período, conforme o contrato."],
    ["franquia","seguro","Franquia","Parcela do prejuízo coberto que cabe ao segurado, quando prevista nas condições do seguro.","Prejuízo coberto de R$ 2.000 e franquia dedutível de R$ 500: a indenização seria de R$ 1.500 se não houver outras limitações."],
    ["sinistro","seguro","Sinistro","Ocorrência de um evento relacionado a um risco coberto pelo seguro.","Uma colisão envolvendo um carro segurado pode constituir sinistro, de acordo com a cobertura contratada."],
    ["indenizacao","seguro","Indenização","Valor ou outra forma de reparação devida pela seguradora em caso coberto, respeitando as condições e os limites contratados.","Em um caso fictício com prejuízo coberto de R$ 2.000 e franquia dedutível de R$ 500, a indenização corresponde a R$ 1.500."],
    ["cobertura","seguro","Cobertura","Proteção que o contrato de seguro oferece para determinados riscos.","Uma apólice pode cobrir colisões e não cobrir outros eventos; é necessário conferir o que está previsto no contrato."],
    ["capital","matematica","Capital","Valor inicial de uma operação financeira, antes de acrescentar os juros.","Se o valor aplicado no início for R$ 1.000, esse é o capital."],
    ["montante","matematica","Montante","Resultado da soma do capital inicial com os juros acumulados, no modelo básico de capitalização.","Capital de R$ 1.000 e juros de R$ 100 resultam em montante de R$ 1.100."],
    ["simples","matematica","Juros simples","Regime em que os juros de cada período são calculados sobre o capital inicial.","R$ 1.000 a 2% ao mês, por 3 meses: R$ 60 de juros e montante de R$ 1.060."],
    ["compostos","matematica","Juros compostos","Regime em que os juros são incorporados ao saldo e passam a influenciar os juros dos períodos seguintes.","R$ 1.000 a 2% ao mês, por 3 meses: montante aproximado de R$ 1.061,21."],
    ["nominal","matematica","Taxa nominal","Taxa anunciada para um período que, na convenção de capitalização, pode ser diferente do intervalo em que os juros são incorporados.","Uma taxa nominal de 12% ao ano com capitalização mensal corresponde a uma taxa periódica de 1% ao mês nessa convenção."],
    ["efetiva","matematica","Taxa efetiva","Taxa que expressa o efeito dos juros no período considerado, incluindo a capitalização quando aplicável.","Com juros compostos de 1% ao mês, a taxa efetiva anual é aproximadamente 12,68%, sem outros custos."],
    ["orcamento","educacao","Orçamento","Organização das receitas e despesas previstas para determinado período.","Com receita mensal de R$ 2.000 e despesas de R$ 1.750, o saldo planejado é de R$ 250."],
    ["reserva","educacao","Reserva de emergência","Recursos separados para lidar com despesas inesperadas ou perda de renda.","Uma despesa inesperada de R$ 150 pode ser coberta por parte de uma reserva de R$ 500."],
    ["endividamento","educacao","Endividamento","Existência de dívidas ou compromissos financeiros que ainda precisam ser pagos; não implica necessariamente atraso.","Uma pessoa comprou uma bicicleta em prestações que ainda vencem nos próximos meses."],
    ["inadimplencia","educacao","Inadimplência","Situação em que uma obrigação financeira não é cumprida dentro do prazo previsto.","Uma parcela com vencimento no dia 10 deixou de ser paga na data combinada."],
    ["consumo","educacao","Consumo consciente","Escolha de consumo que considera necessidades, possibilidades, consequências e impactos.","Antes de substituir um celular que ainda funciona, a pessoa avalia o motivo da compra, o orçamento e outras prioridades."],
    ["inflacao","educacao","Inflação","Elevação generalizada dos preços ao longo do tempo, que reduz o poder de compra do dinheiro.","Se o preço de uma cesta de produtos aumenta de R$ 100 para R$ 105, aquela cesta ficou 5% mais cara; isso não mede sozinho a inflação geral."],
    ["rentabilidade","investimentos","Rentabilidade","Resultado financeiro de uma aplicação em relação ao valor investido, durante certo período. Pode ser positivo ou negativo.","Uma aplicação fictícia de R$ 1.000 passa a valer R$ 1.050: retorno bruto de 5%, antes de tributos e despesas."],
    ["liquidez","investimentos","Liquidez","Facilidade de transformar uma aplicação ou um bem em dinheiro sem perda relevante de valor.","Um bem que demora meses para ser vendido costuma ter liquidez menor que uma aplicação resgatável rapidamente, dadas as demais condições."],
    ["risco","investimentos","Risco","Possibilidade de o resultado real ser diferente do esperado, incluindo perdas.","Uma aplicação pode perder valor, ou o dinheiro pode não estar disponível na data desejada."],
    ["fixa","investimentos","Renda fixa","Tipo de investimento em que as regras de remuneração são conhecidas na contratação; o retorno pode depender de um indicador e há riscos.","Um título fictício remunera a uma taxa prefixada ou em função de um indicador definido no início."],
    ["variavel","investimentos","Renda variável","Tipo de investimento cujo retorno não é definido previamente e pode variar ao longo do tempo.","O valor de uma ação pode aumentar ou diminuir conforme as condições do mercado."],
    ["diversificacao","investimentos","Diversificação","Distribuição de recursos entre diferentes ativos ou exposições, para reduzir a concentração de riscos, sem eliminá-los.","Um exemplo conceitual é uma carteira fictícia com vários ativos em vez de um único ativo."]
  ],
  casos: [
    {id:"emprestimo",categoria:"banco",titulo:"Entendendo um empréstimo",texto:["Uma proposta fictícia oferece R$ 1.000 em 12 parcelas de R$ 100. Para compreender esse contrato, consulte o ",{termo:"cet",rotulo:"CET"},", o ",{termo:"iof",rotulo:"IOF"},", a ",{termo:"amortizacao",rotulo:"amortização"}," e o ",{termo:"saldo",rotulo:"saldo devedor"},"."],
     pergunta:"Qual é o valor total das parcelas e a diferença em relação ao valor recebido?",
     alternativas:[["R$ 1.100 de total e R$ 100 de diferença.","Multiplique R$ 100 pelas 12 parcelas."],["R$ 1.200 de total e R$ 200 de diferença.","12 × R$ 100 = R$ 1.200. A diferença é R$ 200 e pode incluir juros e outros custos; não corresponde, por si só, ao CET."],["R$ 1.000 de total e nenhuma diferença.","O total pago é a soma das 12 parcelas, não o valor recebido."]],correta:1},
    {id:"seguro-auto",categoria:"seguro",titulo:"Entendendo um seguro",texto:["João contratou um seguro fictício com ",{termo:"premio",rotulo:"prêmio"}," anual de R$ 600 e ",{termo:"franquia",rotulo:"franquia"}," de R$ 500. Ocorreu um ",{termo:"sinistro",rotulo:"sinistro"}," com prejuízo de R$ 2.000 dentro da ",{termo:"cobertura",rotulo:"cobertura"}," prevista. A franquia será descontada da ",{termo:"indenizacao",rotulo:"indenização"},"; não há outras limitações neste exemplo."],
     pergunta:"Quanto a seguradora pagará nesse caso fictício?",
     alternativas:[["R$ 500","Esse é o valor da franquia, não da indenização."],["R$ 1.500","R$ 2.000 − R$ 500 = R$ 1.500. O prêmio é o preço do seguro e não é descontado nesse cálculo."],["R$ 2.000","Nesse exemplo, a franquia de R$ 500 deve ser descontada."]],correta:1},
    {id:"cartao",categoria:"banco",titulo:"Entendendo a fatura do cartão",texto:["A fatura de Ana é de R$ 800. Ela paga R$ 500 e os R$ 300 restantes entram no ",{termo:"rotativo",rotulo:"crédito rotativo"},". Imagine, somente para o exercício, uma cobrança de ",{termo:"simples",rotulo:"juros"}," de 10% por um mês sobre esse saldo, sem outros encargos."],
     pergunta:"Qual será o saldo financiado após um mês nesse modelo simplificado?",
     alternativas:[["R$ 330","10% de R$ 300 = R$ 30. Assim, R$ 300 + R$ 30 = R$ 330. Em um contrato real, consulte o CET e as condições da fatura."],["R$ 380","A taxa incide sobre os R$ 300 financiados, não sobre os R$ 800 da fatura original."],["R$ 300","O saldo inicial é R$ 300, mas o exercício inclui juros de 10%."]],correta:0}
  ],
  fontes: [
    ["Banco Central — Empréstimos e financiamentos","https://www.bcb.gov.br/meubc/faqs/s/emprestimos-e-financiamentos"],
    ["Receita Federal — IOF","https://www.gov.br/receitafederal./pt-br/assuntos/orientacao-tributaria/tributos/IOF"],
    ["Banco Central — Cartões de crédito","https://www.bcb.gov.br/meubc/faqs/s/cartao"],
    ["Banco Central — Caderno de Educação Financeira","https://www.bcb.gov.br/pre/pef/port/caderno_cidadania_financeira.pdf"],
    ["SUSEP — Guia de orientação em seguros, glossário","https://www.gov.br/susep/pt-br/arquivos/arquivos-meu-futuro-seguro/acoes-educacionais/programa-educacao-em-seguros/arquivos-pdf/guia-de-orientacao.pdf"],
    ["CVM — Características dos investimentos","https://www.gov.br/investidor/pt-br/investir/antes-de-investir/entenda-as-caracteristicas-dos-investimentos/"],
    ["CVM — Riscos e diversificação","https://www.gov.br/investidor/pt-br/investir/cuidados-ao-investir/evitando-problemas"],
    ["IBGE — Inflação","https://www.ibge.gov.br/explica/inflacao.php"],
    ["UTFPR — Matemática financeira e resolução de problemas","https://riut.utfpr.edu.br/jspui/bitstream/1/32290/1/matematicafinanceiraresolucaoproblemas.pdf"]
  ]
};
if (typeof module === "object" && module.exports) module.exports = DLF_DADOS;
