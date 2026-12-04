'use strict';
// Camada independente de transporte e avaliação reproduzível. Fórmulas homologadas R31; motor legado somente histórico.
const MotorExtra=(()=>{
 const clone=x=>JSON.parse(JSON.stringify(x));
 const aliases={imprevistos:'imprevistos',recuperacao:'reorganizacao',reorganizacao:'evolucao',futuro:'sustentabilidade'};
 function registrar(s){return clone({formato:'jogo-extra-v1',id:s.idTeste,meses:s.historico,escolhas:s.escolhasMensais,movimentosReserva:s.movimentosReserva,registros:s.registros,estadoFinal:{meta:s.meta,metaValor:s.metaValor,reserva:s.reserva,livre:s.livre,obrigacoes:s.obrigacoes,atrasos:s.atrasos}})}
 function validar(d){if(!d||d.formato!=='jogo-extra-v1')throw Error('Formato inválido');for(const k of ['meses','escolhas','movimentosReserva','registros'])if(!Array.isArray(d[k]))throw Error('Lista ausente: '+k);if(d.meses.length!==6)throw Error('São necessários seis fechamentos');d.meses.forEach((h,i)=>{if(h.mes!==i+1)throw Error('Ordem dos meses inválida');for(const k of ['rendaMes','despesasMes','margemMes','dividas','parcelaProxima','reserva','livre','meta','essenciaisNaoPagas'])if(typeof h[k]!=='number'||!Number.isFinite(h[k]))throw Error(`Mês ${i+1}: ${k} inválido`);if(Math.abs(h.rendaMes-h.despesasMes-h.margemMes)>.011)throw Error('Margem inconsistente');if(typeof h.deficit!=='boolean')throw Error('Déficit não documentado')});return true}
 function avaliar(d){validar(d);const independente=MotorIndependente.avaliar(d);const x=clone(d),p=pontuar(x.registros,x.meses,x.escolhas);const rubrica=auditarRubricaAprovadaV120(x.registros,x.meses,x.escolhas,x.movimentosReserva);const itens=[];for(const [cat,subs] of Object.entries(PESOS))for(const [id,maximo] of Object.entries(subs)){const o=p.observacoes[cat][cat==='adaptacao'?aliases[id]:id];if(!o||!Number.isFinite(o.pontos)||o.pontos<0||o.pontos>maximo)throw Error('Nota inválida '+cat+'.'+id);itens.push({id:cat+'.'+id,rotulo:SUBROTULOS[cat][id],maximo,pontos:o.pontos,origem:o.origem,trilha:o.trilhaCalculo,componentesAprovados:COMPONENTES_APROVADOS_V120[cat+'.'+id]||null,candidato:rubrica.candidatos[cat+'.'+id]||null})}if(itens.reduce((a,b)=>a+b.pontos,0)!==p.total)throw Error('Total inconsistente');return {...p,itens,rubrica,independente,status:'experimental_nao_validado'}}
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'');
 const val=x=>typeof x==='object'?JSON.stringify(x):x;
 // R26: reprocessamento independe da existência de pontuações/registro legado.
 function reprocessar(d){return MotorIndependente.avaliar(d)}
 // R29: classificação explícita, limitada aos componentes com observabilidade documentada.
 function observabilidade(independente){
  const rows=[];
  for(const i of independente.itens){const ev=i.candidato.evidencias??{};
   for(const [k,z] of Object.entries(i.candidato.trilha??{})){
    const id=i.id+'.'+k;let estado=null;
    if(id==='planejamento.compromissos.continuidade')estado=ev.continuidadeFinanceira?.estado==='observado'?'oportunidade_observada':'sem_oportunidade';
    if(id==='decisoes.dividas.renegociacao')estado=ev.renegociacaoExperimental?.estado==='sem_oportunidade_viavel'?'sem_oportunidade':ev.renegociacaoExperimental?.estado==='avaliado'?'oportunidade_observada':null;
    if(id==='decisoes.dividas.parcelas')estado=ev.parcelasProporcionais?.estado==='observado'?'oportunidade_observada':'sem_oportunidade';
    if(id==='decisoes.consequencias.compromissos')estado=ev.cumprimentoDialogado?.estado==='observado'?'oportunidade_observada':'sem_oportunidade';
    if(id==='decisoes.oportunidades.consequencias')estado=ev.consequenciasDialogadas?.estado==='observado'?'oportunidade_observada':'evidencia_insuficiente';
    if(id==='recursos.custos.margem'&&ev.margemDialogada?.length)estado=ev.margemDialogada.every(v=>v.estado==='sem_gasto')?'sem_oportunidade':ev.margemDialogada.some(v=>v.estado==='gasto_observado')?'oportunidade_observada':null;
    if(i.id==='adaptacao.reorganizacao')estado=ev.observabilidade?.[k]?.estado==='sem_oportunidade_comparavel'?'sem_oportunidade':ev.observabilidade?.[k]?.estado==='observado'?'oportunidade_observada':null;
    if(z.pontos===null)estado='evidencia_insuficiente';
    if(estado)rows.push({id,estado,peso:z.peso,pontos:z.pontos});
   }
  }
  return rows;
 }
 // R33: explicação de lacunas observadas, sem reclassificar pontos ou atribuir intenção.
 function motivoPendencia(i,k){
  const ev=i.candidato?.evidencias??{};const motivos=[];
  if(i.id==='recursos.custos'&&k==='necessidade'){
   for(const g of ev.gastos??[])if(g.valor>0&&g.necessidade===null){
    if(g.justificativa==='promocao')motivos.push(`Mês ${g.mes}: motivo promoção registrado sem contexto complementar válido; a escala vigente não classifica esse motivo isoladamente.`);
    else if(g.finalidade==='nao_informada')motivos.push(`Mês ${g.mes}: finalidade não informada; não é possível classificar a necessidade do gasto.`);
   }
  }
  if((i.id==='planejamento.objetivo'&&k==='gestao_reserva')||(i.id==='adaptacao.recuperacao'&&k==='reserva')){
   const usos=ev.usos??ev.recomposicao?.usos??[];
   for(const u of usos)if(u.legitimo===null)motivos.push(`Mês ${u.mes}: retirada de R$ ${u.valor.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})} sem classificação de legitimidade pela rubrica. A retirada pode ser automática; não prova erro do jogador.`);
  }
  // R46: o adiamento da geladeira não registra a solução temporária; explicar sem presumir falha do jogador.
  const eventos=i.id==='decisoes.viabilidade'?ev.eventosAuditados:ev.imprevistos;
  if(['decisoes.viabilidade','decisoes.oportunidades','adaptacao.imprevistos'].includes(i.id)&&eventos?.some(v=>v.mes===3&&v.modo==='temporaria'&&v.solucao===null&&v.caixaContextual?.conciliado===true))motivos.push('Mês 3: o reparo da geladeira foi adiado. O jogo registra o adiamento, mas não registra se houve solução temporária para conservar os alimentos, seu custo ou seu resultado. A evidência insuficiente não é uma nota zero.');
  return motivos.length?motivos.join(' '):'Os dados ou a regra vigente não permitem concluir este componente. Consulte a trilha de evidências; não equivale a zero.';
 }
 function pendencias(independente){return independente.itens.flatMap(i=>Object.entries(i.candidato?.trilha??{}).filter(([,z])=>z.pontos===null).map(([k,z])=>({id:i.id+'.'+k,rotulo:SUBROTULOS[i.id.split('.')[0]][i.id.split('.')[1]],peso:z.peso,motivo:motivoPendencia(i,k)})));}
 // R31: resumo único da avaliação homologada.
 function resumoCandidato(independente){
  const grupos=Object.keys(PESOS).map(id=>({id,rotulo:ROTULOS[id],maximo:250,itens:[]}));
  for(const i of independente.itens){const [cat,id]=i.id.split('.'),t=Object.values(i.candidato?.componentes??{});
   const pontos=t.length&&t.every(Number.isFinite)?Math.round(t.reduce((a,b)=>a+b,0)):null;
   grupos.find(g=>g.id===cat).itens.push({id:i.id,rotulo:SUBROTULOS[cat][id],maximo:i.maximo,pontos,estado:i.estado,pesoProvisorio:false,fontePeso:i.fontePeso});
  }
  for(const g of grupos)g.pontos=g.itens.length===4&&g.itens.every(i=>Number.isFinite(i.pontos))?g.itens.reduce((a,i)=>a+i.pontos,0):null;
  const soma=grupos.every(g=>Number.isFinite(g.pontos))?grupos.reduce((a,g)=>a+g.pontos,0):null;
  if(soma!==independente.somaCandidata||soma!==independente.total)throw Error('Soma oficial divergente');
  return {soma,maximo:1000,oficial:independente.total,grupos,observabilidade:observabilidade(independente)};
 }
 function xml(d){const independente=reprocessar(d);let legado=null;
 // O valor histórico é apenas informativo; erro legado não impede exportar avaliação independente.
 if(Array.isArray(d.registros)&&d.registros.length){try{legado=avaliar(d).total}catch(_){legado=null}}
 const p={independente,status:independente.status,total:legado};const row=a=>'<Row>'+a.map(x=>`<Cell><Data ss:Type="${typeof x==='number'?'Number':'String'}">${esc(x)}</Data></Cell>`).join('')+'</Row>';const sheet=(n,rows)=>`<Worksheet ss:Name="${n}"><Table>${rows.map(row).join('')}</Table></Worksheet>`;
 const folhas=(v,k='',out=[])=>{if(v!==null&&typeof v==='object'){const entradas=Object.entries(v);if(!entradas.length)out.push([k,Array.isArray(v)?'nenhum registro':'objeto vazio']);else for(const [a,b] of entradas)folhas(b,k?k+'.'+a:a,out)}else out.push([k,v??'não informado']);return out};
 // R25: tabela auditável dos 45 componentes, inclusive os pesos provisórios.
 // A coluna de diagnóstico nunca substitui o subtotal candidato nem a nota oficial.
 const notas=[],resumo=resumoCandidato(independente);
 const fonte=i=>({mapa_aprovado_V120:'mapa aprovado V1.20',divisao_homologada_R31:'divisão homologada R31',calculo_unitario_homologado_R31:'cálculo unitário homologado R31'})[i.fontePeso];
 const pend=v=>v??'pendente';
 // R26: caminhos específicos dentro da trilha por componente, mantendo a coluna histórica.
 const refs={
 'planejamento.orcamento':{regularidade:['fatosMensais','adiamentosPorMes','adiamentosEssenciaisEventos','saldoEssencialEvento','contasEssenciaisComEventos']},
 'planejamento.compromissos':{capacidade:['capacidadeCarteira','carteiraNaContratacao'],custo:['esforcoEncargos','encargosPorMes'],continuidade:['continuidadeFinanceira','continuidadeContratual','vencimentos']},
 'planejamento.futuro':{equilibrio_observado:['resultadoCaixaObservado','equilibrioLiquido','fatosMensais'],evolucao_observada:['fatosMensais','pressaoFuturaMensal','transicoesFuturo'],projecao:['projecao']},
 'planejamento.objetivo':{gestao_reserva:['gestaoReserva','trilhaAportes','oportunidadesReserva','usos','mesesComAporte','deficitsConciliados'],planejamento_meta:['trilhaMeta','deficitsConciliados'],realizacao_meta:['trilhaMeta','metaConciliada']},
 'decisoes.viabilidade':{media_decisoes:['resumoDecisoes','decisoesAuditadas','comparacoes','comparacoesModalidadesOrcamento']},
 'decisoes.dividas':{capacidade:['operacoes','contratosConciliados'],juros_custos:['origensCustos','avaliacaoCustoRelativo','operacoes','contratosConciliados'],parcelas:['parcelasProporcionais','cumprimento'],renegociacao:['renegociacaoExperimental']},
 'decisoes.consequencias':{impactos_futuros:['impactosR78'],compromissos:['cumprimentoDialogado','cumprimento','vencimentos'],correcoes:['atrasos','regularizacaoAtiva']},
 'decisoes.oportunidades':{avaliacao:['imprevistos'],solucao:['imprevistos'],consequencias:['consequenciasDialogadas','imprevistos']},
 'recursos.essenciais':{priorizacao:['priorizacao'],regularidade:['adiamentosPorMes','fatosMensais','contasEssenciaisComEventos'],consequencias:['fatosMensais','saldoEssencialEvento']},
 'recursos.custos':{necessidade:['gastos','gastosEventos','gastosMensais'],margem:['gastos','gastosEventos','gastosMensais','margemAdicionalProvisionada','margemDialogada'],consistencia:['paresGastos','adequacaoGastosProvisionada','gastos','gastosEventos','gastosMensais']},
 'recursos.credito':{finalidade:['operacoes','novasOrigensCredito','acordosTransferencia'],custo:['operacoes','origensCustoCredito','origensCustoImprevisto','estadoCusto','avaliacaoCustoComparativo','acordosTransferencia'],sustentabilidade:['carteira']},
 'recursos.equilibrio':{essenciais_adicionais:['composicaoDialogada','gastos','gastosEventos','contasEssenciaisComEventos'],margem_sustentavel:['margemRecorrente'],consistencia:['paresEquilibrio','margemRecorrente']},
 'adaptacao.imprevistos':{adequacao:['adequacaoDialogada','imprevistos'],custo:['custoDialogado','imprevistos'],equilibrioPosterior:['imprevistos']},
 'adaptacao.recuperacao':{dividas:['recuperacaoDividas','atrasos','carteiraTotal','regularizacaoAtiva'],equilibrio:['recuperacaoEquilibrio'],reserva:['recomposicao']},
 'adaptacao.reorganizacao':{consistencia:['observabilidade.consistencia','motivos','motivosEmSerie'],aprendizado:['observabilidade.aprendizado','motivos','motivosEmSerie'],evitarRepeticao:['observabilidade.evitarRepeticao','motivos','motivosEmSerie']},
 'adaptacao.futuro':{parcelas:['coberturaParcelas'],margem:['folgaFutura','caixaFinal'],seguranca:['liquidez','necessidadeCaixa','restante','choque','motivo']}
 };
 const leitura=(i,k,z)=>{
  const ev=i.candidato.evidencias??{},id=i.id,keys=(refs[id]?.[k]??[]).filter(path=>path.split('.').reduce((v,n)=>v?.[n],ev)!==undefined);
  const caminhos=keys.map(path=>id+'.trilha.evidencias.'+path).join('; ');
  let motivo=z.pontos===null?'Evidência insuficiente: não equivale a zero. '+motivoPendencia(i,k):`Peso ${z.peso} × fator ${z.fator.toLocaleString('pt-BR',{maximumFractionDigits:6})} = ${z.pontos.toLocaleString('pt-BR',{maximumFractionDigits:4})} pontos (exibição arredondada).`;
  if(id==='planejamento.orcamento'&&z.pontos!==null)motivo+=` ${ev.fatosMensais.filter((m,i)=>m.deficit===false&&m.atraso===0&&ev.contasEssenciaisComEventos[i]===0&&ev.saldoEssencialEvento[i]===0).length} de 6 meses regulares.`;
  if(id==='decisoes.viabilidade'){const r=ev.resumoDecisoes;if(r)motivo+=` ${r.registradas} decisões registradas; denominador ${r.denominador}; ${r.calculaveis} calculáveis; ${r.excluidasSemCondicoes} sem condições para classificação.`;}
  if(id==='planejamento.compromissos'&&k==='continuidade')motivo+=' '+(ev.continuidadeFinanceira?.estado==='observado'?`${ev.continuidadeFinanceira.reserva} mês(es) com reserva e ${ev.continuidadeFinanceira.divida} com nova dívida ou dependência de atraso essencial para cobertura coletiva de vencimentos (${ev.continuidadeFinanceira.dependenciaAtraso??0} com dependência comprovada de atraso); considera-se a frequência total de cobertura extraordinária e prevalece a menor nota da escala.`:'Sem vencimentos observados: máximo neutro, não prova mérito.');;
  if(id==='decisoes.dividas'&&k==='parcelas'&&z.pontos!==null){const p=ev.parcelasProporcionais;motivo+=p?.total?` Cobertura própria provisionada de R$ ${p.coberto.toFixed(2)} sobre R$ ${p.total.toFixed(2)} em parcelas vencidas; reserva conciliada incluída. Rateio coletivo quando há outros vencimentos.`:' Sem parcelas de crédito vencidas: máximo neutro.';}
  if(id==='decisoes.consequencias'&&k==='compromissos')motivo+=' '+(ev.cumprimentoDialogado?.estado==='observado'?`${ev.cumprimentoDialogado.resolvidos} de ${ev.cumprimentoDialogado.casos.length} adiamentos regularizados. Prazo contado desde a escolha; acordo não significa quitação e baixa de evento não comprova reparo físico.`:'Sem adiamento observável: máximo neutro, não prova mérito.');
  if(id==='decisoes.oportunidades'&&k==='consequencias')motivo+=' Pesos 3/4/3 por escolha conciliada; crédito emergencial recebe 75%; não comprova reparo físico.';
  if(id==='recursos.custos'&&k==='margem'&&ev.margemDialogada){const n=ev.margemDialogada.filter(v=>v.estado==='sem_gasto').length;motivo+=` ${n}/6 meses sem novo gasto: fator neutro. Cobertura imediata e dos novos vencimentos; saldo livre zero não reduz a nota por si só.`;}
  if(['decisoes.oportunidades','adaptacao.imprevistos'].includes(id)&&ev.imprevistos?.some(v=>v.respostaTemporaria))motivo+=' Geladeira: solução temporária explicitamente registrada; sem desembolso adicional nem agenda. Fatores financeiros sem oportunidade são neutros, não comprovam reparo nem ausência de custo futuro.';
  if(id==='adaptacao.imprevistos'&&k==='custo'&&ev.custoDialogado){const n=ev.custoDialogado.filter(v=>v.estado==='neutro').length;motivo+=` Pesos 6/8/6 e perda proporcional ao custo evitável na faixa do catálogo. ${n}/3 casos neutros sem comparação sustentável, não demonstram economia.`;}
  if(id==='adaptacao.imprevistos'&&k==='adequacao')motivo+=' Escopo: adequação contextual ponderada (12/16/12), com alternativas sustentáveis e caixa protegido de atrasos; crédito emergencial evitável e cobertura proporcional, adiamentos conforme contexto. Não presume reparo físico.';
  if(id==='adaptacao.reorganizacao'){const o=ev.observabilidade?.[k];if(o)motivo+=o.estado==='sem_oportunidade_comparavel'?' Sem oportunidade comparável; eventual máximo é convenção aprovada, não mérito observado.':o.estado==='observado'?` ${o.quantidade} oportunidade(s) observada(s); ${o.denominador} casos no denominador, ${o.neutras} neutro(s).${o.ponderacao==='mes_atual_dentro_da_serie'?` Ponderação pelo mês atual dentro de cada série; peso relativo da série: número de casos.`: ''}`:' Evidência de transição insuficiente.';}
  if(id==='adaptacao.futuro'&&k==='seguranca')motivo+=' Teste de estresse de R$510, não meta obrigatória de reserva.';
  return [motivo,caminhos];
 };

 for(const i of p.independente.itens){
  const t=i.candidato?.trilha??{},valores=Object.values(t).map(z=>z.pontos);
  const bruto=valores.length&&valores.every(Number.isFinite)?Math.round(valores.reduce((a,b)=>a+b,0)):null;
  const evidencia=i.id+'.trilha.evidencias';

  notas.push([i.id,i.maximo,pend(i.candidato?.pontos),i.estado,'','Soma dos componentes; arredondamento somente no subtotal',fonte(i),pend(bruto),evidencia]);
  for(const [k,z] of Object.entries(t))notas.push([i.id+'.'+k,z.peso,pend(z.pontos),z.pontos===null?'evidência insuficiente':'avaliado',pend(z.fator),z.formula,fonte(i),'',evidencia,...leitura(i,k,z),resumo.observabilidade.find(o=>o.id===i.id+'.'+k)?.estado??'não classificado nesta trilha']);
 }
 const dimensoes=resumo.grupos.map(g=>['DIMENSÃO '+g.id,g.maximo,g.pontos??'pendente',g.pontos===null?'evidência insuficiente':'avaliado','','Soma dos quatro subtotais arredondados','',g.pontos??'pendente','']);
 // R82: IDs namespaced by component; exact final factor and selected direct operands.
 // Evidence references and decision context are explicitly NOT proof of direct consumption.
 const auditoria=[['AUDITORIA POR COMPONENTE — R90 (pacote R92)','Natureza','Variável / expressão','Valor','Origem / referência','Observação']];
 const escolhasPorId=new Map(d.escolhas.map(x=>[x.id,x]));
 for(const i of independente.itens){
  const ev=i.candidato.evidencias??{};
  for(const [k,z] of Object.entries(i.candidato.trilha??{})){
   const id=i.id+'.'+k, a=z.auditoriaEntrada;
   if(!a||a.id!==id+'.fator'||!Object.is(a.valor,z.fator))throw Error('Trilha de entrada divergente: '+id);
   const key='AUD.'+id;
   auditoria.push([key+'.fator','FATOR EFETIVAMENTE RECEBIDO',a.expressao,pend(a.valor),i.id+'.trilha.trilha.'+k+'.fator','Identificador exclusivo; fator anterior ao limite de 0 a 1']);
   auditoria.push([key+'.peso','PESO','peso',z.peso,'rubrica R31','']);
   auditoria.push([key+'.pontos','PONTUAÇÃO','pontos',pend(z.pontos),i.id+'.trilha.trilha.'+k+'.pontos','Valor efetivamente atribuído; sem arredondar o componente']);
   for(const [path,value] of folhas(a.insumos))if(path)auditoria.push([key+'.entrada.'+path,'INSUMO DIRETO REGISTRADO',path,value,i.id+'.trilha.trilha.'+k+'.auditoriaEntrada.insumos.'+path,'Dados capturados no cálculo; não constituem rastreamento de todas as dependências transitivas']);
   const ids=new Set();const localizar=v=>{if(typeof v==='string'&&escolhasPorId.has(v))ids.add(v);else if(v&&typeof v==='object')Object.values(v).forEach(localizar);};
   localizar(a.insumos);
   for(const path of refs[i.id]?.[k]??[]){const valor=path.split('.').reduce((v,n)=>v?.[n],ev);if(valor===undefined)continue;localizar(valor);auditoria.push([key+'.evidencia.'+path,'EVIDÊNCIA RELACIONADA',path,typeof valor==='object'?'Consultar trilha detalhada':pend(valor),i.id+'.trilha.evidencias.'+path,'Referência contextual; não implica uso direto na fórmula']);}
   // Para equilíbrio observado, as decisões do mês são contexto, não entradas da função.
   if(id==='planejamento.futuro.equilibrio_observado')for(const x of d.escolhas)ids.add(x.id);
   for(const eid of ids){const x=escolhasPorId.get(eid),q=x.detalhes??{},prefixo='Mês '+x.mes+' / Escolha.'+eid+'.detalhes';const contexto=id==='planejamento.futuro.equilibrio_observado';
    auditoria.push([key+'.escolha.'+eid,contexto?'ESCOLHA DO MÊS — CONTEXTO':'ESCOLHA VINCULADA POR ID',eid,q.opcao??q.alternativa??q.contasEssenciais??q.decisao??x.tipo,prefixo,'Vínculo documental, não prova causal; opções disponíveis e detalhes integrais na aba do mês']);
    for(const nome of ['alternativaEscolhida','opcao','alternativa','decisao','contasEssenciais','formaPagamento','finalidadeGasto','justificativaGasto','contextoPromocao','objetivo','reserva','gastoAdicional','desembolsoAdicional','pagamentoAtraso','valor','saldoNegociado','saldoAntes','saldoDepois','custo','acrescimo','preco','liquido','aceitou','renegociou'])if(Object.hasOwn(q,nome)&&q[nome]!==undefined){for(const [path,value] of folhas(q[nome],nome))auditoria.push([key+'.escolha.'+eid+'.'+path,'VALOR OU OPÇÃO REGISTRADA',path,value,prefixo+'.'+path,'Dado original da escolha; não confundir com fator usado']);}
   }
  }
 }
 const evidencias=p.independente.itens.flatMap(i=>folhas(i.candidato??{},i.id+'.trilha'));
 return '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'+d.meses.map(h=>sheet('Mês '+h.mes,[['Campo','Valor'],...folhas(h),...d.escolhas.filter(e=>e.mes===h.mes).flatMap(e=>folhas(e,'Escolha.'+e.id)),...d.movimentosReserva.filter(e=>e.mes===h.mes).flatMap(e=>folhas(e,'Reserva.'+e.id))])).join('')+sheet('Avaliação final',[['Status',p.status],['Versão da rubrica',independente.versaoRubrica],['Revisão do motor',independente.revisaoMotor??'R37 ou anterior'],['Revisão da auditoria','R90 — rastreabilidade dos 45 componentes'],['Validação pedagógica','Versão definitiva R92 — aceite de uso no jogo; não constitui validação científica universal'],['Critério / componente','Máximo','Pontos','Estado','Fator','Fórmula','Fonte do peso','Diagnóstico arredondado','Referência da evidência','Justificativa de leitura','Caminhos específicos da evidência','Observabilidade (escopo limitado)'],...notas,...dimensoes,['SOMA CALCULADA',1000,resumo.soma??'pendente'],['TOTAL OFICIAL',1000,resumo.oficial??'pendente'],['TOTAL LEGADO EXPERIMENTAL',1000,p.total??'indisponível'],...auditoria,['TRILHAS DETALHADAS (DADOS E EVIDÊNCIAS)'],['Campo','Valor'],...evidencias])+'</Workbook>'}
 function baixar(nome,conteudo,tipo){const u=URL.createObjectURL(new Blob([conteudo],{type:tipo}));const a=document.createElement('a');a.href=u;a.download=nome;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 return {registrar,validar,avaliar,reprocessar,resumoCandidato,pendencias,xml,baixar,matriz:()=>clone({pesos:PESOS,rotulos:SUBROTULOS,componentes:COMPONENTES_APROVADOS_V120})};
})();
