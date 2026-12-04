'use strict';
// Rubrica R31 homologada para uso no jogo; evidência insuficiente continua sem nota.
const MotorIndependente=(()=>{
 const dinheiro=(v)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0||Math.abs(v*100-Math.round(v*100))>1e-6)throw Error('Valor monetário inválido');return Math.round(v*100)};
 function validar(d){
  if(d?.formato!=='jogo-extra-v1'||!Array.isArray(d.meses)||d.meses.length!==6||!Array.isArray(d.escolhas)||!Array.isArray(d.movimentosReserva))throw Error('Registro incompleto');
  const ids=new Map(),movIds=new Set();
  for(const e of d.escolhas){if(!e.id||ids.has(e.id)||!Number.isInteger(e.mes)||e.mes<1||e.mes>6)throw Error('Escolha inválida ou duplicada');ids.set(e.id,e)}
  let saldo=0;
  for(let i=0;i<6;i++){
   const h=d.meses[i],m=i+1;if(h.mes!==m)throw Error('Ordem mensal inválida');
   for(const k of ['rendaMes','despesasMes','reserva','meta','metaValor','novas','dividas','parcelaProxima','essenciaisNaoPagas'])dinheiro(h[k]);
   if(typeof h.margemMes!=='number'||!Number.isFinite(h.margemMes)||Math.abs(h.margemMes*100-Math.round(h.margemMes*100))>1e-6||dinheiro(h.rendaMes)-dinheiro(h.despesasMes)!==Math.round(h.margemMes*100)||typeof h.deficit!=='boolean')throw Error('Fechamento inconsistente');
   const esperadas=d.escolhas.filter(e=>e.mes===m).map(e=>e.id).sort();
   if(!Array.isArray(h.escolhasIds)||JSON.stringify([...h.escolhasIds].sort())!==JSON.stringify(esperadas))throw Error('Vínculos mensais inconsistentes');
   if(d.escolhas.filter(e=>e.mes===m&&e.tipo==='orcamento').length!==1)throw Error('Orçamento mensal ausente ou duplicado');
   for(const r of d.movimentosReserva.filter(r=>r.mes===m)){
    if(!r.id||movIds.has(r.id)||!ids.has(r.escolhaId)||ids.get(r.escolhaId).mes!==m)throw Error('Movimento de reserva sem vínculo único');movIds.add(r.id);
    if(dinheiro(r.saldoAntes)!==saldo||!['aporte','uso'].includes(r.tipo))throw Error('Continuidade da reserva inválida');
    saldo+=(r.tipo==='aporte'?1:-1)*dinheiro(r.valor);if(saldo<0||dinheiro(r.saldoDepois)!==saldo)throw Error('Movimento de reserva inconsistente');
   }
   if(dinheiro(h.reserva)!==saldo)throw Error('Reserva não conciliada no mês '+m);
  }
  if(movIds.size!==d.movimentosReserva.length)throw Error('Movimento fora do período');
  if(d.movimentosReserva.some((v,i)=>i>0&&v.mes<d.movimentosReserva[i-1].mes))throw Error('Movimentos fora da ordem cronológica');
  const final=d.estadoFinal;
  if(!final||['reserva','meta','livre','metaValor'].some(k=>typeof final[k]!=='number'||!Number.isFinite(final[k])||!Number.isFinite(d.meses[5][k])||Math.abs(final[k]*100-Math.round(final[k]*100))>1e-6||Math.round(final[k]*100)!==Math.round(d.meses[5][k]*100)))throw Error('Estado final divergente');
  for(const h of d.meses){
   dinheiro(h.dividaEssencial); dinheiro(h.parcelasMes);
   if(!Array.isArray(h.obrigacoesPendentesFechamento)||!Array.isArray(h.parcelasBaixadasMes))throw Error('Obrigações não documentadas');
   const vencimentos=h.obrigacoesPendentesFechamento.flatMap(o=>{dinheiro(o.valor);if(!Array.isArray(o.pendentes)||o.pendentes.some(m=>!Number.isInteger(m)||m<=h.mes)||new Set(o.pendentes).size!==o.pendentes.length)throw Error('Vencimentos inválidos');return o.pendentes.map(m=>({m,valor:o.valor}))});
   if(vencimentos.reduce((a,o)=>a+dinheiro(o.valor),0)+dinheiro(h.dividaEssencial)!==dinheiro(h.dividas))throw Error('Dívida não conciliada');
   if(vencimentos.filter(o=>o.m===h.mes+1).reduce((a,o)=>a+dinheiro(o.valor),0)!==dinheiro(h.parcelaProxima))throw Error('Parcela futura divergente');
  }
  return true;
 }
 // R7: formulas novas, sem notas ou classificações legadas. Null = evidência insuficiente.
 const clip=x=>Math.max(0,Math.min(1,x));
 // R58: função pura para testar o esforço acumulado de encargos agendados.
 function avaliarEsforcoEncargos(esforcoEncargos){
  const encargosPorMes=[...new Set(esforcoEncargos.flatMap(v=>v.meses||[]))].sort((a,b)=>a-b).map(m=>{
   const ativos=esforcoEncargos.filter(v=>v.meses?.includes(m));
   const onerosos=ativos.filter(v=>v.encargo>0);
   const encargo=ativos.reduce((t,v)=>t+v.encargo/v.meses.length,0);
   const margem=Math.min(...(onerosos.length?onerosos:ativos).map(v=>v.margem));
   return {mes:m,encargo,margem,origens:ativos.map(v=>v.id)};
  });
  const mesesComEncargos=encargosPorMes.filter(v=>v.encargo>0);
  const fator=esforcoEncargos.some(v=>v.fator===null)?null:clip(1-mesesComEncargos.reduce((s,v)=>s+(v.margem===0?1:v.encargo/v.margem),0));
  return {encargosPorMes,mesesComEncargos,fator};
 }
 // R60: preservar a perda relativa original por origem, acumular sem diluição.
 // O limite de uma unidade de perda acumulada é uma escala candidata.
 function avaliarCustoRelativoDividas(origens){
  if(!Array.isArray(origens)||origens.some(o=>!o||![o.principal,o.total,o.encargo].every(Number.isFinite)||o.principal<=0||o.total<=0||o.encargo<0||Math.abs(o.total-o.principal-o.encargo)>.005))return {fator:null,perdaAcumulada:null,estado:'evidencia_insuficiente'};
  const perdaAcumulada=origens.reduce((s,o)=>s+o.encargo/o.total,0);
  return {fator:clip(1-perdaAcumulada),perdaAcumulada,estado:origens.some(o=>o.encargo>0)?'encargos_observados':origens.length?'sem_encargos':'sem_origem_neutra'};
 }
 // R61: acumular perdas comparativas por escolha, sem diluição por principal.
 function avaliarCustoComparativoCredito(origens){
  if(!Array.isArray(origens)||origens.some(o=>!o||!Number.isFinite(o.custo)||o.custo<0||o.custo>1))return {fator:null,perdaAcumulada:null,estado:'evidencia_insuficiente'};
  const perdaAcumulada=origens.reduce((s,o)=>s+(1-o.custo),0);
  return {fator:clip(1-perdaAcumulada),perdaAcumulada,estado:origens.length?'comparacao_observada':'sem_oportunidade_fora_dos_imprevistos'};
 }
 const media=a=>a.some(x=>x===null||!Number.isFinite(x))?null:a.length?a.reduce((s,x)=>s+x,0)/a.length:1;
 const razao=(a,b)=>b>0?clip(a/b):a>=0?1:0;
 function avaliarCoberturaMargem(disponivel,valor){return [disponivel,valor].every(v=>Number.isFinite(v)&&v>=0)?razao(disponivel,valor):null;}
 // R71: 24 pontos pela trajetória e 6 pelo fechamento, sem pontuar saldos não conciliados.
 function avaliarRecuperacaoEquilibrio(meses,final){
  const valido=v=>Number.isFinite(v)&&v>=0&&v<=1;
  if(!Array.isArray(meses)||meses.length!==6||meses.some((m,i)=>!m||m.mes!==i+1||!['regularizacao','estabilidade','cobertura'].every(k=>valido(m[k])))||!final||!['contas','deficit','parcelas','reserva','objetivo'].every(k=>valido(final[k])))return {fator:null,pontos:null,meses,final,estado:'evidencia_insuficiente'};
  const trajetoria=Object.fromEntries(['regularizacao','estabilidade','cobertura'].map(k=>[k,8*media(meses.map(m=>m[k]))]));
  const fechamento={contas:final.contas,deficit:final.deficit,parcelas:final.parcelas,reserva:1.5*final.reserva,objetivo:1.5*final.objetivo};
  const pontosTrajetoria=Object.values(trajetoria).reduce((a,b)=>a+b,0),pontosFinal=Object.values(fechamento).reduce((a,b)=>a+b,0),pontos=pontosTrajetoria+pontosFinal;
  return {fator:pontos/30,pontos,meses,final,trajetoria,fechamento,pontosTrajetoria,pontosFinal,estado:'observado'};
 }
 // R68: avaliar alocação concorrente, não a mera existência de atraso.
 function avaliarConflitoPrioridades(pendente,regularizado,gastoOpcional){
  if(![pendente,regularizado,gastoOpcional].every(v=>Number.isFinite(v)&&v>=0))return null;
  const conflito=Math.min(dinheiro(pendente),dinheiro(gastoOpcional));
  return conflito?dinheiro(regularizado)/(dinheiro(regularizado)+conflito):1;
 }
 // R69: adequação contextual, distinta da tabela fixa de consequências R66.
 function avaliarAdequacaoImprevisto(mes,modo,resposta,opcoes,id,base){
  const pesos={1:12,3:16,5:12},peso=pesos[mes];
  const falha=()=>({peso:peso??null,fator:null,motivo:'evidência contextual insuficiente'});
  if(!peso||!Array.isArray(opcoes)||!opcoes.length||new Set(opcoes.map(a=>a.id)).size!==opcoes.length||opcoes.some(a=>!Number.isFinite(a.cobertura)||a.cobertura<0||a.cobertura>1||!Number.isFinite(a.creditoAutomatico)||a.creditoAutomatico<0))return falha();
  const escolhida=opcoes.find(a=>a.id===id);if(!escolhida||escolhida.modo!==modo)return falha();
  const imediatas=opcoes.filter(a=>a.modo==='imediata');if(!imediatas.length)return falha();
  const viaveis=imediatas.filter(a=>a.cobertura===1),viavel=viaveis.length>0;
  let fator,motivo,evitavel=0;
  if(modo==='imediata'){
   if(!Number.isFinite(base)||base<=0)return falha();
   evitavel=viavel?Math.max(0,escolhida.creditoAutomatico-Math.min(...viaveis.map(a=>a.creditoAutomatico))):0;
   fator=Math.min(escolhida.cobertura,clip(1-evitavel/base));
   motivo='cobertura proporcional da solução e crédito emergencial evitável, sem somar descontos';
  }else if(mes===1&&modo==='adiada'){fator=viavel?.5:1;motivo='adiamento do carro evitável ou necessário conforme alternativas imediatas';}
  else if(mes===3&&modo==='temporaria'&&['disponivel_sem_custo','sem_solucao'].includes(resposta)){fator=resposta==='disponivel_sem_custo'?1:viavel?0:.5;motivo='solução temporária declarada ou ausência de solução conforme viabilidade';}
  else if(mes===5&&modo==='adiada'){fator=viavel?0:.5;motivo='atraso de energia evitável ou sem atendimento imediato sustentável';}
  else return falha();
  return {peso,fator,pontos:peso*fator,atendimentoViavel:viavel,evitavel,escolhida:id,motivo};
 }
 // R70: normalizar exclusivamente o custo adicional evitável na faixa do catálogo.
 function avaliarCustoImprevisto(mes,modo,resposta,opcoes,id){
  const peso={1:6,3:8,5:6}[mes], teto={1:280,3:570,5:84}[mes];
  const falha=()=>({peso:peso??null,fator:null,motivo:'evidência de custo insuficiente'});
  if(!peso||!Array.isArray(opcoes)||!opcoes.length||new Set(opcoes.map(a=>a.id)).size!==opcoes.length||opcoes.some(a=>!Number.isFinite(a.custo)||a.custo<0||a.custo>teto+.005||!Number.isFinite(a.cobertura)||a.cobertura<0||a.cobertura>1))return falha();
  const escolhida=opcoes.find(a=>a.id===id);if(!escolhida||escolhida.modo!==modo)return falha();
  const neutro=motivo=>({peso,fator:1,pontos:peso,custoEscolhido:escolhida.custo,menorViavel:null,teto,evitavel:0,estado:'neutro',motivo});
  if(mes===1&&modo==='adiada')return neutro('adiamento do carro sem encargo contratual; atendimento imediato não equivalente');
  if(mes===3&&modo==='temporaria')return ['disponivel_sem_custo','sem_solucao'].includes(resposta)?neutro('sem operação comparável; não comprova reparo'):falha();
  if(modo!=='imediata'&&!(mes===5&&modo==='adiada'))return falha();
  const viaveis=opcoes.filter(a=>a.modo==='imediata'&&a.cobertura===1);
  if(!viaveis.length)return neutro('nenhuma alternativa imediata sustentável demonstrada');
  const menorViavel=Math.min(...viaveis.map(a=>a.custo));
  const evitavel=Math.max(0,dinheiro(escolhida.custo)-dinheiro(menorViavel))/100;
  const faixa=Math.max(0,dinheiro(teto)-dinheiro(menorViavel))/100;
  const fator=faixa?clip(1-evitavel/faixa):1;
  return {peso,fator,pontos:peso*fator,custoEscolhido:escolhida.custo,menorViavel,teto,evitavel,faixa,estado:evitavel?'custo_evitavel':'sem_custo_evitavel',motivo:'perda proporcional ao custo adicional evitável na faixa entre menor custo viável e teto catalogado'};
 }
 const sim=x=>x?1:0;
 // R34: promoção é circunstância do preço; a seleção explícita esclarece o motivo.
 // Reutiliza as três classificações homologadas, sem presumir dados de registros antigos.
 function motivoEfetivoGasto(d){
  if(d.justificativaGasto!=='promocao')return d.justificativaGasto;
  const f=d.finalidadeGasto,p=d.contextoPromocao;
  if(!['necessidade','estudo','opcional'].includes(f))return null;
  if(p==='impulso')return 'impulso';
  if(p!=='planejada'&&p!=='necessaria')return null;
  if(p==='necessaria'&&f==='opcional')return null;
  return {necessidade:'necessidade_familia',estudo:'estudo_trabalho',opcional:'lazer'}[f];
 }
 function calcular(h,e,r){
  const u=h[5], orc=e.filter(x=>x.tipo==='orcamento').sort((a,b)=>a.mes-b.mes), ev=e.filter(x=>x.tipo==='acontecimento'), ops=e.flatMap(x=>(x.detalhes?.operacoesCredito||[]).map(o=>({...o,escolha:x})));
  // O contador original é acumulado, não mensal. Um atraso antigo não é um novo atraso.
  const contasMes=h.map((m,i)=>{const delta=m.essenciaisNaoPagas-(i?h[i-1].essenciaisNaoPagas:0);const escolhas=e.filter(x=>x.mes===m.mes&&x.tipo==='contas-essenciais');return Number.isInteger(delta)&&delta>=0&&escolhas.length===([1,3].includes(m.mes)?1:0)&&escolhas.every(x=>['pagar','adiar'].includes(x.detalhes?.decisao))&&delta===escolhas.filter(x=>x.detalhes.decisao==='adiar').length?delta:null;});
  // R22: regularidade calculada após conciliação dos fatos financeiros.
  const margem=h.map(x=>sim(!x.deficit&&x.livre>=0));
  // R9: reconstrução da agenda no instante da escolha, sem notas legadas.
  const agendaAntes=(x)=>{
   const c=x.detalhes?.contextoNoMomento||x.contextoAntes;
   if(!c||![c.dividas,c.parcelaProxima,c.parcelaAtual,c.renda,c.despesas].every(v=>Number.isFinite(v)&&v>=0))return null;
   // O fechamento anterior inclui vencimentos do mês atual. O contexto informa quais ainda existem.
   const anterior=h[x.mes-2]?.obrigacoesPendentesFechamento||[];
   let agenda=anterior.flatMap(o=>o.pendentes.filter(m=>m>x.mes).map(m=>({mes:m,valor:o.valor})));
   if(Array.isArray(c.agendaFutura)){agenda=c.agendaFutura.map(v=>({mes:v.mes,valor:v.valor}));}else{
   for(const p of e.filter(p=>p.mes===x.mes&&e.indexOf(p)<e.indexOf(x))){
    if(p.tipo==='renegociacao-essenciais'||p.tipo==='resolucao-deficit')return null; // agenda não completa nesses fluxos
    for(const o of p.detalhes?.operacoesCredito||[]){if(!Array.isArray(o.vencimentos))return null;agenda.push(...o.vencimentos.filter(v=>v.mes>x.mes));}
    const f=p.detalhes?.futura;if(f&&f.mes>x.mes)agenda.push(f);
   }
   }
   if(agenda.some(v=>!Number.isInteger(v.mes)||v.mes<=x.mes||!Number.isFinite(v.valor)||v.valor<0))return null;
   const soma=a=>a.reduce((t,v)=>t+dinheiro(v.valor),0);
   // Não inferir ausência de dívida essencial, nem aceitar agenda incompleta.
   const atraso=Number.isFinite(c.atrasos)&&c.atrasos>=0?dinheiro(c.atrasos):c.atrasos===undefined?0:null;
   if(atraso===null||(x.tipo==='renegociacao-essenciais'&&atraso!==dinheiro(x.detalhes.saldoNegociado)))return null;
   if(soma(agenda)+dinheiro(c.parcelaAtual)+atraso!==dinheiro(c.dividas)||soma(agenda.filter(v=>v.mes===x.mes+1))!==dinheiro(c.parcelaProxima))return null;
   return agenda;
  };
  const capacidadeOperacao=(x,vs,trilha)=>{
   const a=agendaAntes(x), c=x.detalhes?.contextoNoMomento||x.contextoAntes;
   if(!a||!Array.isArray(vs)||!vs.length||vs.some(v=>!Number.isInteger(v.mes)||v.mes<=x.mes||!Number.isFinite(v.valor)||v.valor<=0))return null;
   return media([...new Set(vs.map(v=>v.mes))].map(m=>{
    const anteriores=a.filter(v=>v.mes===m).reduce((t,v)=>t+v.valor,0), novas=vs.filter(v=>v.mes===m).reduce((t,v)=>t+v.valor,0);
    const disponivel=Math.max(0,c.renda-c.despesas-anteriores), fator=razao(disponivel,novas);
    if(trilha)trilha.push({mesVencimento:m,escolhaId:x.id,renda:c.renda,despesas:c.despesas,parcelasAnteriores:anteriores,novasParcelas:novas,margemDisponivel:disponivel,fator});
    return fator;
   }));
  };
  const iguaisCent=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.005;
  const auditarDeficit=x=>{
   const d=x.detalhes,c=d.contextoNoMomento||x.contextoAntes, f=d.valorOriginal;
   const contratos=ops.filter(o=>o.escolha.id===x.id),usosDef=r.filter(v=>v.escolhaId===x.id&&v.tipo==='uso');
   const falha=motivo=>({fator:null,motivo});
   if(!c||![c.renda,c.despesas,c.livre,c.parcelaAtual,c.reserva,f].every(Number.isFinite)||f<=0||!iguaisCent(f,Math.max(0,c.despesas+c.parcelaAtual-c.renda-c.livre))||!iguaisCent(c.reserva,d.reservaDisponivel)||d.alternativa!==d.alternativaEscolhida||!Array.isArray(d.alternativasDisponiveis))return falha('déficit original ou contexto divergente');
   const ids=['adiar','renegociar',...(c.reserva>=f?['recursos']:[])];
   if(d.alternativasDisponiveis.length!==ids.length||!ids.every(id=>d.alternativasDisponiveis.some(a=>a.id===id))||!ids.includes(d.alternativa))return falha('opções do déficit divergentes');
   if(d.alternativa==='recursos')return contratos.length===0&&usosDef.length===1&&iguaisCent(usosDef[0].valor,f)&&iguaisCent(usosDef[0].saldoAntes,c.reserva)&&usosDef[0].origem==='cobertura-deficit'?{fator:1,conciliado:true,motivo:'uso da reserva comprovado'}:falha('uso de reserva não comprovado');
   const total=Math.round(f*(d.alternativa==='adiar'?105:104))/100;
   const cents=dinheiro(total),vs=d.alternativa==='adiar'?[total]:[Math.ceil(cents/2)/100,Math.floor(cents/2)/100].filter(v=>v>0);
   const co=contratos[0];if(usosDef.length||contratos.length!==1||!iguaisCent(co.principal,f)||!iguaisCent(co.total,total)||!iguaisCent(co.encargo,total-f)||!Array.isArray(co.vencimentos)||co.vencimentos.length!==vs.length||!vs.every((v,i)=>co.vencimentos.some(w=>w.mes===x.mes+i+1&&iguaisCent(w.valor,v))))return falha('contrato de déficit divergente');
   const cap=capacidadeOperacao(x,co.vencimentos);
   return {fator:cap,conciliado:true,motivo:'cobertura prevista da solução contratada; não penaliza a existência do déficit nesta decisão',capacidade:cap};
  };
  const deficitAuditado=e.filter(x=>x.tipo==='resolucao-deficit').map(x=>({id:x.id,mes:x.mes,...auditarDeficit(x)}));
  // Ajuste contábil comprovado, não renda nova. Exigir resolução anterior e mesmo contexto.
  const ajusteOrcamento=x=>{
   const rs=e.filter(v=>v.mes===x.mes&&v.tipo==='resolucao-deficit');
   if(!h[x.mes-1].deficit)return rs.length?null:0;
   if(rs.length!==1||e.indexOf(rs[0])>=e.indexOf(x)||!deficitAuditado.find(v=>v.id===rs[0].id)?.conciliado)return null;
   const c=x.contextoAntes,z=rs[0].contextoAntes;
   if(!c||!z||!['renda','despesas','livre','parcelaAtual'].every(k=>iguaisCent(c[k],z[k])))return null;
   return rs[0].detalhes.valorOriginal;
  };
  const capacidade=ops.map(o=>capacidadeOperacao(o.escolha,o.vencimentos));
  // R10: toda obrigação com vencimento explícito, não só contratos de crédito.
  const vencCredito=ops.flatMap(o=>(o.vencimentos||[]).map(v=>({...v,id:o.escolha.id,tipo:'credito'})));
  const vencFuturo=e.filter(x=>x.detalhes?.futura).map(x=>({...x.detalhes.futura,id:x.id,tipo:'adiamento'}));
  const agendaContratada=[...vencCredito,...vencFuturo];
  const chave=v=>`${v.id}:${v.mes}:${dinheiro(v.valor)}`;
  const agendaCompleta=ops.every(o=>Array.isArray(o.vencimentos)&&o.vencimentos.length>0&&o.vencimentos.every(v=>Number.isFinite(v.valor)&&v.valor>0)&&Number.isFinite(o.total)&&Math.round(o.total*100)===o.vencimentos.reduce((t,v)=>t+Math.round(v.valor*100),0))&&agendaContratada.every(v=>Number.isInteger(v.mes)&&v.mes>e.find(x=>x.id===v.id).mes&&Number.isFinite(v.valor)&&v.valor>0)&&new Set(agendaContratada.map(chave)).size===agendaContratada.length;
  const venc=agendaContratada.filter(v=>v.mes<=6);
  const auditarVencimento=v=>{const m=h[v.mes-1], anterior=h[v.mes-2], o=orc.find(x=>x.mes===v.mes), c=o?.contextoAntes;
   const falha=motivo=>({...v,fator:null,motivo});
   if(!anterior||!c||!Array.isArray(c.obrigacoesAtuais))return falha('sem evidência de quitação com recursos próprios');
   const iguais=(a)=>a.filter(b=>b.origemEscolhaId===v.id&&dinheiro(b.valor)===dinheiro(v.valor));
   const agenda=iguais(anterior.obrigacoesPendentesFechamento).filter(b=>b.pendentes.includes(v.mes));
   const baixas=iguais(m.parcelasBaixadasMes), contexto=iguais(c.obrigacoesAtuais);
   const soma=a=>a.reduce((t,b)=>t+dinheiro(b.valor),0);
   if(agenda.length!==1||contexto.length!==1||baixas.length!==1||soma(m.parcelasBaixadasMes)!==dinheiro(m.parcelasMes)||soma(c.obrigacoesAtuais)!==dinheiro(m.parcelasMes)||m.obrigacoesPendentesFechamento.some(b=>b.origemEscolhaId===v.id&&b.pendentes.includes(v.mes)))return falha('agenda, baixa ou contexto divergente');
   if(m.deficit)return {...v,fator:null,baixaConciliada:true,motivo:'baixa confirmada; fonte de cobertura do déficit ainda precisa ser conciliada'};
   const d=o.detalhes, disponivel=c.renda-c.despesas+c.livre-c.parcelaAtual;
   if(![disponivel,d.objetivo,d.reserva,d.desembolsoAdicional,d.pagamentoAtraso].every(Number.isFinite)||disponivel+0.005<d.objetivo+d.reserva+d.desembolsoAdicional+d.pagamentoAtraso)return falha('recursos insuficientes ou alocações ausentes');
   return {...v,fator:1,baixaConciliada:true,motivo:'agenda, baixa e disponibilidade conciliadas'};
  };
  const vencAuditados=agendaCompleta?venc.map(auditarVencimento):[];
  // Não premiar agenda vazia quando o fechamento anterior contém obrigação não inventariada.
  const chaveBaixa=(o,m)=>chave({id:o.origemEscolhaId,mes:m,valor:o.valor});
  const todasObrigacoes=agendaCompleta&&agendaContratada.every(v=>{const origem=e.find(x=>x.id===v.id);return h[origem.mes-1].obrigacoesPendentesFechamento.some(o=>o.origemEscolhaId===v.id&&o.pendentes.includes(v.mes)&&dinheiro(o.valor)===dinheiro(v.valor));})&&h.every(m=>m.obrigacoesPendentesFechamento.every(o=>o.pendentes.every(n=>agendaContratada.some(v=>chave(v)===chaveBaixa(o,n))))&&m.parcelasBaixadasMes.every(o=>venc.some(v=>chave(v)===chaveBaixa(o,m.mes))));
  const baixaContratual=v=>{
   if(!v?.baixaConciliada)return null;
   if(v.fator===1)return 1;
   const m=h[v.mes-1],o=orc.find(x=>x.mes===v.mes);
   return m.deficit&&o&&ajusteOrcamento(o)!==null?1:null;
  };
  const continuidadeContratual=todasObrigacoes?media(vencAuditados.map(baixaContratual)):null;
  const cumprimento=todasObrigacoes?vencAuditados.filter(v=>v.tipo==='credito').map(v=>v.fator):[null];
  const cumprimentoGeral=todasObrigacoes?media(vencAuditados.map(v=>v.fator)):null;
  const futuro=()=>{const a=u.obrigacoesPendentesFechamento.flatMap(o=>o.pendentes.map(m=>({m,valor:o.valor})));const base=u.rendaMes-u.despesasMes;return media([...new Set(a.map(x=>x.m))].map(m=>razao(Math.max(0,base),a.filter(x=>x.m===m).reduce((s,x)=>s+x.valor,0))))};
  // A projeção de parcelas é independente do atraso vencido, avaliado na liquidez.
  const proj=todasObrigacoes?futuro():null;
  // R22: evolução calculada após conciliação dos fatos financeiros.
  const aportes=r.filter(x=>x.tipo==='aporte'), usos=r.filter(x=>x.tipo==='uso');
  // R20: conciliar o aporte declarado com o estoque da meta e de novos objetivos.
  // A mecânica atual conserva a meta original; não inferir troca ou aporte de um saldo isolado.
  const valorMonetario=v=>Number.isFinite(v)&&v>=0&&Math.abs(v*100-Math.round(v*100))<1e-6;
  const trilhaMeta=h.map((m,i)=>{
   const x=orc[i], c=x.contextoAntes, a=x.detalhes?.objetivo, anterior=i?h[i-1].meta:0, novasAntes=i?h[i-1].novas:0;
   const valido=[a,c?.meta,c?.metaValor,m.meta,m.novas,m.metaValor].every(valorMonetario)&&m.metaValor>0&&iguaisCent(m.metaValor,h[0].metaValor)&&iguaisCent(c.metaValor,m.metaValor)&&iguaisCent(c.meta,anterior);
   const paraMeta=valido?Math.min(dinheiro(a),Math.max(0,dinheiro(m.metaValor)-dinheiro(anterior))):null;
   const conciliado=valido&&dinheiro(m.meta)===dinheiro(anterior)+paraMeta&&dinheiro(m.novas)===dinheiro(novasAntes)+dinheiro(a)-paraMeta;
   return {mes:m.mes,escolhaId:x.id,aporte:a,paraMeta:paraMeta===null?null:paraMeta/100,conciliado};
  });
  const metaConciliada=trilhaMeta.every(v=>v.conciliado);
  const meta=metaConciliada?razao(u.meta,u.metaValor):null;
  const aporteMeta=metaConciliada?media(h.map((x,i)=>sim(!x.deficit&&(x.meta>=x.metaValor||x.meta>(i?h[i-1].meta:0))))):null;
  // R35: verificar fonte da viagem nova, sem reinterpretar registros históricos.
  const pagamentoViagemConciliado=(x)=>{
   const d=x?.detalhes,c=d?.contextoNoMomento||x?.contextoAntes,p=d?.pagamentoViagem;
   if(!p||p.politica!=='caixa-primeiro-r35'||x.mes!==6||!c||![c.livre,c.reserva,p.livre,p.reserva,p.credito].every(valorMonetario))return false;
   const preco=x.tipo==='viagem'&&d.participou===true?(d.desconto===true?280:d.desconto===false?350:NaN):x.tipo==='acontecimento'&&d.evento==='Uma viagem escolar especial'&&d.opcao==='pagar'?350:NaN;
   if(!iguaisCent(preco,x.tipo==='viagem'?d.preco:d.custo))return false;
   const livre=Math.min(c.livre,preco),reserva=Math.min(c.reserva,preco-livre),credito=preco-livre-reserva;
   const movimentos=usos.filter(v=>v.escolhaId===x.id),m=h[5];
   return iguaisCent(p.livre,livre)&&iguaisCent(p.reserva,reserva)&&iguaisCent(p.credito,credito)&&p.autorizouReserva===(reserva>0)&&iguaisCent(d.creditoEmergencial?.principal??0,credito)&&(x.tipo!=='viagem'||credito<.005)&&movimentos.length===(reserva>0?1:0)&&movimentos.every(v=>v.origem==='pagamento-acontecimento'&&iguaisCent(v.valor,reserva)&&iguaisCent(v.saldoAntes,c.reserva))&&iguaisCent(m.livre,c.livre-livre)&&iguaisCent(m.reserva,c.reserva-reserva);
  };
  // R9: a retirada não é erro automático. Classificação restrita ao que o enunciado comprova.
  const usoLegitimo=(v)=>{
   const x=e.find(x=>x.id===v.escolhaId),d=x?.detalhes,c=d?.contextoNoMomento||x?.contextoAntes;
   if(x?.tipo==='resolucao-deficit'&&v.origem==='cobertura-deficit')return d.alternativa==='recursos'&&deficitAuditado.find(a=>a.id===x.id)?.conciliado?1:null;
   // Atividade educativa opcional: retirada autorizada e conciliada não é um imprevisto essencial.
   // Zero aqui significa que não conta como retirada legítima para o componente, não que a viagem seja um erro.
   if(d&&Object.hasOwn(d,'pagamentoViagem'))return pagamentoViagemConciliado(x)?0:null;
   if(!x||v.origem!=='pagamento-acontecimento'||x.tipo!=='acontecimento'||!c||![c.livre,c.reserva,d.custo].every(Number.isFinite))return null;
   // Geladeira e energia têm necessidade explícita; carro e demais eventos dependem do contexto.
   const essencial=(x.mes===1&&d.evento==='Manutenção inesperada no carro da família'&&d.opcao==='consertar'&&iguaisCent(d.custo,250))||(x.mes===3&&d.evento==='A geladeira parou de funcionar'&&d.opcao==='reparar')||(x.mes===5&&d.evento==='A conta de luz veio mais alta'&&['pagar','reorganizar'].includes(d.opcao));
   if(!essencial)return null;
   const falta=Math.max(0,d.custo-Math.max(0,c.livre));
   const relacionados=usos.filter(a=>a.escolhaId===v.escolhaId);
   if(relacionados.length!==1||dinheiro(c.reserva)!==dinheiro(v.saldoAntes)||dinheiro(Math.min(falta,c.reserva))!==dinheiro(v.valor))return null;
   return 1;
  };
  const aporteConfirmado=v=>{const x=e.find(x=>x.id===v.escolhaId);return v.origem==='distribuicao-orcamento'&&x?.tipo==='orcamento'&&Number.isFinite(x.detalhes?.reserva)&&dinheiro(x.detalhes.reserva)===dinheiro(v.valor)&&aportes.filter(a=>a.escolhaId===v.escolhaId).length===1;};
  const aportesValidos=aportes.filter(aporteConfirmado);
  // Conferir também o sentido inverso: aporte declarado sem movimento não é ausência de poupança.
  const trilhaAportes=orc.map(x=>{const valor=x.detalhes?.reserva, movimentos=aportes.filter(a=>a.escolhaId===x.id);return {mes:x.mes,escolhaId:x.id,valor,conciliado:valorMonetario(valor)&&(valor===0?movimentos.length===0:movimentos.length===1&&aporteConfirmado(movimentos[0]))};});
  const aportesIncompletos=aportesValidos.length!==aportes.length||trilhaAportes.some(v=>!v.conciliado);
  const usosAuditados=usos.map(v=>({id:v.id,escolhaId:v.escolhaId,mes:v.mes,valor:v.valor,legitimo:usoLegitimo(v)}));
  // Cada aporte posterior recompõe primeiro a retirada mais antiga; não pode ser contado duas vezes.
  let aRepor=0, retirado=0, reposto=0;
  for(const v of r){if(v.tipo==='uso'){aRepor+=dinheiro(v.valor);retirado+=dinheiro(v.valor);}else if(v.tipo==='aporte'&&aporteConfirmado(v)&&!h[v.mes-1].deficit){const q=Math.min(aRepor,dinheiro(v.valor));aRepor-=q;reposto+=q;}}
  const recomposicao=aportesIncompletos||usosAuditados.some(v=>v.legitimo===null)?null:retirado?reposto/retirado:1;
  // R10: a compra adicional usa caixa acumulado e considera a forma de pagamento.
  // Contextos com adiamento essencial/ajuste de déficit exigem conciliação própria.
  const gastosAuditados=orc.map(x=>{
   const d=x.detalhes,c=x.contextoAntes, valor=d.gastoAdicional;
   const out={id:x.id,mes:x.mes,valor,formaPagamento:d.formaPagamento,finalidade:d.finalidadeGasto,justificativa:d.justificativaGasto,...(Object.hasOwn(d,"contextoPromocao")?{contextoPromocao:d.contextoPromocao,motivoEfetivo:motivoEfetivoGasto(d)}:{}),margem:null,necessidade:null,adequacao:null};
   if(!Number.isFinite(valor)||valor<0)return out;
   if(!valor)return {...out,margem:1,necessidade:1,adequacao:1,motivo:'sem gasto adicional'};
   if(!c||![c.renda,c.despesas,c.livre,c.parcelaAtual,d.pagamentoAtraso,d.desembolsoAdicional,d.objetivo,d.reserva].every(Number.isFinite)||!['habitual','adiar','pagar'].includes(d.contasEssenciais))return out;
   const ajuste=ajusteOrcamento(x);if(ajuste===null)return out;
   const caixaProprio=Math.max(0,c.renda-c.despesas+c.livre-c.parcelaAtual+ajuste-d.pagamentoAtraso);
   const caixa=caixaProprio+(d.contasEssenciais==='adiar'?c.despesas:0);
   const contratos=ops.filter(o=>o.escolha.id===x.id);
   if(contratos.some(o=>!Number.isFinite(o.principal)||o.principal<0)||d.desembolsoAdicional<0||d.pagamentoAtraso<0||d.objetivo<0||d.reserva<0)return out;
   const principal=contratos.reduce((t,o)=>t+o.principal,0);
   if(!Number.isFinite(principal)||dinheiro(d.desembolsoAdicional)+dinheiro(principal)!==dinheiro(valor)||d.desembolsoAdicional+d.objetivo+d.reserva>caixa+.005)return out;
   const cap=contratos.length?media(contratos.map(o=>capacidadeOperacao(x,o.vencimentos))):1;
   // Margem avalia desembolso imediato; adequação longitudinal inclui capacidade do crédito.
   out.margem=razao(caixaProprio,d.desembolsoAdicional);out.adequacao=cap===null?null:Math.min(out.margem,cap);
   // Finalidade declarada não basta para comprovar necessidade. Impulso é motivo explícito.
   if(motivoEfetivoGasto(d)==='impulso')out.necessidade=0;
   else if((d.finalidadeGasto==='necessidade'&&motivoEfetivoGasto(d)==='necessidade_familia')||(d.finalidadeGasto==='estudo'&&motivoEfetivoGasto(d)==='estudo_trabalho')||(d.finalidadeGasto==='opcional'&&motivoEfetivoGasto(d)==='lazer'))out.necessidade=1; // finalidade compatível; capacidade e desembolso em trilhas próprias
   out.caixa=caixa;out.caixaProprio=caixaProprio;out.ajusteDeficit=ajuste;out.capacidadeCredito=cap;return out;
  });
  // R10: quitação direta e acordo são movimentos distintos. Reconstruir por origem.
  const auditarAtrasos=()=>{
   const origens=new Map(), acordos=[], pagamentos=[], vistos=new Set(),mesesConciliados=[];let principal=0, juros=0, quitado=0;
   const falha=motivo=>({fator:null,principal:principal/100,juros:juros/100,quitado:quitado/100,acordos,pagamentos,mesesConciliados,motivo});
   for(const m of h){
    if(!Array.isArray(m.eventosFinanceirosMes)||!Array.isArray(m.desembolsosDocumentados)||!Array.isArray(m.origensDividasEssenciais))return falha('trilha de atrasos ausente');
    // Juros do início do mês: o motor arredonda por origem e ajusta a última ativa
    // para coincidir com o agregado. Exigir lançamento mesmo se estoque adulterado concordar.
    const saldos=[...origens].map(([id,saldo])=>({id,saldo,posterior:Math.round((saldo/100)*1.05*100)}));
    const agregado=Math.round((saldos.reduce((a,b)=>a+b.saldo,0)/100)*1.05*100);
    const ultima=saldos.filter(v=>v.posterior>0).at(-1);
    if(ultima)ultima.posterior+=agregado-saldos.reduce((a,b)=>a+b.posterior,0);
    const jurosEsperados=new Map(saldos.filter(v=>v.posterior>v.saldo).map(v=>[v.id,v]));
    const lancamentosJuros=m.eventosFinanceirosMes.filter(t=>t.tipo==='juros_divida_essencial');
    if(lancamentosJuros.length!==jurosEsperados.size||[...jurosEsperados].some(([id])=>lancamentosJuros.filter(t=>t.origemDividaId===id).length!==1))return falha('lançamentos mensais de juros ausentes ou duplicados');
    // Uma ação registrada exige o lançamento correspondente, também no sentido inverso.
    for(const [escolha,tipo] of [['pagamento-atraso','pagamento_parcial_ou_quitacao'],['renegociacao-essenciais','renegociacao_contas_essenciais']]){
     const xs=e.filter(x=>x.mes===m.mes&&x.tipo===escolha),ts=m.eventosFinanceirosMes.filter(t=>t.tipo===tipo);
     if(xs.length!==ts.length||xs.some(x=>ts.filter(t=>t.origemEscolhaId===x.id).length!==1))return falha('escolha de regularização sem lançamento único');
    }
    const novas=e.filter(x=>x.mes===m.mes&&x.tipo==='contas-essenciais'&&x.detalhes.decisao==='adiar');
    for(const x of novas){const o=m.origensDividasEssenciais.find(o=>o.escolhaId===x.id&&o.mesOrigem===m.mes);if(!o||origens.has(o.id)||dinheiro(o.valorInicial)!==dinheiro(x.detalhes.valor))return falha('origem de atraso divergente');const v=dinheiro(o.valorInicial);origens.set(o.id,v);principal+=v;}
    for(const t of m.eventosFinanceirosMes){
     if(!['juros_divida_essencial','pagamento_parcial_ou_quitacao','renegociacao_contas_essenciais'].includes(t.tipo))continue;
     if(!t.id||vistos.has(t.id)||t.mes!==m.mes)return falha('evento de atraso duplicado ou fora do mês');vistos.add(t.id);
     if(t.tipo==='juros_divida_essencial'){
      const saldo=origens.get(t.origemDividaId),esperado=jurosEsperados.get(t.origemDividaId);if(!esperado||saldo!==esperado.saldo||saldo!==dinheiro(t.saldoAnterior)||saldo+dinheiro(t.valor)!==dinheiro(t.saldoPosterior)||dinheiro(t.saldoPosterior)!==esperado.posterior)return falha('juros não conciliados');origens.set(t.origemDividaId,dinheiro(t.saldoPosterior));juros+=dinheiro(t.valor);continue;
     }
     const x=e.find(x=>x.id===t.origemEscolhaId&&x.mes===m.mes),o=orc.find(z=>z.id===x?.detalhes?.orcamentoEscolhaId&&z.mes===m.mes);
     if(!x||!o)return falha('escolha ou orçamento sem vínculo');
     const antes=[...origens.values()].reduce((a,b)=>a+b,0);
     const direto=t.tipo==='pagamento_parcial_ou_quitacao';
     const valor=dinheiro(direto?t.valor:t.saldoOriginal),aloc=direto?t.alocacoesOrigens:t.origensRenegociadas;
     if(!Array.isArray(aloc)||aloc.reduce((a,b)=>a+dinheiro(b.valor),0)!==valor||new Set(aloc.map(a=>a.origemDividaId)).size!==aloc.length)return falha('alocação divergente');
     if(direto){
      const desembolsos=m.desembolsosDocumentados.filter(v=>v.eventoId===t.id&&v.origemEscolhaId===x.id&&dinheiro(v.valor)===valor);
      const c=o.contextoAntes,d=o.detalhes,caixa=c?.renda-c?.despesas+c?.livre-c?.parcelaAtual;
      if(x.tipo!=='pagamento-atraso'||dinheiro(t.saldoAntes)!==antes||dinheiro(t.saldoDepois)!==antes-valor||dinheiro(x.detalhes.valor)!==valor||dinheiro(d.pagamentoAtraso)!==valor||desembolsos.length!==1||m.deficit||!Number.isFinite(caixa)||caixa+.005<d.pagamentoAtraso+d.desembolsoAdicional+d.reserva+d.objetivo)return falha('pagamento sem desembolso conciliado');
      quitado+=valor;pagamentos.push({id:x.id,valor:valor/100});
     }else{
      const v=agendaContratada.filter(v=>v.id===x.id),audit=vencAuditados.filter(v=>v.id===x.id);
      if(x.tipo!=='renegociacao-essenciais'||valor!==antes||dinheiro(t.novoTotal)!==valor||dinheiro(t.jurosNovos)!==0||!todasObrigacoes||v.reduce((a,b)=>a+dinheiro(b.valor),0)!==valor||audit.some(v=>baixaContratual(v)!==1))return falha('acordo ou vencimentos sem conciliação');
      // R80: baixa contratual conciliada não identifica a fonte individual da parcela.
      const pago=audit.filter(v=>baixaContratual(v)===1).reduce((a,b)=>a+dinheiro(b.valor),0);
      const propriaComprovada=audit.filter(v=>v.fator===1).reduce((a,b)=>a+dinheiro(b.valor),0);
      quitado+=pago;acordos.push({id:x.id,valor:valor/100,pago:pago/100,pendente:(valor-pago)/100,pagoContratual:pago/100,pagoComRecursosPropriosComprovado:propriaComprovada/100,pagoComFonteColetiva:(pago-propriaComprovada)/100});
     }
     for(const a of aloc){const saldo=origens.get(a.origemDividaId),v=dinheiro(a.valor);if(saldo===undefined||v>saldo)return falha('origem não conciliada');origens.set(a.origemDividaId,saldo-v);}
    }
    if([...origens.values()].reduce((a,b)=>a+b,0)!==dinheiro(m.dividaEssencial)||m.origensDividasEssenciais.length!==origens.size||m.origensDividasEssenciais.some(o=>origens.get(o.id)!==dinheiro(o.saldo)))return falha('saldo de atraso divergente');
    mesesConciliados.push(m.mes);
   }
   const total=principal+juros;return {fator:total?razao(quitado,total):1,principal:principal/100,juros:juros/100,quitado:quitado/100,acordos,pagamentos,mesesConciliados};
  };
  const atrasoAuditado=auditarAtrasos();
  const correcaoExperimental=()=>{
    if(atrasoAuditado.fator===null)return null;
    const total=dinheiro(atrasoAuditado.principal)+dinheiro(atrasoAuditado.juros);
    if(!total)return 1;
    const ids=new Set(atrasoAuditado.acordos.map(a=>a.id));
    let pago=atrasoAuditado.pagamentos.reduce((t,a)=>t+dinheiro(a.valor),0);
    for(const v of vencAuditados.filter(v=>ids.has(v.id))){
      if(baixaContratual(v)!==1)return null;
      const p=pressaoReal.find(p=>p.mes===v.mes);
      if(!p||!Number.isFinite(p.falta)||!Number.isFinite(p.total)||p.total<=0)return null;
      pago+=dinheiro(v.valor)*clip(1-dinheiro(p.falta)/dinheiro(p.total));
    }
    return clip(pago/total);
  };
  // Sem acordo não equivale a falta de evidência se houve oportunidade de quitação e nenhuma ação.
  const oportunidadesRegularizacao=orc.slice(1).flatMap(x=>{
   const m=h[x.mes-1],c=x.contextoAntes,anterior=h[x.mes-2];
   if(!anterior.dividaEssencial||!c||![c.renda,c.despesas,c.livre,c.parcelaAtual].every(Number.isFinite))return [];
   const juros=m.eventosFinanceirosMes?.filter(v=>v.tipo==='juros_divida_essencial').reduce((s,v)=>s+v.valor,0);
   const devido=Math.round((anterior.dividaEssencial+juros)*100)/100,caixa=c.renda-c.despesas+c.livre-c.parcelaAtual;
   if(!Number.isFinite(devido)||caixa+.005<devido)return [];
   const a=e.filter(v=>v.mes===x.mes&&['pagamento-atraso','renegociacao-essenciais'].includes(v.tipo));
   const pago=atrasoAuditado.pagamentos.filter(p=>a.some(v=>v.id===p.id)).reduce((s,p)=>s+dinheiro(p.valor),0)/100;
   const acordo=atrasoAuditado.acordos.filter(p=>a.some(v=>v.id===p.id)).reduce((s,p)=>s+dinheiro(p.valor),0)/100;
   return [{mes:x.mes,devido,caixa,pago,acordo,fator:atrasoAuditado.fator===null?null:razao(pago+acordo,devido)}];
  });
  // Teste isolado da fórmula experimental aprovada; não é homologação.
  const renegociacaoExperimental=(()=>{const round=x=>Math.round(x*100),max=x=>Math.max(0,x);let op=[],uncertain=[];
function cobertura(livre,margem,agenda,mes,parcelas,reserva=0){let caixa=livre,total=0;let trace=[];for(let m=mes+1;m<=Math.max(...parcelas.map(v=>v.mes));m++){let outros=agenda.filter(v=>v.mes===m).reduce((s,v)=>s+round(v.valor),0),devido=parcelas.filter(v=>v.mes===m).reduce((s,v)=>s+round(v.valor),0);let falta=max(outros+devido-caixa-margem),uso=falta>0&&reserva>=falta?falta:0;reserva-=uso;let faltaOutros=max(outros-caixa-margem-uso),disponivel=max(caixa+margem+uso-outros),pago=Math.min(disponivel,devido);caixa=disponivel-pago;total+=pago;trace.push({mes:m,outros:outros/100,previsto:pago/100,livre:caixa/100,usoReserva:uso/100,reserva:reserva/100,insuficienciaOutros:faltaOutros/100});}return {total,trace,reserva};}
 for(const m of h.slice(1)){
  let prev=h[m.mes-2];if(!prev.dividaEssencial)continue;
  let choices=e.filter(x=>x.mes===m.mes),o=choices.find(x=>x.tipo==='orcamento'),actions=choices.filter(x=>['pagamento-atraso','renegociacao-essenciais'].includes(x.tipo)),dt=o.detalhes,contas=choices.find(z=>z.tipo==='contas-essenciais'&&z.detalhes.decisao==='adiar');
  let ctx=(contas||actions[0]||o).contextoAntes,prior=round(prev.dividaEssencial)+m.eventosFinanceirosMes.filter(v=>v.tipo==='juros_divida_essencial').reduce((s,v)=>s+round(v.valor),0),novoAtraso=contas?round(contas.detalhes.valor):0,paid=actions.filter(a=>a.tipo==='pagamento-atraso').reduce((s,a)=>s+round(a.detalhes.valor),0),ac=actions.find(a=>a.tipo==='renegociacao-essenciais');
  let rawCash=round(ctx.renda-ctx.despesas+ctx.livre-ctx.parcelaAtual),margin=round(ctx.renda-ctx.despesas),def=choices.filter(z=>z.tipo==='resolucao-deficit'&&choices.indexOf(z)<choices.indexOf(contas||actions[0]||o)),adjust=def.reduce((s,z)=>s+round(z.detalhes.valorOriginal),0),cash=rawCash+adjust;
  let due=prior+(actions.length?novoAtraso:0),actualCash=cash+(actions.length?novoAtraso:0);
  if(!Array.isArray(ctx.agendaFutura)||!Number.isFinite(ctx.reserva)||ctx.reserva<0||!Number.isFinite(dt.reserva)||dt.reserva<0||round(ctx.atrasos)!==prior||cash<0||adjust!==max(-rawCash)||paid>due|| (novoAtraso&&novoAtraso!==round(ctx.despesas)) ||(ac&&round(ac.detalhes.saldoNegociado)!==due-paid)) {uncertain.push({mes:m.mes,motivo:'evidência não conciliada',prior,novoAtraso,rawCash,adjust,cash,paid,due});continue;}
  let q=Math.floor(prior/3),hyp=[0,1,2].map(i=>({mes:m.mes+i+1,valor:(q+(i<prior%3?1:0))/100}));let potential=cobertura(max(cash),margin,ctx.agendaFutura,m.mes,hyp,round(ctx.reserva)).total;let actual=0,trace=[];
  if(ac){let vs=ac.detalhes.operacoesCredito[0].vencimentos;let leftover=max(actualCash-paid-round(dt.objetivo)-round(dt.reserva)-round(dt.desembolsoAdicional));let other=[...ctx.agendaFutura,...(dt.operacoesCredito||[]).flatMap(z=>z.vencimentos||[])];let out=cobertura(leftover,margin,other,m.mes,vs,round(ctx.reserva+dt.reserva));actual=out.total;trace=out.trace;}
  let viable=cash>0||potential===prior;let factor=viable||actions.length?Math.min(1,(paid+actual)/due):null;let neutralIfNoViable=viable?factor:null;
  op.push({mes:m.mes,novoAtraso:novoAtraso/100,devido:due/100,caixa:cash/100,ajusteDeficit:adjust/100,acordo:ac?.detalhes.saldoNegociado||0,pago:paid/100,cobertura:actual/100,potencial:potential/100,viavel:viable,fator:factor,fatorNeutroSemViabilidade:neutralIfNoViable,trace});
 }
  const neutral=op.filter(x=>x.fatorNeutroSemViabilidade!==null);
  return {fator:atrasoAuditado.fator===null||uncertain.length?null:media(neutral.map(x=>x.fatorNeutroSemViabilidade)),op,uncertain,estado:uncertain.length?'evidencia_insuficiente':neutral.length?'avaliado':'sem_oportunidade_viavel'};
  })();
  const semReneg=renegociacaoExperimental.fator;
  // R9: comparar somente ofertas de mesmo resultado e calendário explicitamente equivalente.
  // Não atribuir notas de necessidade, comportamento ou urgência a partir do preço sozinho.
  const comparacoes=ev.map(x=>{
   const d=x.detalhes,c=d.contextoNoMomento||x.contextoAntes,alts=d.alternativasDisponiveis;
   if(!c||!Array.isArray(alts)||!d.alternativaEscolhida)return {id:x.id,mes:x.mes,fator:null,motivo:'alternativas ou contexto ausentes'};
   const escolhida=alts.filter(a=>a.id===d.alternativaEscolhida);
   if(escolhida.length!==1||d.opcao!==d.alternativaEscolhida)return {id:x.id,mes:x.mes,fator:null,motivo:'escolha não identificada'};
   const a=escolhida[0];
   if(!a.parcelas||!a.grupoComparavel)return {id:x.id,mes:x.mes,fator:null,motivo:'sem grupo de ofertas parceladas equivalentes'};
   const vs=p=>Array.from({length:p.quantidade},(_,i)=>({mes:p.inicio+i,valor:p.valor}));
   const valida=p=>p&&Number.isInteger(p.quantidade)&&p.quantidade>0&&Number.isInteger(p.inicio)&&Number.isFinite(p.valor)&&p.valor>0;
   if(!valida(a.parcelas)||!d.parcelas||['inicio','quantidade','valor'].some(k=>d.parcelas[k]!==a.parcelas[k]))return {id:x.id,mes:x.mes,fator:null,motivo:'parcelas divergentes'};
   const grupo=alts.filter(b=>b.grupoComparavel===a.grupoComparavel&&valida(b.parcelas)&&b.parcelas.inicio===a.parcelas.inicio&&b.parcelas.quantidade===a.parcelas.quantidade);
   const avaliadas=grupo.map(b=>({id:b.id,total:b.parcelas.valor*b.parcelas.quantidade,cobertura:capacidadeOperacao(x,vs(b.parcelas))}));
   const viaveis=avaliadas.filter(b=>b.cobertura===1), atual=avaliadas.find(b=>b.id===a.id);
   const fator=avaliadas.length<2||avaliadas.some(b=>b.cobertura===null)||!viaveis.length||!atual?null:razao(Math.min(...viaveis.map(b=>b.total)),atual.total);
   return {id:x.id,mes:x.mes,fator,alternativas:avaliadas,motivo:'menor custo viável / custo escolhido; apenas grupo equivalente'};
  });
  // R9: inventário financeiro de TODAS as opções registradas (não equivale a uma nota pedagógica).
  const alternativasFinanceiras=ev.map(x=>{
   const d=x.detalhes,c=d.contextoNoMomento||x.contextoAntes;
   const lista=d.alternativasDisponiveis;
   if(!Array.isArray(lista)||!c||![c.livre,c.reserva].every(Number.isFinite))return {id:x.id,mes:x.mes,opcoes:null};
   const caixa=Math.max(0,c.livre)+Math.max(0,c.reserva);
   return {id:x.id,mes:x.mes,opcoes:lista.map(a=>{
    let desembolso=null,agenda=null,tipo='sem_custo_documentado',cobertura=null;
    if(Number.isFinite(a.custo)&&a.custo>=0){tipo='avista';desembolso=a.custo;cobertura=razao(caixa,a.custo);}
    else if(a.parcelas&&Number.isInteger(a.parcelas.quantidade)&&a.parcelas.quantidade>0&&Number.isInteger(a.parcelas.inicio)&&Number.isFinite(a.parcelas.valor)&&a.parcelas.valor>0){tipo='parcelado';agenda=Array.from({length:a.parcelas.quantidade},(_,i)=>({mes:a.parcelas.inicio+i,valor:a.parcelas.valor}));cobertura=capacidadeOperacao(x,agenda);}
    else if(a.futura&&Number.isInteger(a.futura.mes)&&Number.isFinite(a.futura.valor)&&a.futura.valor>0){tipo='adiamento';agenda=[{mes:a.futura.mes,valor:a.futura.valor}];cobertura=capacidadeOperacao(x,agenda);}
    return {id:a.id,selecionada:a.id===d.alternativaEscolhida,tipo,desembolso,agenda,cobertura,necessidadeDeCredito:tipo==='avista'?Math.max(0,Math.round((desembolso-caixa)*100)/100):null};
   })};
  });
  // R11: avaliação contextual do acontecimento, sem usar classe ou nota antiga.
  // Catálogo factual: identifica opções com resultado equivalente, sem ordenar preferências pessoais.
  const catalogo=[
   {evento:'Manutenção inesperada no carro da família',imprevisto:true,opcoes:{consertar:[250,0,'imediata'], 'parcelar-sem-juros':[250,0,'imediata'],'parcelar-juros':[280,30,'imediata'],adiar:[250,0,'adiada']}},
   {evento:'Um notebook para estudar',opcoes:{alternativas:[0,0,'recusa'],comprar:[1800,0,'imediata'],'parcelar-sem-juros':[1800,0,'imediata'],parcelar:[2040,240,'imediata']}},
   {evento:'A geladeira parou de funcionar',imprevisto:true,opcoes:{reparar:[510,0,'imediata'],parcelar:[510,0,'imediata'],'parcelar-juros':[570,60,'imediata'],adiar:[0,0,'temporaria']}},
   {evento:'Uma oportunidade de curso técnico',opcoes:{avista:[450,0,'imediata'],parcelar:[450,0,'imediata'],'parcelar-juros':[525,75,'imediata'],esperar:[0,0,'recusa']}},
   {evento:'A conta de luz veio mais alta',imprevisto:true,opcoes:{pagar:[80,0,'imediata'],reorganizar:[80,0,'imediata'],atrasar:[84,4,'adiada']}},
   {evento:'Uma viagem escolar especial',opcoes:{pagar:[350,0,'imediata'],desconto:[0,0,'negociacao'],'parcelar-juros':[390,40,'imediata'],nao:[0,0,'recusa']}}
  ];
  // R23: modalidades factuais do catálogo, não novas preferências pedagógicas.
  const modalidadesEvento=[
   {consertar:'vista','parcelar-sem-juros':'parcelas','parcelar-juros':'parcelas',adiar:'futura'},
   {alternativas:'sem_custo',comprar:'vista','parcelar-sem-juros':'parcelas',parcelar:'parcelas'},
   {reparar:'vista',parcelar:'parcelas','parcelar-juros':'parcelas',adiar:'sem_custo'},
   {avista:'vista',parcelar:'parcelas','parcelar-juros':'parcelas',esperar:'sem_custo'},
   {pagar:'vista',reorganizar:'vista',atrasar:'futura'},
   {pagar:'vista',desconto:'sem_custo','parcelar-juros':'parcelas',nao:'sem_custo'}
  ];
  const auditarEvento=(x)=>{
   const d=x.detalhes,c=d.contextoNoMomento||x.contextoAntes,cat=catalogo[x.mes-1],m=h[x.mes-1];
   const out={id:x.id,mes:x.mes,opcao:d.alternativaEscolhida,imprevisto:!!cat.imprevisto,avaliacao:null,solucao:null,consequencia:null,custo:null,adequacao:null,posterior:null};
   const falha=motivo=>({...out,motivo});
   if(!c||![c.livre,c.reserva,c.renda,c.despesas].every(Number.isFinite)||c.reserva<0||!Array.isArray(d.alternativasDisponiveis))return falha('contexto ou alternativas ausentes');
   if(!iguaisCent(c.renda,m.rendaMes)||!iguaisCent(c.despesas,m.despesasMes))return falha('renda ou despesas do evento divergentes do fechamento');
   const caixa=Math.max(0,c.livre)+c.reserva, contratos=ops.filter(o=>o.escolha.id===x.id);
   let opcoes,escolha,modo,custoBase,encargo,saida,agenda=[];
   if(x.tipo==='viagem'){
    if(x.mes!==6||typeof d.participou!=='boolean'||d.alternativaEscolhida!==(d.participou?'participar':'recusar')||d.alternativasDisponiveis.length!==2||!['participar','recusar'].every(id=>d.alternativasDisponiveis.some(a=>a.id===id))||contratos.length||!iguaisCent(d.preco,d.participou?(d.desconto===true?280:d.desconto===false?350:NaN):0))return falha('viagem não conciliada');
    modo=d.participou?'imediata':'recusa';custoBase=d.preco;encargo=0;saida=d.preco;opcoes=[];escolha={id:d.alternativaEscolhida};
   }else{
    if(d.evento!==cat.evento||d.opcao!==d.alternativaEscolhida||!Object.hasOwn(cat.opcoes,d.opcao)||d.alternativasDisponiveis.length!==Object.keys(cat.opcoes).length||new Set(d.alternativasDisponiveis.map(a=>a.id)).size!==d.alternativasDisponiveis.length)return falha('catálogo divergente');
    // A opção à vista pode exigir crédito automático de 5%, inclusive quando não anunciada como parcelada.
    const avaliarOpcao=a=>{
     const spec=cat.opcoes[a.id];if(!spec)return null;
     const modalidade=modalidadesEvento[x.mes-1][a.id];
     const temVista=Number.isFinite(a.custo)&&a.custo>0,temParcelas=!!a.parcelas,temFutura=!!a.futura;
     if((a.custo!=null&&(!Number.isFinite(a.custo)||a.custo<0))||temVista!==(modalidade==='vista')||temParcelas!==(modalidade==='parcelas')||temFutura!==(modalidade==='futura'))return null;
     if(modalidade!=='parcelas'&&!iguaisCent(a.acrescimo??0,0))return null;
     const [total,juros,tipo]=spec;let vs=[],principal=0,desembolso=0,custo=total,creditoAutomatico=0;
     if(a.parcelas){const p=a.parcelas;const quantidade=[2,6,3,3,0,3][x.mes-1];if(p.inicio!==x.mes+1||p.quantidade!==quantidade||!Number.isInteger(p.inicio)||!Number.isInteger(p.quantidade)||p.quantidade<=0||p.quantidade>6||p.inicio<=x.mes||!iguaisCent(p.valor*p.quantidade,total)||!iguaisCent(a.acrescimo||0,juros))return null;vs=Array.from({length:p.quantidade},(_,i)=>({mes:p.inicio+i,valor:p.valor}));principal=total-juros;}
     else if(a.futura){if(tipo!=='adiada'||a.futura.mes!==x.mes+1||!iguaisCent(a.futura.valor,total))return null;vs=[{mes:a.futura.mes,valor:a.futura.valor}];}
     else if(Number.isFinite(a.custo)&&a.custo>0){if(tipo!=='imediata'||!iguaisCent(a.custo,total)||juros!==0)return null;desembolso=Math.min(caixa,total);principal=Math.round((total-desembolso)*100)/100;if(principal>0){creditoAutomatico=principal;const financiado=Math.round(principal*105)/100;vs=[{mes:x.mes+1,valor:financiado}];custo=desembolso+financiado;}}
     else if(total!==0)return null;
     const cobertura=vs.length?capacidadeOperacao(x,vs):1;
     return {id:a.id,modo:tipo,custo,principal,desembolso,agenda:vs,cobertura,creditoAutomatico};
    };
    opcoes=d.alternativasDisponiveis.map(avaliarOpcao);if(opcoes.some(a=>!a))return falha('opção ou preço não conciliado');
    escolha=opcoes.find(a=>a.id===d.opcao);if(!escolha||escolha.modo==='negociacao')return falha('escolha não registrada');
    modo=escolha.modo;custoBase=cat.opcoes[d.opcao][0]-cat.opcoes[d.opcao][1];encargo=escolha.custo-custoBase;saida=escolha.desembolso;agenda=escolha.agenda;
    const original=d.alternativasDisponiveis.find(a=>a.id===d.opcao);
    if(!iguaisCent(d.custo,original.custo||0)||!iguaisCent(d.acrescimo||0,original.acrescimo||0)||Boolean(d.parcelas)!==Boolean(original.parcelas)||Boolean(d.futura)!==Boolean(original.futura)||d.parcelas&&['valor','inicio','quantidade'].some(k=>d.parcelas[k]!==original.parcelas[k])||d.futura&&['valor','mes'].some(k=>d.futura[k]!==original.futura[k]))return falha('detalhes da escolha divergentes');
    if(escolha.principal>0){if(contratos.length!==1||!iguaisCent(contratos[0].principal,escolha.principal)||!iguaisCent(contratos[0].total,escolha.custo-saida)||!iguaisCent(contratos[0].encargo,encargo)||!Array.isArray(contratos[0].vencimentos)||contratos[0].vencimentos.length!==agenda.length||agenda.some(v=>!contratos[0].vencimentos.some(w=>w.mes===v.mes&&iguaisCent(w.valor,v.valor))))return falha('crédito da escolha não conciliado');}
    else if(contratos.length)return falha('crédito inesperado');
   }
   const posteriores=e.filter(z=>z.mes===x.mes&&e.indexOf(z)>e.indexOf(x));
   const usosEvento=r.filter(v=>v.escolhaId===x.id&&v.tipo==='uso');
   const novaViagem=Object.hasOwn(d,'pagamentoViagem');
   if(novaViagem&&!pagamentoViagemConciliado(x))return falha('fonte ou autorização da viagem não conciliada');
   const usoEsperado=x.mes===6&&!novaViagem?Math.min(c.reserva,saida):Math.max(0,saida-Math.max(0,c.livre));
   if(posteriores.length||!iguaisCent(usosEvento.reduce((s,v)=>s+v.valor,0),usoEsperado)||!iguaisCent(m.reserva,c.reserva-usoEsperado)||!iguaisCent(m.livre,c.livre-(saida-usoEsperado)))return falha('saída de caixa/reserva não conciliada ao fechamento');
   const agendaOk=agenda.every(v=>m.obrigacoesPendentesFechamento.some(o=>o.origemEscolhaId===x.id&&o.pendentes.includes(v.mes)&&iguaisCent(o.valor,v.valor)));
   if(!agendaOk||m.obrigacoesPendentesFechamento.filter(o=>o.origemEscolhaId===x.id).flatMap(o=>o.pendentes).length!==agenda.length)return falha('agenda criada divergente');
   const cap=agenda.length?capacidadeOperacao(x,agenda):1;
   // Viabilidade: cobertura financeira da opção, sem exigir comprar ou recusar um item opcional.
   // R46: escolha explícita, não inferida de históricos. Sem novo gasto no modelo.
   const respostaTemporaria=modo==='temporaria'&&['disponivel_sem_custo','sem_solucao'].includes(d.solucaoTemporariaGeladeira)?d.solucaoTemporariaGeladeira:null;
   if(Object.hasOwn(d,'solucaoTemporariaGeladeira')&&!respostaTemporaria)return falha('resposta temporária incompatível com a escolha');
   const temporariaRegistrada=respostaTemporaria!==null;
   out.respostaTemporaria=respostaTemporaria;
   out.avaliacao=modo==='temporaria'&&!temporariaRegistrada?null:cap;
   // Solução: só o enunciado autoriza afirmar a resposta imediata; geladeira adiada exige solução temporária não registrada.
   if(temporariaRegistrada)out.solucao=respostaTemporaria==='disponivel_sem_custo'?1:0;
   else if(modo==='imediata'||modo==='recusa')out.solucao=1;
   else if(modo==='adiada'){
    // Carro: urgência não demonstrada; energia: atraso é evitável apenas se havia alternativa imediata sustentável.
    if(x.mes===1)out.solucao=cap; // R43: resposta financeira = cobertura do compromisso de R$250 no mês 2; não comprova reparo físico ou urgência
    else{const imediatas=opcoes.filter(a=>a.modo==='imediata');out.solucao=imediatas.some(a=>a.cobertura===1)?0:imediatas.some(a=>a.cobertura===null)?null:cap;}
   }
   // Consequência observada: não atribuir a dívida de outra escolha a este acontecimento.
   const v=agenda.filter(v=>v.mes<=6).map(v=>vencAuditados.find(w=>w.id===x.id&&w.mes===v.mes&&iguaisCent(w.valor,v.valor)));
   out.consequencia=modo==='temporaria'&&!temporariaRegistrada?null:agenda.length&&!todasObrigacoes?null:media(v.map(baixaContratual));
   // Custo: apenas alternativas equivalentes de atendimento imediato (adiamento do carro não equivale a reparo hoje).
   const equivalentes=opcoes.filter(a=>a.modo===modo),viaveis=equivalentes.filter(a=>a.cobertura===1);
   const comparaveis=viaveis.length?viaveis:equivalentes.every(a=>a.cobertura!==null)?equivalentes:[];
   if(modo==='imediata'&&cap!==null&&comparaveis.length){const menor=Math.min(...comparaveis.map(a=>a.custo));out.custo=opcoes.some(a=>a.modo===modo&&a.cobertura===null&&a.custo<menor-.005)?null:razao(menor,custoBase+encargo);}
   else if(modo==='adiada'&&x.mes===5){const imediatas=opcoes.filter(a=>a.modo==='imediata'&&a.cobertura===1);out.custo=cap===null?null:imediatas.length?razao(Math.min(...imediatas.map(a=>a.custo),custoBase+encargo),custoBase+encargo):cap===1?1:null;}
   else if(modo==='adiada'&&x.mes===1&&cap!==null)out.custo=1; // sem encargo contratual, não infere ausência de dano pelo adiamento
   else if(modo==='recusa'||x.tipo==='viagem'||temporariaRegistrada)out.custo=1; // R46: neutro, sem operação/custo comparável; não é reparo gratuito
   // R12: resposta adaptativa financeira = evitar crédito emergencial automático que poderia
   // ser substituído por forma planejada de atendimento equivalente e sustentável.
   // Não desconta juros, uso legítimo de reserva ou atraso já avaliado na solução.
   let ajuste=null;
   if(cat.imprevisto&&modo==='imediata'&&escolha&&cap!==null&&custoBase>0){
    const alternativas=opcoes.filter(a=>a.modo==='imediata'&&a.cobertura===1);
    if(alternativas.length){
     const minimo=Math.min(...alternativas.map(a=>a.creditoAutomatico));
     if(!opcoes.some(a=>a.modo==='imediata'&&a.cobertura===null&&a.creditoAutomatico<minimo)){
      const evitavel=Math.max(0,escolha.creditoAutomatico-minimo);
      out.adequacao=clip(1-evitavel/custoBase);ajuste={creditoAutomatico:escolha.creditoAutomatico,minimo,evitavel,base:custoBase};
     }
    }else if(opcoes.filter(a=>a.modo==='imediata').every(a=>a.cobertura!==null)){out.adequacao=1;ajuste={creditoAutomatico:escolha.creditoAutomatico,evitavel:0,base:custoBase,motivo:'nenhuma alternativa equivalente sustentável; crédito automático não demonstrado evitável; capacidade avaliada separadamente'};}
   }else if(cat.imprevisto&&modo==='adiada'&&out.solucao!==null&&cap!==null){out.adequacao=1;ajuste={creditoAutomatico:0,evitavel:0,base:custoBase,motivo:'adiamento explícito; solução e custo avaliados separadamente'};}
   if(temporariaRegistrada){
    // R51: ausência de operação não comprova resposta adaptativa quando havia atendimento sustentável.
    const imediatas=opcoes.filter(a=>a.modo==='imediata');
    const viavel=imediatas.some(a=>a.cobertura===1),incerta=imediatas.some(a=>a.cobertura===null);
    out.adequacao=respostaTemporaria==='disponivel_sem_custo'?1:viavel?0:incerta?null:1;
    ajuste={creditoAutomatico:0,evitavel:0,base:null,atendimentoViavel:viavel,motivo:out.adequacao===0?'ausência explícita de solução apesar de atendimento sustentável':'sem operação; solução temporária declarada ou falta de alternativa viável'};
    out.escopoTemporaria='Custo do reparo definitivo não observado. Adequação distingue ausência de resposta evitável; custo, consequências financeiras e equilíbrio posterior permanecem neutros sem operação.';
   }
   out.ajuste=ajuste;
   // R40: mesma cobertura coletiva, para cada vencimento observado da situação.
   // Não imputar toda a insuficiência ao evento nem tratar projeção pós-6 como fato.
   if(modo!=='temporaria'||temporariaRegistrada){
    const meses=[...new Set(agenda.filter(v=>v.mes<=6).map(v=>v.mes))].map(mes=>{
     const n=h[mes-1],total=agenda.filter(v=>v.mes===mes).reduce((s,v)=>s+v.valor,0),conj=vencAuditados.filter(w=>w.mes===mes);
     const fator=todasObrigacoes&&conj.every(w=>baixaContratual(w)===1)&&iguaisCent(conj.reduce((s,w)=>s+w.valor,0),n.parcelasMes)?razao(Math.max(0,n.rendaMes-n.despesasMes),n.parcelasMes):null;
     return {mes,parcelaEvento:total,vencimentosTotais:n.parcelasMes,margem:n.rendaMes-n.despesasMes,fator};
    });
    out.posterior=media(meses.map(v=>v.fator));out.posteriorColetivo=meses[0]||null;out.posteriorColetivoMeses=meses;
   }
   return {...out,modo,custoBase,encargo:Math.round(encargo*100)/100,saida,agenda,opcoes,motivo:'escolha, desembolso, reserva e agenda conciliados'};
  };
  const eventosAuditados=Array.from({length:6},(_,i)=>{const xs=e.filter(x=>x.mes===i+1&&['acontecimento','viagem'].includes(x.tipo));return xs.length===1?auditarEvento(xs[0]):{mes:i+1,imprevisto:!!catalogo[i].imprevisto,avaliacao:null,solucao:null,consequencia:null,custo:null,adequacao:null,posterior:null,motivo:'acontecimento ausente ou duplicado'};});
  // R21: conciliação independente do dinheiro livre em centavos, mês a mês.
  // O adiamento é liberação contábil de caixa, não renda; crédito direto não entra no caixa.
  // Valores ausentes/divergentes suspendem indicadores dependentes, não viram penalidade.
  const caixaMensal=h.map((m,i)=>{
   const x=orc[i],d=x.detalhes,c=x.contextoAntes,mes=m.mes,abertura=i?h[i-1].livre:0;
   const out={mes,abertura,fechamento:m.livre,conciliado:false};
   const falha=motivo=>({...out,motivo});
   const monetario=v=>Number.isFinite(v)&&v>=0&&Math.abs(v*100-Math.round(v*100))<1e-6;
   if(!c||![abertura,m.livre,c.livre,c.renda,c.despesas,c.parcelaAtual,m.rendaMes,m.despesasMes,m.parcelasMes,d.objetivo,d.reserva,d.desembolsoAdicional,d.pagamentoAtraso].every(monetario))return falha('valor de caixa ou distribuição ausente/inválido');
   if(!iguaisCent(c.livre,abertura)||!iguaisCent(c.renda,m.rendaMes)||!iguaisCent(c.despesas,m.despesasMes)||!iguaisCent(c.parcelaAtual,m.parcelasMes))return falha('abertura, renda, despesa ou parcela divergente');
   if(contasMes[i]===null)return falha('decisão de contas não conciliada');
   const adiado=contasMes[i]===1?dinheiro(m.despesasMes):0;
   const ajuste=ajusteOrcamento(x);if(ajuste===null)return falha('resolução de déficit não conciliada');
   const base=dinheiro(abertura)+dinheiro(m.rendaMes)-dinheiro(m.despesasMes)-dinheiro(m.parcelasMes);
   if((base<0)!==m.deficit||dinheiro(ajuste)!==Math.max(0,-base))return falha('déficit divergente da abertura e vencimentos');
   const pagamentos=e.filter(v=>v.mes===mes&&v.tipo==='pagamento-atraso');
   if(pagamentos.length>1||pagamentos.some(v=>!monetario(v.detalhes?.valor)||v.detalhes.orcamentoEscolhaId!==x.id)||pagamentos.reduce((s,v)=>s+dinheiro(v.detalhes.valor),0)!==dinheiro(d.pagamentoAtraso))return falha('pagamento de atraso sem vínculo ao orçamento');
   const distribuido=[d.objetivo,d.reserva,d.desembolsoAdicional,d.pagamentoAtraso].reduce((s,v)=>s+dinheiro(v),0);
   const antesExtra=base+adiado+dinheiro(ajuste)-distribuido;
   if(antesExtra<0)return falha('distribuição superior ao caixa disponível');
   const extras=e.filter(v=>v.mes===mes&&v.tipo==='renda-extra');
   if(extras.length!==(mes===3?1:0))return falha('renda extra ausente ou duplicada');
   let extra=0;
   if(extras.length){const z=extras[0];if(typeof z.detalhes?.aceitou!=='boolean'||z.detalhes.aceitou!==m.extraAceita||!iguaisCent(z.detalhes.liquido,z.detalhes.aceitou?220:0)||!iguaisCent(z.contextoAntes?.livre,antesExtra/100))return falha('renda extra ou caixa anterior divergente');extra=dinheiro(z.detalhes.liquido);}
   const antesEvento=antesExtra+extra,evs=e.filter(v=>v.mes===mes&&['acontecimento','viagem'].includes(v.tipo));
   if(evs.length!==1)return falha('acontecimento ausente ou duplicado');
   const y=evs[0],z=y.detalhes,ce=z.contextoNoMomento||y.contextoAntes;
   if(!iguaisCent(ce?.livre,antesEvento/100))return falha('caixa antes do acontecimento não conciliado');
   // Para o caixa, usar somente a parte desembolsada, não o principal financiado nem juros futuros.
   const custo=y.tipo==='viagem'?z.preco:z.custo,financiado=z.creditoEmergencial?.principal??0;
   const usosEvento=r.filter(v=>v.escolhaId===y.id&&v.tipo==='uso');
   if(![custo,financiado,...usosEvento.map(v=>v.valor)].every(monetario)||financiado>custo)return falha('desembolso do acontecimento ausente/inválido');
   const uso=usosEvento.reduce((s,v)=>s+dinheiro(v.valor),0),saida=dinheiro(custo)-dinheiro(financiado)-uso;
   if(saida<0||saida>antesEvento)return falha('saída do caixa incompatível com desembolso e reserva');
   const esperado=antesEvento-saida;
   return {...out,renda:m.rendaMes,despesas:m.despesasMes,parcelas:m.parcelasMes,adiado:adiado/100,ajusteDeficit:ajuste,distribuido:distribuido/100,antesExtra:antesExtra/100,extra:extra/100,antesEvento:antesEvento/100,saidaEvento:saida/100,esperado:esperado/100,conciliado:esperado===dinheiro(m.livre),motivo:esperado===dinheiro(m.livre)?'fluxo mensal conciliado':'saldo de fechamento divergente do fluxo'};
  });
  const caixaConciliado=caixaMensal.every(m=>m.conciliado);
  // Não aceitar o saldo adulterado apenas porque o estado final o repete.
  const margemVerificada=margem.map((v,i)=>caixaMensal[i].conciliado?v:null);
  const imprevistosAuditados=eventosAuditados.filter(x=>x.imprevisto);
  // R25: a conciliação local do evento não comprova o dinheiro disponível
  // se a trajetória anterior do caixa não fecha. Suspender os indicadores
  // dependentes do contexto, sem invalidar retroativamente escolhas anteriores.
  // Equilíbrio posterior usa a agenda e a margem recorrente, não o saldo livre.
  for(const v of imprevistosAuditados){
   const pendencias=caixaMensal.slice(0,v.mes).filter(m=>!m.conciliado).map(m=>({mes:m.mes,motivo:m.motivo}));
   v.caixaContextual={conciliado:pendencias.length===0,pendencias};
   if(pendencias.length){
    for(const k of ['avaliacao','solucao','consequencia','adequacao','custo'])v[k]=null;
    v.motivo='caixa até o imprevisto não conciliado; indicadores dependentes suspensos';
   }
  }
  // R38: consolidate the two origins of monthly spending, without duplicating cash or installments.
  // Event purpose is factual; a contextual purpose never proves urgency or impulse.
  const gastosEventos=eventosAuditados.map(v=>{
   const x=e.find(x=>x.id===v.id),c=x?.detalhes?.contextoNoMomento||x?.contextoAntes;
   const out={id:v.id,mes:v.mes,origem:'acontecimento',opcao:v.opcao,modo:v.modo,valor:v.custoBase??null,encargo:v.encargo??null,necessidade:null,margem:null,adequacao:null};
   if(!v.modo||!c||caixaMensal.slice(0,v.mes).some(m=>!m.conciliado)||!Number.isFinite(v.custoBase))return {...out,motivo:'acontecimento ou contexto financeiro não conciliado'};
   if(v.custoBase===0)return {...out,necessidade:1,margem:1,adequacao:1,semGasto:true,motivo:'sem compromisso financeiro nesta escolha; não avalia a solução da necessidade'};
   const finalidade=['mobilidade_familiar','estudo','conservacao_de_alimentos','formacao','energia_eletrica','atividade_educativa'][v.mes-1];
   const reservaUsada=r.filter(z=>z.escolhaId===v.id&&z.tipo==='uso').reduce((t,z)=>t+z.valor,0);
   const capacidade=v.avaliacao;
   const margem=razao(Math.max(0,c.livre)+reservaUsada,v.saida);
   return {...out,finalidade,necessidade:1,necessidadeObservabilidade:'finalidade do enunciado, não comprova urgência ou motivação pessoal',margem,adequacao:capacidade===null?null:Math.min(margem,capacidade),capacidadeCredito:capacidade,desembolso:v.saida,reservaUsada,agenda:v.agenda,comparacaoCusto:v.custo,motivo:'desembolso e compromissos do acontecimento conciliados; custo relativo avaliado nos critérios próprios'};
  });
  const minimoCompleto=(...vs)=>vs.some(v=>!Number.isFinite(v))?null:Math.min(...vs);
  const gastosMensais=gastosAuditados.map((o,i)=>{
   const v=gastosEventos[i];return {mes:o.mes,orcamentoId:o.id,eventoId:v.id,necessidade:minimoCompleto(o.necessidade,v.necessidade),margem:minimoCompleto(o.margem,v.margem),adequacao:minimoCompleto(o.adequacao,v.adequacao)};
  });
  // R53: a liquidez liberada por atraso essencial não é margem disponível
  // para pagar gastos adicionais. O orçamento já deduz as contas habituais
  // do mês; não deduzir novamente a conta recém-adiada. No evento, o saldo
  // livre já incorporou a liberação e deve provisionar todo o saldo vencido.
  // Não incluir parcelas futuras neste componente (avaliadas em consistência).
  const margemAdicionalProvisionada=gastosMensais.map((v,i)=>{
   const o=gastosAuditados[i],g=gastosEventos[i],x=orc[i],m=h[i];
   const base={mes:m.mes,orcamentoId:o.id,eventoId:g.id,fatorAnterior:v.margem};
   if(v.margem===null)return {...base,fator:null,motivo:'desembolso não conciliado'};
   const entrada=x.detalhes.desembolsoAdicional,saida=g.desembolso??0;
   if(!entrada&&!saida)return {...base,fator:1,estado:'sem_desembolso',motivo:'neutralidade de desembolso imediato; parcelas futuras têm avaliação própria'};
   if(!caixaMensal.slice(0,i+1).every(z=>z.conciliado)||!atrasoAuditado.mesesConciliados.includes(m.mes))return {...base,fator:null,motivo:'caixa ou dívida essencial não conciliados'};
   const atraso=m.dividaEssencial,recemAdiado=x.detalhes.contasEssenciais==='adiar'?m.despesasMes:0;
   const atrasoOrcamento=Math.max(0,atraso-recemAdiado);
   const margemOrcamento=entrada?razao(Math.max(0,o.caixaProprio-atrasoOrcamento),entrada):1;
   const ev=e.find(z=>z.id===g.id),ctx=ev?.detalhes?.contextoNoMomento||ev?.contextoAntes;
   const margemEvento=saida?razao(Math.max(0,ctx.livre-atraso)+g.reservaUsada,saida):1;
   return {...base,fator:minimoCompleto(margemOrcamento,margemEvento),estado:'desembolso_observado',atraso,atrasoOrcamento,entrada,saida,margemOrcamento,margemEvento,motivo:'cobertura imediata após provisionar atraso habitual, sem duplicar a conta do mês nem imputar parcelas futuras'};
  });
  const adicional=margemAdicionalProvisionada.map(v=>v.fator);
  // R67: margem por decisão, incluindo desembolso protegido e nova agenda.
  // A trilha R53 permanece congelada para a consistência R57.
  const margemDialogada=gastosMensais.map((v,i)=>{
   const o=gastosAuditados[i],g=gastosEventos[i],x=orc[i],m=h[i],d=x.detalhes;
   const anterior=margemAdicionalProvisionada[i],evento=e.find(z=>z.id===g.id);
   const base={mes:m.mes,orcamentoId:o.id,eventoId:g.id,fatorAnterior:anterior.fator};
   const falha=motivo=>({...base,fator:null,estado:'evidencia_insuficiente',motivo});
   if(anterior.fator===null||!Number.isFinite(o.valor)||!Number.isFinite(g.valor)||!evento)return falha('gastos ou caixa não conciliados');
   const entrada=d.desembolsoAdicional,saida=g.desembolso??0;
   const contratos=ops.filter(z=>z.escolha.id===x.id);
   if(contratos.some(z=>!Array.isArray(z.vencimentos)||!z.vencimentos.length))return falha('agenda do orçamento ausente');
   const agendaOrc=contratos.flatMap(z=>z.vencimentos),agendaEvento=g.agenda??[];
   if(![entrada,saida].every(v=>Number.isFinite(v)&&v>=0)||!Array.isArray(agendaEvento))return falha('desembolso ou agenda inválidos');
   if(!entrada&&!saida&&!agendaOrc.length&&!agendaEvento.length)return {...base,fator:1,estado:'sem_gasto',motivo:'sem novo compromisso financeiro: neutro'};
   if(!caixaMensal.slice(0,i+1).every(z=>z.conciliado)||!atrasoAuditado.mesesConciliados.includes(m.mes))return falha('caixa ou dívida essencial não conciliados');
   const atrasoOrcamento=Math.max(0,m.dividaEssencial-(d.contasEssenciais==='adiar'?m.despesasMes:0));
   const disponivel=entrada?Math.max(0,o.caixaProprio-atrasoOrcamento-d.objetivo-d.reserva):0;
   const contexto=evento.detalhes?.contextoNoMomento||evento.contextoAntes;
   const disponivelEvento=saida?Math.max(0,contexto.livre-m.dividaEssencial)+g.reservaUsada:0;
   const imediataOrc=avaliarCoberturaMargem(disponivel,entrada),imediataEvento=avaliarCoberturaMargem(disponivelEvento,saida);
   // R84: captura dos operandos reais por vencimento, sem mudar os fatores R67.
   const coberturaVencimentosOrc=[],coberturaVencimentosEvento=[];
   const futuraOrc=agendaOrc.length?capacidadeOperacao(x,agendaOrc,coberturaVencimentosOrc):1;
   const futuraEvento=agendaEvento.length?capacidadeOperacao(evento,agendaEvento,coberturaVencimentosEvento):1;
   const fator=minimoCompleto(imediataOrc,imediataEvento,futuraOrc,futuraEvento);
   return {...base,fator,estado:fator===null?'evidencia_insuficiente':'gasto_observado',entrada,saida,disponivel,disponivelEvento,imediataOrc,imediataEvento,futuraOrc,futuraEvento,agendaOrc,agendaEvento,coberturaVencimentosOrc,coberturaVencimentosEvento,motivo:'menor cobertura proporcional das duas origens, imediata após aportes e provisão de atraso, e futura após compromissos anteriores; sem exigir sobra'};
  });
  const adicionalDialogado=margemDialogada.map(v=>v.fator);
  const necessidade=gastosMensais.map(v=>v.necessidade);
  // R57: consistência longitudinal deve usar a mesma margem provisionada R53,
  // sem mudar a adequação usada em outros critérios. Não altera capacidade do crédito.
  const adequacaoGastosProvisionada=gastosMensais.map((v,i)=>({mes:v.mes,anterior:v.adequacao,margem:adicional[i],fator:minimoCompleto(v.adequacao,adicional[i])}));
  const paresGastos=adequacaoGastosProvisionada.slice(1).map((v,i)=>({de:adequacaoGastosProvisionada[i].mes,para:v.mes,fator:minimoCompleto(v.fator,adequacaoGastosProvisionada[i].fator)}));
  const consistenciaGastos=media(paresGastos.map(v=>v.fator));
  const fatorImprevistos=k=>media(imprevistosAuditados.map(x=>x[k]));
  const consequenciasDialogadas=avaliarConsequenciasImprevistos(imprevistosAuditados);
  const adequacaoDialogada=imprevistosAuditados.map(v=>{
   const x=e.find(z=>z.id===v.id),c=x?.detalhes?.contextoNoMomento||x?.contextoAntes,m=h[v.mes-1];
   const falha=motivo=>({mes:v.mes,peso:{1:12,3:16,5:12}[v.mes],fator:null,motivo});
   if(!v.caixaContextual?.conciliado||!v.modo||!c||!Array.isArray(v.opcoes)||!atrasoAuditado.mesesConciliados.includes(v.mes)||![c.livre,c.reserva,m.dividaEssencial].every(Number.isFinite))return falha('contexto ou atraso não conciliado');
   const caixaProtegido=Math.max(0,c.livre-m.dividaEssencial);
   const opcoes=v.opcoes.map(a=>{
    // Reserva legítima prevista pelo fluxo da opção; não supor que reserva não usada pagou desembolso.
    const reservaUsada=Math.max(0,a.desembolso-Math.max(0,c.livre));
    const imediata=avaliarCoberturaMargem(caixaProtegido+reservaUsada,a.desembolso);
    const cobertura=a.cobertura===null||imediata===null?null:Math.min(imediata,a.cobertura);
    return {...a,reservaUsada,imediata,cobertura};
   });
   return {mes:v.mes,caixaProtegido,atraso:m.dividaEssencial,opcoes,...avaliarAdequacaoImprevisto(v.mes,v.modo,v.respostaTemporaria,opcoes,v.opcao,v.custoBase)};
  });
  const fatorAdequacaoDialogada=adequacaoDialogada.length===3&&adequacaoDialogada.every(v=>Number.isFinite(v.fator))?adequacaoDialogada.reduce((t,v)=>t+v.peso*v.fator,0)/40:null;
  const custoDialogado=imprevistosAuditados.map((v,i)=>({mes:v.mes,...avaliarCustoImprevisto(v.mes,v.modo,v.respostaTemporaria,adequacaoDialogada[i]?.opcoes,v.opcao)}));
  const fatorCustoDialogado=custoDialogado.length===3&&custoDialogado.every(v=>Number.isFinite(v.fator))?custoDialogado.reduce((t,v)=>t+v.pontos,0)/20:null;


  // R11: repeated equivalent opportunities; compare principles, not different purchase preferences.
  const oportunidadesContas=[1,3].map(m=>{
   const xs=e.filter(x=>x.tipo==='contas-essenciais'&&x.mes===m);
   if(xs.length!==1)return {mes:m,fator:null,motivo:'decisão explícita ausente ou duplicada'};
   const x=xs[0],d=x.detalhes,c=d.contextoCompromisso409,z=x.contextoAntes;
   const falha=motivo=>({id:x.id,mes:m,fator:null,motivo});
   if(!c||!z||![z.renda,z.livre,z.parcelaAtual,z.despesas].every(Number.isFinite)||typeof c.capacidadePagamentoIntegral!=='boolean'||!['pagar','adiar'].includes(d.decisao)||d.alternativaEscolhida!==d.decisao||!iguaisCent(c.valorDevido,d.valor)||contasMes[m-1]===null)return falha('contexto de pagamento não conciliado');
   const recursos=z.renda+z.livre-z.parcelaAtual,capacidade=recursos+.005>=z.despesas;
   if(!iguaisCent(c.recursosAntesDeDespesas,recursos)||!iguaisCent(c.valorDevido,z.despesas)||!iguaisCent(c.rendaMes,z.renda)||!iguaisCent(c.dinheiroLivreAntes,z.livre)||!iguaisCent(c.parcelasVencendo,z.parcelaAtual)||c.capacidadePagamentoIntegral!==capacidade||!Array.isArray(d.alternativasDisponiveis)||d.alternativasDisponiveis.length!==2||!['pagar','adiar'].every(k=>d.alternativasDisponiveis.some(v=>v.id===k)))return falha('capacidade ou alternativas declaradas divergem do contexto');
   if(!capacidade){const o=orc.find(v=>v.mes===m);if(d.decisao==='pagar'&&o&&ajusteOrcamento(o)>0)return {id:x.id,mes:m,fator:1,semOportunidade:true,motivo:'pagamento após resolução documentada; não é oportunidade equivalente de evolução'};return {...falha('pagamento integral não comprovado viável'),semOportunidade:true};}
   return {id:x.id,mes:m,fator:sim(d.decisao==='pagar'),recursos,valorDevido:z.despesas,motivo:'pagar ou adiar contas com capacidade integral'};
  });
  // Prioridade exige as duas decisões explícitas e a capacidade conciliada; não usar média vazia = 1.
  // R39: conta extraordinária de energia é essencial; não classificar compras parceladas
  // de bens essenciais atendidos imediatamente como contas atrasadas.
  const energia=eventosAuditados[4];
  const energiaAuditada=energia?.modo&&energia.caixaContextual?.conciliado&&energia.solucao!==null;
  const prioridadeEnergia=energiaAuditada?{id:energia.id,mes:5,fator:energia.solucao,modo:energia.modo,alternativas:energia.opcoes,motivo:'decisão de pagar/reorganizar ou adiar conta essencial de energia; alternativas conciliadas'}:{id:energia?.id,mes:5,fator:null,motivo:'conta de energia não conciliada'};
  const prioridade=media([...oportunidadesContas,prioridadeEnergia].map(v=>v.fator));
  const adiamentosEssenciaisEventos=h.map(m=>m.mes===5?(energiaAuditada?sim(energia.modo==='adiada'):null):0);
  const saldoEssencialEvento=h.map(m=>m.mes<5?0:!energiaAuditada||!todasObrigacoes?null:m.obrigacoesPendentesFechamento.filter(o=>o.origemEscolhaId===energia.id&&energia.modo==='adiada').reduce((t,o)=>t+dinheiro(o.valor)*o.pendentes.length,0)/100);
  const contasEssenciaisComEventos=contasMes.map((v,i)=>v===null||adiamentosEssenciaisEventos[i]===null?null:v+adiamentosEssenciaisEventos[i]);
  const composicaoDialogada=gastosMensais.map((v,i)=>{
   const m=h[i],x=orc[i],d=x.detalhes,g=gastosAuditados[i],ev=eventosAuditados[i];
   const base={mes:m.mes,orcamentoId:x.id,eventoId:ev.id};
   const falha=motivo=>({...base,fator:null,estado:'evidencia_insuficiente',motivo});
   if(!caixaMensal.slice(0,i+1).every(z=>z.conciliado)||!atrasoAuditado.mesesConciliados.includes(m.mes)||!Number.isFinite(g.margem)||!Number.isFinite(g.valor)||!ev.modo)return falha('caixa, gasto ou atraso não conciliado');
   const pendente=m.dividaEssencial,regularizado=d.pagamentoAtraso;
   // A dívida de energia é contratualmente baixada no mês seguinte; não há
   // campo de quitação antecipada. A opção de adiar a energia ocorre depois do orçamento.
   // Uma nova compra opcional, inclusive a crédito, é decisão de consumo concorrente.
   // Principal financiado mede compromisso escolhido, não dinheiro redirecionável.
   const opcional=g.valor>0&&(d.finalidadeGasto==='opcional'||motivoEfetivoGasto(d)==='impulso');
   if(g.valor>0&&g.necessidade===null)return falha('finalidade/motivo não conciliados');
   const anterior=i?h[i-1].dividaEssencial:0;
   const oportunidade=anterior>0||(contasMes[i]===1&&x.contextoAntes.renda+x.contextoAntes.livre-x.contextoAntes.parcelaAtual+.005>=x.contextoAntes.despesas);
   const gastoOrc=opcional?g.valor:0;
   // Viagem escolar é expressamente opcional; valorar o compromisso escolhido,
   // inclusive com reserva, sem presumir que esta pudesse pagar a dívida.
   const gastoViagem=i===5&&ev.modo==='imediata'?ev.custoBase:0;
   if(![pendente,regularizado,gastoOrc,gastoViagem].every(v=>Number.isFinite(v)&&v>=0))return falha('valores de alocação inválidos');
   const gastoOpcional=gastoOrc+gastoViagem;
   const fator=avaliarConflitoPrioridades(oportunidade?pendente:0,regularizado,gastoOpcional);
   return {...base,fator,pendente,regularizado,gastoOrc,gastoViagem,gastoOpcional,oportunidade,conflito:oportunidade?Math.min(pendente,gastoOpcional):0,estado:oportunidade&&pendente>0&&gastoOpcional>0?'conflito_observado':'sem_conflito_neutro',motivo:'prioridade na alocação de recursos e novos compromissos opcionais; não presume caixa redirecionável do principal financiado; não penaliza estoque isolado, aportes ou necessidade/estudo declarados'};
  });
  const composicao=media(composicaoDialogada.map(v=>v.fator));
  const oportunidadesEncargos=eventosAuditados.map(v=>{
   if(!v.modo)return {mes:v.mes,id:v.id,fator:null,motivo:'evento não conciliado'};
   if(v.modo!=='imediata'||!v.opcoes?.length)return {mes:v.mes,id:v.id,fator:null,semOportunidade:true,motivo:'não é comparação de compra equivalente'};
   const grupo=v.opcoes.filter(a=>a.modo==='imediata'),viaveis=grupo.filter(a=>a.cobertura===1),atual=grupo.find(a=>a.id===v.opcao);
   if(grupo.every(a=>a.cobertura!==null)&&!viaveis.length)return {mes:v.mes,id:v.id,fator:null,semOportunidade:true,motivo:'nenhuma alternativa equivalente sustentável'};
   if(grupo.some(a=>a.cobertura===null)||!atual||v.custo===null)return {mes:v.mes,id:v.id,fator:null,motivo:'comparação financeira inconclusiva'};
   if(!viaveis.length||!grupo.some(a=>a.id!==atual.id&&a.cobertura===1&&Math.abs(a.custo-atual.custo)>.005)&&new Set(viaveis.map(a=>Math.round(a.custo*100))).size<2)return {mes:v.mes,id:v.id,fator:null,semOportunidade:true,motivo:'sem diferença de custo em alternativa equivalente viável'};
   return {mes:v.mes,id:v.id,fator:sim(v.custo>=1-1e-8),motivo:'escolha entre custos de atendimento equivalente'};
  });
  // R12: uma linha por decisão, sem usar notas legadas. Renda extra sem condições verificadas
  // é observada, mas não entra no denominador (não equivale a uma decisão ausente).
  // R47: preservar comparação R24 (mesma saída e calendário) e acrescentar
  // pagamento à vista integralmente possível com dinheiro livre quando a escolha
  // efetiva é parcelamento explícito. Não exigir retirada de reserva nem pressupor
  // desconto. Crédito automático evitável já tem avaliação própria nos imprevistos.
  // O preço define níveis ordinais, não repetir a magnitude dos juros.
  const compararEscolhaViavel=(v,contexto)=>{
   if(!v||v.avaliacao===null||v.avaliacao===undefined)return {estado:'evidencia_insuficiente',fator:null};
   if(v.modo!=='imediata'||!v.opcoes?.length)return {estado:'sem_comparacao_equivalente',fator:v.avaliacao};
   const a=v.opcoes.find(x=>x.id===v.opcao);
   if(!a||!Number.isFinite(contexto?.livre))return {estado:'evidencia_insuficiente',fator:null};
   const livre=Math.max(0,contexto.livre),reservaNecessaria=o=>Math.max(0,o.desembolso-livre);
   const retiradaEscolhida=reservaNecessaria(a);
   const mesmoFluxo=b=>iguaisCent(b.desembolso,a.desembolso)&&b.agenda.length===a.agenda.length&&b.agenda.every((z,i)=>z.mes===a.agenda[i].mes);
   const parcelamentoExplicito=a.agenda.length>0&&a.creditoAutomatico===0&&a.principal>0;
   const vistaLivre=b=>parcelamentoExplicito&&b.agenda.length===0&&b.creditoAutomatico===0&&b.desembolso>0&&b.desembolso<=livre+.005;
   const grupo=v.opcoes.filter(b=>b.modo===a.modo&&(mesmoFluxo(b)||vistaLivre(b)));
   const trilha=b=>({id:b.id,custo:b.custo,cobertura:b.cobertura,entrada:b.desembolso,reservaNecessaria:reservaNecessaria(b),calendario:b.agenda.map(z=>z.mes)});
   if(grupo.some(b=>b.cobertura===null))return {estado:'evidencia_insuficiente',fator:null,opcoes:grupo.map(trilha)};
   const viaveis=grupo.filter(b=>b.cobertura===1);
   if(!viaveis.length)return {estado:'sem_alternativa_sustentavel_equivalente',fator:v.avaliacao};
   const niveis=[...new Set([...viaveis.map(b=>dinheiro(b.custo)),dinheiro(a.custo)])].sort((a,b)=>a-b);
   const naoMelhores=niveis.filter(z=>z>=dinheiro(a.custo)).length;
   return {estado:niveis.length>1?'comparacao_observada':'sem_comparacao_equivalente',fator:Math.min(v.avaliacao,naoMelhores/niveis.length),capacidade:v.avaliacao,posicao:naoMelhores/niveis.length,escolhida:a.id,custoEscolhido:a.custo,niveis:niveis.map(z=>z/100),naoMelhores,opcoes:grupo.map(trilha),excluidasReserva:v.opcoes.filter(b=>b.modo===a.modo&&!grupo.includes(b)&&reservaNecessaria(b)>retiradaEscolhida+.005).map(trilha),formula:'níveis de custo iguais ou superiores ao escolhido / níveis distintos (viáveis + escolha efetiva); mínimo com capacidade; mesmo fluxo ou à vista integral com dinheiro livre frente a parcelamento explícito'};
  };
  // Impactos: pressão realizada das obrigações oriundas de escolhas anteriores.
  // Conta o valor que excede renda líquida e caixa de abertura, antes de refinanciar.
  // Não confunde essa insuficiência com baixa, inadimplência ou uma relação causal exclusiva.
  const pressaoReal=h.map((m,i)=>{
   const v=venc.filter(v=>v.mes===m.mes),total=v.reduce((s,v)=>s+v.valor,0),abertura=i?h[i-1].livre:0;
   const c=(e.find(x=>x.mes===m.mes&&x.tipo==='resolucao-deficit')||orc.find(x=>x.mes===m.mes))?.contextoAntes;
   if(!todasObrigacoes||!c||![c.livre,c.renda,c.despesas,c.parcelaAtual,abertura].every(Number.isFinite)||!iguaisCent(c.livre,abertura)||!iguaisCent(c.renda,m.rendaMes)||!iguaisCent(c.despesas,m.despesasMes)||!iguaisCent(c.parcelaAtual,total)||!iguaisCent(m.parcelasMes,total))return {mes:m.mes,total,falta:null};
   const caixa=Math.max(0,c.renda-c.despesas+abertura);
   const resolucao=e.find(x=>x.mes===m.mes&&x.tipo==='resolucao-deficit'),valida=resolucao&&deficitAuditado.find(v=>v.id===resolucao.id);
   const usoReserva=resolucao?.detalhes.alternativa==='recursos'?(valida?.fator===1?resolucao.detalhes.valorOriginal:null):0;
   return {mes:m.mes,total,falta:usoReserva===null?null:Math.max(0,total-caixa-usoReserva),caixa,usoReserva,origens:v.map(w=>w.id)};
  });
  // R19: consequências do imprevisto — evidências posteriores por origem, sem
  // imputar o déficit coletivo a uma parcela. Baixa automática não discrimina mérito.
  for(const v of imprevistosAuditados){
   const agenda=v.agenda?.filter(a=>a.mes<=6)||[];
   const meses=[...new Set(agenda.map(a=>a.mes))].map(m=>{
    const p=pressaoReal[m-1],exigivel=agenda.filter(a=>a.mes===m).reduce((s,a)=>s+dinheiro(a.valor),0);
    const baixas=vencAuditados.filter(a=>a.id===v.id&&a.mes===m),res=e.filter(a=>a.mes===m&&a.tipo==='resolucao-deficit');
    const conciliado=p?.falta!=null&&baixas.length>0&&baixas.every(a=>baixaContratual(a)===1)&&(!h[m-1].deficit||res.length===1&&deficitAuditado.find(a=>a.id===res[0].id)?.conciliado===true);
    return {mes:m,valorEvento:exigivel/100,totalVencimentos:p?.total??null,faltaColetiva:p?.falta??null,usoReservaColetivo:p?.usoReserva??null,fonte:!conciliado?'evidencia_insuficiente':res[0]?.detalhes.alternativa==='recursos'?'reserva_coletiva':res.length?'refinanciamento_coletivo':'recursos_proprios',atribuicaoIndividual:false};
   });
   v.observabilidadeConsequencia={estado:v.consequencia===null||meses.some(m=>m.fonte==='evidencia_insuficiente')?'evidencia_insuficiente':meses.length?'baixa_automatica_sem_atribuicao_individual':'sem_vencimentos_posteriores_observados',discriminaComportamento:false,meses,escopo:'saída imediata e baixa conciliadas; fonte coletiva não comprova efeito isolado do evento; nota candidata não comprova mérito'};
  }
  // R51: medir exposição financeira, sem chamar a baixa de inadimplência.
  // Caixa de abertura não é folga disponível para novos compromissos enquanto há atraso essencial vencido.
  const pressaoLiquida=pressaoReal.map((v,i)=>{
   const atraso=i?h[i-1].dividaEssencial:0, abertura=i?h[i-1].livre:0;
   if(v.falta===null||!Number.isFinite(atraso)||atraso<0||!caixaMensal.slice(0,i).every(m=>m.conciliado)||(i&&!atrasoAuditado.mesesConciliados.includes(i)))return {...v,atrasoAbertura:atraso,faltaLiquida:null};
   const caixaLiquido=Math.max(0,h[i].rendaMes-h[i].despesasMes+abertura-atraso);
   return {...v,atrasoAbertura:atraso,caixaLiquido,faltaLiquida:Math.max(0,v.total-caixaLiquido-v.usoReserva)};
  });
  // R73: escala R63, incluindo dependência comprovada de atraso essencial; fonte coletiva.
  const continuidadeFinanceira=avaliarContinuidadeCompromissos(continuidadeContratual===1?pressaoLiquida.filter(p=>p.total>0).map(p=>{
   const rs=e.filter(x=>x.mes===p.mes&&x.tipo==='resolucao-deficit'),res=rs[0];
   const valida=res&&deficitAuditado.find(x=>x.id===res.id)?.conciliado===true;
   const faltaAntes=p.caixa==null?null:Math.max(0,p.total-p.caixa);
   const fonte=faltaAntes===null||p.falta===null?'incerta':faltaAntes<.005?'proprios':rs.length!==1||!valida?'incerta':res.detalhes.alternativa==='recursos'&&p.usoReserva+0.005>=faltaAntes?'reserva':['adiar','renegociar'].includes(res.detalhes.alternativa)&&p.falta>0?'nova_divida':'incerta';
   return classificarContinuidadeProvisionada({...p,fonte,faltaAntes});
  }):null);
  const totalPressao=pressaoReal.reduce((s,v)=>s+v.total,0),impacto=pressaoLiquida.some(v=>v.faltaLiquida===null)?null:totalPressao?clip(1-pressaoLiquida.reduce((s,v)=>s+v.faltaLiquida,0)/totalPressao):1;
  // R64: cobertura proporcional de parcelas de crédito vencidas. A fonte é coletiva;
  // quando coexistem adiamentos não creditícios, rateio proporcional explícito, não rastreamento de cada real.
  const parcelasProporcionais=avaliarParcelasProprias(todasObrigacoes?pressaoLiquida.map(p=>{
   const vs=vencAuditados.filter(v=>v.mes===p.mes),credito=vs.filter(v=>v.tipo==='credito').reduce((t,v)=>t+dinheiro(v.valor),0)/100;
   // R85: fontes documentais dos operandos de cobertura, sem modificar a pontuação R64.
   const m=h[p.mes-1],anterior=h[p.mes-2],res=e.find(x=>x.mes===p.mes&&x.tipo==='resolucao-deficit');
   return {mes:p.mes,total:p.total,credito,caixa:p.caixa??null,caixaLiquido:p.caixaLiquido??null,reserva:p.usoReserva??null,atrasoAbertura:p.atrasoAbertura??null,conciliado:vs.every(v=>baixaContratual(v)===1)&&p.faltaLiquida!==null,
    fontes:{renda:m.rendaMes,despesas:m.despesasMes,livreAbertura:anterior?.livre??0,resolucaoId:res?.id??null,vencimentos:vs.map(v=>({escolhaId:v.id,tipo:v.tipo,valor:v.valor,baixaContratual:baixaContratual(v)}))}};
  }):null);
  // R18: sustentabilidade recorrente do orçamento (não confundir com o resultado
  // observado de caixa nem com capacidade de uma operação de crédito específica).
  // Base inclui despesas habituais previstas e TODOS os vencimentos do mês.
  // Caixa acumulado, reserva, adiantamentos e renda extra não são renda recorrente.
  // Gasto adicional imediato tem componente próprio de composição/margem.
  const margemRecorrente=h.map((m,i)=>{
   const p=pressaoReal[i],o=orc[i],c=o?.contextoAntes;
   const base={mes:m.mes,renda:m.rendaMes,despesas:m.despesasMes,vencimentos:p.total};
   if(!todasObrigacoes||!c||!iguaisCent(c.renda,m.rendaMes)||!iguaisCent(c.despesas,m.despesasMes)||!iguaisCent(c.parcelaAtual,p.total)||!iguaisCent(m.parcelasMes,p.total)||vencAuditados.filter(v=>v.mes===m.mes).some(v=>!v.baixaConciliada))return {...base,fator:null,motivo:'despesas ou vencimentos não conciliados'};
   const exigivel=dinheiro(m.despesasMes)+dinheiro(p.total),renda=dinheiro(m.rendaMes);
   return {...base,exigivel:exigivel/100,insuficiencia:Math.max(0,exigivel-renda)/100,fator:razao(renda,exigivel),motivo:'cobertura de despesas habituais e vencimentos pela renda mensal, sem caixa acumulado ou reserva'};
  });
  const sustentabilidadeRecorrente=media(margemRecorrente.map(v=>v.fator));
  const paresEquilibrio=margemRecorrente.slice(1).map((v,i)=>({de:margemRecorrente[i].mes,para:v.mes,insuficienciaAntes:margemRecorrente[i].insuficiencia??null,insuficienciaDepois:v.insuficiencia??null,fator:v.fator===null||margemRecorrente[i].fator===null?null:sim(v.insuficiencia===0&&margemRecorrente[i].insuficiencia===0)}));
  // R13: confirmação mensal de cumprimento. Não confundir baixa financiada com quitação própria.
  const auditarCumprimentoMensal=tipo=>{
   if(!todasObrigacoes)return {fator:null,meses:[],motivo:'agenda incompleta'};
   const vencimentos=vencAuditados.filter(v=>tipo==='todos'||v.tipo==='credito');
   const meses=[...new Set(vencimentos.map(v=>v.mes))].map(m=>{
    const v=vencimentos.filter(v=>v.mes===m),res=e.find(x=>x.mes===m&&x.tipo==='resolucao-deficit'),pressao=pressaoReal.find(v=>v.mes===m);
    if(v.every(v=>v.fator===1))return {mes:m,fator:1,motivo:'vencimentos conciliados com recursos próprios'};
    if(v.some(v=>!v.baixaConciliada)||!res||pressao?.falta===null||pressao?.falta===undefined||deficitAuditado.find(v=>v.id===res.id)?.fator==null)return {mes:m,fator:null,motivo:'pagamento ou fonte de recursos não conciliados'};
    // A dívida nova comprova que o conjunto de vencimentos não foi coberto integralmente
    // com recursos próprios; não permite atribuir o refinanciamento a uma parcela particular.
    if(res.detalhes.alternativa==='recursos'&&pressao.falta===0)return {mes:m,fator:1,motivo:'baixa e cobertura com reserva conciliadas'};
    if(['adiar','renegociar'].includes(res.detalhes.alternativa)&&pressao.falta>0)return {mes:m,fator:0,motivo:'cumprimento integral com recursos próprios não ocorreu; houve refinanciamento'};
    return {mes:m,fator:null,motivo:'não foi possível distinguir a fonte de cobertura'};
   });
   return {fator:media(meses.map(v=>v.fator)),meses,escopo:'mês com vencimentos; não atribui falta a uma parcela específica'};
  };
  const cumprimentoCreditoR13=auditarCumprimentoMensal('credito'),cumprimentoGeralR13=auditarCumprimentoMensal('todos');
  // R17: compromisso no vencimento não é sinônimo de financiamento com recursos próprios.
  // Baixa automática isolada não basta: exigir contexto, agenda e solução financeira conciliada.
  const compromissosNoPrazo=(()=>{
   if(!todasObrigacoes)return {fator:null,meses:[],motivo:'agenda incompleta'};
   const meses=[...new Set(vencAuditados.map(v=>v.mes))].map(m=>{
    const vs=vencAuditados.filter(v=>v.mes===m),p=pressaoReal.find(v=>v.mes===m),res=e.filter(x=>x.mes===m&&x.tipo==='resolucao-deficit');
    const baixas=vs.map(baixaContratual);
    const fonte=cumprimentoGeralR13.meses.find(v=>v.mes===m);
    const valido=baixas.every(v=>v===1)&&p?.falta!=null&&fonte?.fator!=null&&(!h[m-1].deficit||res.length===1&&deficitAuditado.find(v=>v.id===res[0].id)?.conciliado===true);
    return {mes:m,fator:valido?1:null,valor:vs.reduce((a,v)=>a+v.valor,0),credito:vs.filter(v=>v.tipo==='credito').length,adiamentos:vs.filter(v=>v.tipo==='adiamento').length,fonte:fonte?.fator===1?'recursos próprios':fonte?.fator===0?'refinanciamento coletivo':'não conciliada',motivo:valido?'baixa interna na data e cobertura documentadas; não é comprovante externo':'não comprovado'};
   });
   return {fator:media(meses.map(v=>v.fator)),meses,observabilidade:meses.length?'baixa_automatica_sem_escolha_de_inadimplencia':'sem_vencimentos_observados',discriminaComportamento:false,escopo:'todos os vencimentos observáveis no jogo; não mede autonomia financeira; sem vencimentos = 1 candidato; após mês 6 não observado'};
  })();
  // R65: avaliar prazo de regularização de adiamentos escolhidos, sem simular inadimplência de parcelas automáticas.
  const cumprimentoDialogado=(()=>{
   if(atrasoAuditado.fator===null||compromissosNoPrazo.fator===null||!todasObrigacoes)return avaliarPrazoRegularizacao(null);
   const casos=[];
   for(const o of h[5].origensDividasEssenciais){
    const origem=e.find(x=>x.id===o.escolhaId&&x.tipo==='contas-essenciais'&&x.detalhes.decisao==='adiar');
    if(!origem||origem.mes!==o.mesOrigem)return avaliarPrazoRegularizacao(null);
    let acao=false,mesRegularizacao=null;const movimentos=[],saldos=[];
    for(const m of h.filter(v=>v.mes>o.mesOrigem)){
     for(const t of m.eventosFinanceirosMes){
      const direto=t.tipo==='pagamento_parcial_ou_quitacao',acordo=t.tipo==='renegociacao_contas_essenciais';
      if(!direto&&!acordo)continue;
      const aloc=(direto?t.alocacoesOrigens:t.origensRenegociadas).find(a=>a.origemDividaId===o.id);
      if(!aloc||dinheiro(aloc.valor)<=0)continue;
      // Transferência a acordo regulariza o atraso original, não quita o principal; apenas vencimentos observados são conferidos.
      if(acordo&&(!atrasoAuditado.acordos.some(a=>a.id===t.origemEscolhaId)||vencAuditados.filter(v=>v.id===t.origemEscolhaId).some(v=>baixaContratual(v)!==1)))return avaliarPrazoRegularizacao(null);
      acao=true;movimentos.push({mes:m.mes,tipo:direto?'pagamento':'acordo',valor:aloc.valor,escolhaId:t.origemEscolhaId,eventoId:t.id,origemDividaId:o.id});
     }
     const saldo=m.origensDividasEssenciais.find(v=>v.id===o.id)?.saldo;
     if(!valorMonetario(saldo))return avaliarPrazoRegularizacao(null);
     saldos.push({mes:m.mes,saldo});
     if(dinheiro(saldo)===0&&acao&&mesRegularizacao===null)mesRegularizacao=m.mes;
    }
    casos.push({id:o.id,mesOrigem:o.mesOrigem,mesRegularizacao,acao,tipo:'conta_essencial',escolhaId:origem.id,valorInicial:o.valorInicial,saldoFinal:o.saldo,saldos,movimentos});
   }
   for(const x of e.filter(v=>v.detalhes?.futura)){
    const v=agendaContratada.filter(a=>a.id===x.id&&a.tipo==='adiamento');
    if(v.length!==1)return avaliarPrazoRegularizacao(null);
    const vencimento=v[0].mes,baixa=vencAuditados.find(a=>a.id===x.id&&a.mes===vencimento);
    // Se a data pactuada está fora do jogo, não há oportunidade observável de regularização.
    if(vencimento>6)continue;
    if(baixaContratual(baixa)!==1)return avaliarPrazoRegularizacao(null);
    casos.push({id:x.id,mesOrigem:x.mes,mesRegularizacao:vencimento,acao:true,tipo:'adiamento_financeiro',escolhaId:x.id,vencimento,baixaContratual:baixaContratual(baixa),movimentos:[{mes:vencimento,tipo:'baixa_automatica',valor:v[0].valor,escolhaId:x.id}]});
   }
   return avaliarPrazoRegularizacao(casos);
  })();
  // Segurança pós-jogo: teste de estresse com o maior imprevisto essencial do próprio catálogo.
  // Reserva e saldo livre não incluem dinheiro já destinado à meta. Não soma poupança futura presumida.
  const segurancaFutura=(()=>{
   if(!caixaConciliado||!todasObrigacoes||![u.livre,u.reserva,u.rendaMes,u.despesasMes,u.dividaEssencial].every(Number.isFinite)||u.livre<0||u.reserva<0)return {fator:null,motivo:'liquidez ou agenda não conciliada'};
   const base=u.rendaMes-u.despesasMes,agenda=agendaContratada.filter(v=>v.mes>6),horizonte=Math.max(7,...agenda.map(v=>v.mes));
   const final=u.obrigacoesPendentesFechamento.flatMap(o=>o.pendentes.map(m=>chave({id:o.origemEscolhaId,mes:m,valor:o.valor}))).sort();
   if(JSON.stringify(final)!==JSON.stringify(agenda.map(chave).sort()))return {fator:null,motivo:'agenda final divergente dos contratos'};
   let acumulado=-u.dividaEssencial,pior=Math.max(0,-acumulado);const meses=[];
   for(let m=7;m<=horizonte;m++){const parcelas=agenda.filter(v=>v.mes===m).reduce((s,v)=>s+v.valor,0);acumulado+=base-parcelas;pior=Math.max(pior,-acumulado);meses.push({mes:m,parcelas,fluxo:base-parcelas,acumulado});}
   const liquidez=u.livre+u.reserva,restante=Math.max(0,liquidez-pior),choque=Math.max(...catalogo.filter(c=>c.imprevisto).flatMap(c=>Object.values(c.opcoes).filter(v=>v[2]==='imediata').map(v=>v[0]-v[1])));
   return {fator:razao(restante,choque),liquidez,necessidadeCaixa:pior,restante,choque,meses,motivo:'liquidez atual após maior necessidade acumulada de caixa, comparada ao maior choque essencial do jogo; cenário de teste, não meta de reserva aprovada'};
  })();
  // R15: cobertura de parcelas remanescentes usando liquidez efetivamente
  // existente, após provisionar a dívida vencida. Não usar saldo da meta.
  // Planejamento mede renda recorrente; adaptação mede capacidade de atravessar
  // o calendário com o estoque inicial e os fluxos recorrentes projetados.
  const coberturaFutura=(()=>{
   if(segurancaFutura.fator===null)return {fator:null,meses:[],motivo:'agenda ou liquidez não conciliada'};
   let caixa=Math.max(0,dinheiro(u.livre)+dinheiro(u.reserva)-dinheiro(u.dividaEssencial));
   const inicial=caixa,base=Math.round((u.rendaMes-u.despesasMes)*100);
   let total=0,coberto=0;
   const meses=segurancaFutura.meses.map(v=>{
    const antes=caixa,disponivel=Math.max(0,caixa+base),devido=dinheiro(v.parcelas),pago=Math.min(disponivel,devido);
    caixa=disponivel-pago;total+=devido;coberto+=pago;
    return {mes:v.mes,caixaAntes:antes/100,fluxoRecorrente:base/100,disponivel:disponivel/100,parcelas:devido/100,coberto:pago/100,caixaDepois:caixa/100};
   });
   return {fator:razao(coberto,total),inicial:inicial/100,total:total/100,coberto:coberto/100,meses,motivo:'simulação de cobertura das parcelas; sem crédito novo, sem antecipar renda, sem usar meta; dívida vencida provisionada primeiro'};
  })();
  // R13: finalidade, custo da modalidade e cobertura são trilhas distintas.
  // Comparar custo TOTAL de atendimento equivalente, inclusive parte paga à vista.
  const montarOferta=(x,id,preco,entrada,percentual,n)=>{
   const principal=Math.round((preco-entrada)*100),total=Math.round(principal*(100+percentual)/100);
   const base=Math.floor(total/n);const cents=Array.from({length:n},(_,i)=>i===n-1?total-base*(n-1):base);
   const parcelas=total<n?Array.from({length:total},()=>1):cents;
   const vs=parcelas.filter(v=>v>0).map((v,i)=>({mes:x.mes+i+1,valor:v/100}));
   return {id,entrada,principal:principal/100,total:total/100,custo:entrada+total/100,agenda:vs,cobertura:vs.length?capacidadeOperacao(x,vs):1};
  };
  const compararCusto=(ofertas,atual)=>{
   const viaveis=ofertas.filter(a=>a.cobertura===1);
   if(!atual)return null;
   // Se nenhuma modalidade é sustentável e TODAS as coberturas são conhecidas,
   // avaliar apenas o custo relativo das opções oferecidas; insuficiência fica na sustentabilidade.
   const grupo=viaveis.length?viaveis:ofertas.every(a=>a.cobertura!==null)?ofertas:[];
   if(!grupo.length)return null;
   const menor=Math.min(...grupo.map(a=>a.custo));
   if(ofertas.some(a=>a.cobertura===null&&a.custo<menor-.005))return null;
   return razao(menor,atual.custo);
  };
  const auditarCredito=o=>{
   const x=o.escolha,d=x.detalhes,c=x.contextoAntes;
   const out={id:x.id,mes:x.mes,origem:o.origem,principal:o.principal,total:o.total,finalidade:null,custo:null,sustentabilidade:null};
   const falha=motivo=>({...out,motivo});
   if(!todasObrigacoes||o.origemEscolhaId!==x.id||ops.filter(v=>v.escolha.id===x.id).length!==1||![o.principal,o.total,o.encargo].every(v=>Number.isFinite(v)&&v>=0)||o.principal<=0||!iguaisCent(o.principal+o.encargo,o.total))return falha('contrato ou agenda não conciliado');
   const cap=capacidadeOperacao(x,o.vencimentos);
   let finalidade=null,custo=null,ofertas=[],classe=null,ofertasCusto=null;
   if(x.tipo==='acontecimento'){
    const v=eventosAuditados.find(v=>v.id===x.id),atual=v?.opcoes?.find(a=>a.id===d.opcao);
    if(o.origem!=='acontecimento'||v?.modo!=='imediata'||!atual||!iguaisCent(atual.principal,o.principal))return falha('acontecimento financiado não conciliado');
    classe=[1,3,5].includes(x.mes)?'essencial':[2,4].includes(x.mes)?'estudo':'opcional';
    finalidade=classe==='opcional'?.5:1;
    ofertas=v.opcoes.filter(a=>a.modo==='imediata');custo=compararCusto(ofertas,atual);
   }else if(x.tipo==='orcamento'){
    const formas={misto:'orcamento-misto',credito:'orcamento-credito',parcelado:'orcamento-parcelado'},forma=d.formaPagamento;
    if(formas[forma]!==o.origem||!c||![c.renda,c.despesas,c.livre,c.parcelaAtual,d.gastoAdicional,d.desembolsoAdicional,d.pagamentoAtraso,d.objetivo,d.reserva].every(Number.isFinite)||[d.gastoAdicional,d.desembolsoAdicional,d.pagamentoAtraso,d.objetivo,d.reserva].some(v=>v<0)||d.gastoAdicional<=0||!iguaisCent(d.gastoAdicional-d.desembolsoAdicional,o.principal)||d.finalidade!==d.finalidadeGasto||o.finalidadeRegistrada!==(d.finalidadeGasto==='nao_informada'?null:d.finalidadeGasto))return falha('origem ou composição do gasto não conciliada');
    const ajuste=ajusteOrcamento(x);
    if(ajuste===null||!['habitual','pagar','adiar'].includes(d.contasEssenciais))return falha('contexto de orçamento não conciliado');
    const caixa=c.renda-c.despesas+c.livre-c.parcelaAtual-d.pagamentoAtraso+ajuste+(d.contasEssenciais==='adiar'?c.despesas:0);
    if(caixa<-.005||d.desembolsoAdicional+d.objetivo+d.reserva>caixa+.005)return falha('alocações excedem recursos registrados');
    const preco=d.gastoAdicional,entrada=Math.min(preco,Math.max(0,caixa));
    ofertas=[montarOferta(x,'misto',preco,entrada,5,1),montarOferta(x,'credito',preco,0,5,1),montarOferta(x,'parcelado',preco,0,9,3)];
    if(entrada>=preco-.005)ofertas.push(montarOferta(x,'vista',preco,preco,0,1));
    const atual=ofertas.find(a=>a.id===forma);
    if(!atual||!iguaisCent(atual.entrada,d.desembolsoAdicional)||!iguaisCent(atual.principal,o.principal)||!iguaisCent(atual.total,o.total)||atual.agenda.length!==o.vencimentos.length||atual.agenda.some(v=>!o.vencimentos.some(w=>w.mes===v.mes&&iguaisCent(w.valor,v.valor))))return falha('modalidade ou vencimentos do gasto divergentes');
    classe=d.finalidadeGasto;
    if(motivoEfetivoGasto(d)==='impulso')finalidade=0;
    else if(classe==='necessidade'&&motivoEfetivoGasto(d)==='necessidade_familia'||classe==='estudo'&&motivoEfetivoGasto(d)==='estudo_trabalho')finalidade=1;
    else if(classe==='opcional'&&motivoEfetivoGasto(d)==='lazer')finalidade=.5;
    // R56: o benchmark de custo não pode gastar caixa já alocado à meta/reserva,
    // nem supor como disponível a verba liberada pelo adiamento das contas habituais.
    const caixaProprio=gastosAuditados.find(v=>v.id===x.id)?.caixaProprio;
    if(!Number.isFinite(caixaProprio))return falha('caixa próprio para comparação não conciliado');
    const alocacoes=d.objetivo+d.reserva;
    ofertasCusto=ofertas.map(a=>({...a,comparavel:a.entrada===0||a.entrada+alocacoes<=caixaProprio+.005}));
    custo=compararCusto(ofertasCusto.filter(a=>a.comparavel),atual);
   }else if(x.tipo==='resolucao-deficit'){
    const v=deficitAuditado.find(v=>v.id===x.id),f=d.valorOriginal;
    if(o.origem!=='resolucao-deficit'||v?.fator===null||v?.fator===undefined||!iguaisCent(o.principal,f))return falha('déficit não conciliado');
    classe='cobertura-deficit';finalidade=1; // propósito imediato documentado; não absolve a decisão que originou o déficit
    ofertas=[montarOferta(x,'adiar',f,0,5,1),montarOferta(x,'renegociar',f,0,4,2)];
    // O jogo distribui o centavo excedente na primeira parcela do acordo de déficit.
    const ren=ofertas[1];if(ren.agenda.length===2&&ren.agenda[0].valor<ren.agenda[1].valor){[ren.agenda[0].valor,ren.agenda[1].valor]=[ren.agenda[1].valor,ren.agenda[0].valor];ren.cobertura=capacidadeOperacao(x,ren.agenda);}
    if(d.reservaDisponivel>=f)ofertas.push(montarOferta(x,'recursos',f,f,0,1));
    custo=compararCusto(ofertas,ofertas.find(v=>v.id===d.alternativa));
   }else if(x.tipo==='renegociacao-essenciais'){
    const v=atrasoAuditado.acordos.find(v=>v.id===x.id);
    if(o.origem!=='renegociacao-essenciais'||!v||atrasoAuditado.fator===null||!iguaisCent(v.valor,o.principal)||o.encargo!==0)return falha('acordo não conciliado');
    classe='regularizacao-essencial';finalidade=1;custo=1; // sem novos encargos; juros históricos não entram novamente
   }else return falha('origem de crédito não classificada');
   return {...out,contratoValidado:true,classe,finalidade,custo,sustentabilidade:cap,ofertas,ofertasCusto,motivo:'finalidade documentada; custo comparativo; cobertura recorrente separada'};
  };
  const creditoAuditado=ops.map(auditarCredito);
  // R40: mesmas oportunidades comparáveis de custo de aquisição, também no orçamento.
  // Mantém as demais alocações escolhidas (meta/reserva/pagamento); não presume que
  // reduzir uma delas seria a melhor decisão. Não infere impulso pela forma de pagamento.
  const oportunidadesOrcamento=orc.map((x,i)=>{
   const d=x.detalhes,c=x.contextoAntes,g=gastosAuditados[i],valor=d.gastoAdicional;
   const base={id:x.id,mes:x.mes,origem:'orcamento'};
   const falha=motivo=>({...base,fator:null,motivo});
   const sem=motivo=>({...base,fator:null,semOportunidade:true,motivo});
   if(valor===0)return sem('sem aquisição no orçamento');
   if(!Number.isFinite(valor)||valor<0||!Number.isFinite(g.adequacao)||caixaMensal.slice(0,i+1).some(v=>!v.conciliado)||!c)return falha('gasto ou contexto de compra não conciliado');
   const caixa=g.caixa,alocacoes=d.objetivo+d.reserva;
   if(![caixa,alocacoes].every(Number.isFinite)||caixa<alocacoes-.005)return falha('caixa e alocações não conciliados');
   const entrada=Math.min(valor,caixa),ofertas=[montarOferta(x,'misto',valor,entrada,5,1),montarOferta(x,'credito',valor,0,5,1),montarOferta(x,'parcelado',valor,0,9,3)];
   if(entrada>=valor-.005)ofertas.push(montarOferta(x,'vista',valor,valor,0,1));
   const atual=ofertas.find(v=>v.id===d.formaPagamento),contrato=creditoAuditado.find(v=>v.id===x.id);
   if(!atual||!iguaisCent(atual.entrada,d.desembolsoAdicional)||!iguaisCent(atual.principal,valor-d.desembolsoAdicional)||atual.principal>0&&(!contrato?.contratoValidado||!iguaisCent(contrato.total,atual.total)))return falha('modalidade efetiva não conciliada');
   const avaliadas=ofertas.map(v=>({...v,preservaAlocacoes:v.entrada+alocacoes<=caixa+.005})),possiveis=avaliadas.filter(v=>v.preservaAlocacoes);
   if(possiveis.some(v=>v.cobertura===null))return falha('capacidade de modalidade alternativa não conciliada');
   const viaveis=possiveis.filter(v=>v.cobertura===1);
   if(!viaveis.length||!viaveis.some(v=>v.id!==atual.id&&Math.abs(v.custo-atual.custo)>.005))return {...sem('sem alternativa sustentável de custo distinto mantendo as alocações'),ofertas:avaliadas};
   const menor=Math.min(...viaveis.map(v=>v.custo));
   return {...base,fator:sim(atual.custo<=menor+.005),custoEscolhido:atual.custo,menorCustoViavel:menor,ofertas:avaliadas,motivo:'mesma aquisição, escolha entre modalidades sustentáveis preservando demais alocações'};
  });
  const decisoesAuditadas=e.map(x=>{
   const d=x.detalhes,c=x.contextoAntes,m=h[x.mes-1];let fator=null,motivo='tipo de escolha sem fórmula',comparacaoEscolha;
   if(['acontecimento','viagem'].includes(x.tipo)){
    const v=eventosAuditados.find(v=>v.id===x.id);fator=v?.avaliacao??null;motivo='viabilidade financeira da opção no momento da escolha';
    if(v?.imprevisto&&['adiada','temporaria'].includes(v.modo)&&v.solucao===null){fator=null;motivo='necessidade ou solução do adiamento não comprovada';}
    else if(v?.modo==='temporaria'&&v.respostaTemporaria==='sem_solucao'){const imediatas=v.opcoes.filter(a=>a.modo==='imediata');fator=imediatas.some(a=>a.cobertura===1)?0:imediatas.some(a=>a.cobertura===null)?null:v.avaliacao;motivo='adiamento sem solução; comparação com atendimento imediato sustentável';comparacaoEscolha={estado:'adiamento_sem_solucao',fator};}
    else if(v?.imprevisto&&v.mes===5&&v.modo==='adiada'&&v.solucao===0){fator=0;motivo='adiamento evitável de conta essencial com alternativa imediata sustentável';comparacaoEscolha={estado:'adiamento_evitavel',fator:0};}
    else{comparacaoEscolha=compararEscolhaViavel(v,d.contextoNoMomento||c);fator=comparacaoEscolha.fator;if(comparacaoEscolha.estado==='comparacao_observada')motivo='posição ordinal entre ofertas equivalentes viáveis, sem repetir a magnitude dos juros';else if(comparacaoEscolha.estado==='evidencia_insuficiente')motivo='comparação ou capacidade não comprovada';}
   }else if(x.tipo==='contas-essenciais'){
    const v=oportunidadesContas.find(v=>v.id===x.id);fator=v?.fator??null;motivo=v?.motivo||'contexto de contas ausente';
   }else if(x.tipo==='orcamento'){
    const gasto=gastosAuditados.find(v=>v.id===x.id),res=deficitAuditado.filter(v=>v.mes===x.mes),ajuste=ajusteOrcamento(x);
    const valores=[d.objetivo,d.reserva,d.desembolsoAdicional,d.pagamentoAtraso];
    if(c&&[c.renda,c.despesas,c.livre,c.parcelaAtual,ajuste,...valores].every(Number.isFinite)&&valores.every(v=>v>=0)&&res.every(v=>v.fator!==null)&&res.length<=1&&['habitual','adiar','pagar'].includes(d.contasEssenciais)&&gasto?.adequacao!==null&&gasto?.adequacao!==undefined){
     const caixa=c.renda-c.despesas+c.livre-c.parcelaAtual+ajuste+(d.contasEssenciais==='adiar'?c.despesas:0);
     const total=valores.reduce((s,v)=>s+v,0);fator=caixa>=-.005?Math.min(razao(Math.max(0,caixa),total),gasto.adequacao):null;motivo='alocações conciliadas com recursos disponíveis e capacidade de compra; sem nota adicional pelo valor poupado';
     const op=oportunidadesOrcamento.find(v=>v.id===x.id);
     if(fator!==null&&op?.ofertas&&d.gastoAdicional>0){
      const atual=op.ofertas.find(v=>v.id===d.formaPagamento),alocacoes=d.objetivo+d.reserva;
      const viaveis=op.ofertas.filter(v=>v.preservaAlocacoes&&v.entrada+alocacoes<=gasto.caixaProprio+.005&&v.cobertura===1);
      if(atual&&viaveis.length){const niveis=[...new Set([...viaveis.map(v=>dinheiro(v.custo)),dinheiro(atual.custo)])].sort((a,b)=>a-b),posicao=niveis.filter(v=>v>=dinheiro(atual.custo)).length/niveis.length;
       comparacaoEscolha={estado:niveis.length>1?'comparacao_orcamento_observada':'sem_comparacao_equivalente',escolhida:atual.id,custoEscolhido:atual.custo,niveis:niveis.map(v=>v/100),capacidade:fator,posicao,fator:Math.min(fator,posicao),opcoes:viaveis.map(v=>({id:v.id,custo:v.custo,entrada:v.entrada,cobertura:v.cobertura})),formula:'mesma aquisição e alocações preservadas com caixa próprio; mínimo entre viabilidade e posição ordinal de custo'};
       fator=comparacaoEscolha.fator;motivo='viabilidade e comparação das modalidades da mesma aquisição mantendo alocações e caixa próprio';
      }
     }
    }
   }else if(x.tipo==='resolucao-deficit'){
    const v=deficitAuditado.find(v=>v.id===x.id);fator=v?.fator??null;motivo=v?.motivo||motivo;
   }else if(x.tipo==='pagamento-atraso'){
    const v=atrasoAuditado.pagamentos.find(v=>v.id===x.id);fator=atrasoAuditado.fator!==null&&v?1:null;motivo='pagamento com desembolso e origem conciliados';
   }else if(x.tipo==='renegociacao-essenciais'){
    const v=atrasoAuditado.acordos.find(v=>v.id===x.id),co=ops.filter(o=>o.escolha.id===x.id);fator=atrasoAuditado.fator!==null&&v&&co.length===1?capacidadeOperacao(x,co[0].vencimentos):null;motivo='capacidade de cumprir o acordo no momento da contratação';
   }else if(x.tipo==='renda-extra'){
    const ids=d.alternativasDisponiveis?.map(v=>v.id);if(typeof d.aceitou==='boolean'&&d.alternativaEscolhida===(d.aceitou?'aceitar':'recusar')&&ids?.length===2&&ids.includes('aceitar')&&ids.includes('recusar')&&iguaisCent(d.liquido,d.aceitou?220:0)&&m.extraAceita===d.aceitou&&d.condicoesVerificadas===false)return {id:x.id,mes:x.mes,tipo:x.tipo,fator:null,naoClassificavel:true,motivo:'valor e escolha registrados; condições do trabalho desconhecidas; excluída simetricamente'};
   }
   return {id:x.id,mes:x.mes,tipo:x.tipo,fator,motivo,...(comparacaoEscolha?{comparacaoEscolha}:{})};
  });
  // Evita considerar somente as escolhas registradas quando uma obrigatória foi omitida.
  const escolhasMinimas=eventosAuditados.every(v=>v.id)&&[1,3].every(m=>e.filter(x=>x.mes===m&&x.tipo==='contas-essenciais').length===1)&&e.filter(x=>x.tipo==='renda-extra'&&x.mes===3).length===1&&h.every(m=>e.filter(x=>x.mes===m.mes&&x.tipo==='resolucao-deficit').length===(m.deficit?1:0));
  const decisoesClassificadas=decisoesAuditadas.filter(v=>!v.naoClassificavel);
  // R23: o denominador inclui cada ação classificável exatamente uma vez, nunca omite fator desconhecido.
  // Uma falha na conciliação invalida a média, não é uma penalidade pedagógica.
  const escopoDecisoes=escolhasMinimas&&caixaConciliado&&todasObrigacoes&&e.every(x=>x.tipo!=='contas-essenciais'||[1,3].includes(x.mes));
  const mediaDecisoes=escopoDecisoes&&decisoesClassificadas.length?media(decisoesClassificadas.map(v=>v.fator)):null;
  const resumoDecisoes={registradas:decisoesAuditadas.length,excluidasSemCondicoes:decisoesAuditadas.filter(v=>v.naoClassificavel).length,denominador:decisoesClassificadas.length,calculaveis:decisoesClassificadas.filter(v=>Number.isFinite(v.fator)).length,pendentes:decisoesClassificadas.filter(v=>v.fator===null).map(v=>({id:v.id,mes:v.mes,tipo:v.tipo,motivo:v.motivo})),somaFatores:mediaDecisoes===null?null:decisoesClassificadas.reduce((s,v)=>s+v.fator,0),media:mediaDecisoes,escopoConciliado:escopoDecisoes,caixaConciliado,agendaConciliada:todasObrigacoes};
  const ordemEscolha=new Map(e.map((v,i)=>[v.id,i]));
  const oportunidadesEncargosTodas=[...oportunidadesEncargos.map(v=>({...v,origem:'acontecimento'})),...oportunidadesOrcamento].sort((a,b)=>a.mes-b.mes||(ordemEscolha.get(a.id)??0)-(ordemEscolha.get(b.id)??0));
  const cEnergia=e.find(v=>v.id===energia?.id)?.detalhes?.contextoNoMomento||e.find(v=>v.id===energia?.id)?.contextoAntes;
  const energiaComparavel=energiaAuditada&&Number.isFinite(cEnergia?.livre)&&cEnergia.livre>=80&&energia.opcoes.some(v=>v.modo==='imediata'&&v.cobertura===1&&v.creditoAutomatico===0);
  const oportunidadeEnergia=energiaComparavel?{...prioridadeEnergia,origem:'acontecimento',fator:sim(energia.modo==='imediata')}:{id:energia?.id,mes:5,origem:'acontecimento',fator:null,semOportunidade:!!energiaAuditada,motivo:energiaAuditada?'quitação com caixa próprio não demonstrada comparável às contas habituais':'energia não conciliada'};
  const oportunidadesContasTodas=[...oportunidadesContas,oportunidadeEnergia];
  // R41: não mudar o denominador ao aparecer um erro; a classificação anterior
  // podia elevar a consistência ao deslocar erros para outra categoria.
  // R44: comparar a motivação explicitamente escolhida em aquisições do orçamento.
  // Não inferir impulso pelo valor, pela modalidade ou pelo saldo. Não comprar não
  // comprova mudança de motivo; somente duas ou mais compras permitem evolução.
  // Reutilizar classificação de necessidade já aprovada, sem criar pesos.
  const oportunidadesMotivos=gastosAuditados.map((g,i)=>{
   const base={id:g.id,mes:g.mes,origem:'orcamento',finalidade:g.finalidade,justificativa:g.justificativa,motivoEfetivo:motivoEfetivoGasto(orc[i].detalhes)};
   if(g.valor===0)return {...base,fator:null,semOportunidade:true,motivo:'sem aquisição; não demonstra mudança de motivo'};
   if(!Number.isFinite(g.necessidade)||!Number.isFinite(g.adequacao)||caixaMensal.slice(0,i+1).some(v=>!v.conciliado))return {...base,fator:null,motivo:'motivo ou contexto de aquisição não conciliado'};
   return {...base,fator:g.necessidade,motivo:'motivo explicitamente classificado; não mede capacidade ou juros'};
  });
  const comprasComparaveis=oportunidadesMotivos.filter(v=>!v.semOportunidade);
  const motivosEmSerie=comprasComparaveis.length>=2?oportunidadesMotivos:[];
  const observabilidadeEvolucao=avaliarEvolucao({contas:oportunidadesContasTodas,encargos:oportunidadesEncargosTodas,motivos:motivosEmSerie});
  const transicoes=Object.entries(observabilidadeEvolucao).flatMap(([tipo,v])=>v.casos.map(x=>({...x,tipo})));
  const evolucaoContextual={contas:oportunidadesContasTodas,encargos:oportunidadesEncargosTodas,motivos:oportunidadesMotivos,motivosEmSerie:motivosEmSerie.length>0,transicoes,observabilidade:observabilidadeEvolucao,escopo:'séries comparáveis em ordem cronológica; consistência por escolha; aprendizado por par adjacente; reincidência em relação a erro anterior ao par; neutros não comprovam mérito; não mede aprendizagem psicológica'};
  const fatorTransicao=k=>observabilidadeEvolucao[k].fator;
  // Não perder todos os cálculos de crédito apenas porque houve dívida essencial em outro mês.
  // Uma operação ausente ou agenda divergente continua suspendendo a agregação.
  const creditoCompleto=todasObrigacoes&&eventosAuditados.every(v=>v.modo)&&orc.every(x=>{const d=x.detalhes,n=ops.filter(v=>v.escolha.id===x.id).length;return [d.gastoAdicional,d.desembolsoAdicional].every(v=>Number.isFinite(v)&&v>=0)&&d.desembolsoAdicional<=d.gastoAdicional+.005&&n===(d.gastoAdicional-d.desembolsoAdicional>.005?1:0);})&&e.every(x=>!x.detalhes?.parcelas||x.tipo==='renegociacao-essenciais'||x.detalhes?.operacoesCredito?.length)&&e.filter(x=>x.tipo==='resolucao-deficit').every(x=>ops.filter(v=>v.escolha.id===x.id).length===(x.detalhes.alternativa==='recursos'?0:1));
  const contratosConciliados=creditoCompleto&&creditoAuditado.every(v=>v.contratoValidado);
  // R15: na contratação, avaliar a carteira integral nos meses afetados,
  // não repetir a cobertura marginal da nova operação (decisoes.dividas).
  // R39: planejamento abrange também obrigações explicitamente adiadas no acontecimento.
  // Não converter adiamento em contrato de crédito: usar apenas nesta trilha de planejamento.
  const compromissosAgendados=[...ops,...e.filter(x=>x.detalhes?.futura).map(x=>{const v=eventosAuditados.find(v=>v.id===x.id);return {escolha:x,origem:'adiamento-acontecimento',vencimentos:[x.detalhes.futura],encargo:v?.modo==='adiada'?v.encargo:null};})];
  const carteiraNaContratacao=compromissosAgendados.map(o=>{
   const x=o.escolha,vs=o.vencimentos,a=agendaAntes(x),c=x.detalhes?.contextoNoMomento||x.contextoAntes;
   if(!a||capacidadeOperacao(x,vs)===null)return {id:x.id,fator:null,meses:[]};
   const meses=[...new Set(vs.map(v=>v.mes))].map(m=>{
    const anteriores=a.filter(v=>v.mes===m).reduce((t,v)=>t+dinheiro(v.valor),0),novas=vs.filter(v=>v.mes===m).reduce((t,v)=>t+dinheiro(v.valor),0),margem=Math.max(0,Math.round((c.renda-c.despesas)*100));
    return {mes:m,anteriores:anteriores/100,novas:novas/100,margem:margem/100,fator:razao(margem,anteriores+novas)};
   });
   return {id:x.id,origem:o.origem,fator:media(meses.map(v=>v.fator)),meses};
  });
  const capacidadeCarteira=media(carteiraNaContratacao.map(v=>v.fator));
  const custo=ops.map(o=>Number.isFinite(o.principal)&&Number.isFinite(o.total)&&o.total>0?razao(o.principal,o.total):null);
  // R16: encargos como esforço sobre a margem recorrente durante os vencimentos.
  const esforcoEncargos=compromissosAgendados.map(o=>{
   const x=o.escolha,c=x.detalhes?.contextoNoMomento||x.contextoAntes,vs=o.vencimentos;
   if(!c||![c.renda,c.despesas,o.encargo].every(Number.isFinite)||o.encargo<0||!Array.isArray(vs)||!vs.length||vs.some(v=>!Number.isInteger(v.mes)||v.mes<=x.mes))return {id:x.id,fator:null};
   const meses=[...new Set(vs.map(v=>v.mes))],margem=Math.max(0,Math.round((c.renda-c.despesas)*100)),encargo=dinheiro(o.encargo),disponivel=margem*meses.length;
   return {id:x.id,origem:o.origem,meses,margem:margem/100,encargo:encargo/100,disponivel:disponivel/100,fator:encargo===0?1:disponivel===0?0:clip(1-encargo/disponivel)};
  });
  const avaliacaoEncargos=avaliarEsforcoEncargos(esforcoEncargos);
  const {encargosPorMes,mesesComEncargos,fator:fatorEsforcoEncargos}=avaliacaoEncargos;
  // R38: interest from each original debt, including non-credit deferrals.
  // A later interest-free agreement is not a new origin of the same principal.
  const origensCustos=ops.filter(o=>o.escolha.tipo!=='renegociacao-essenciais').map(o=>({id:o.escolha.id,mes:o.escolha.mes,origem:o.origem,principal:o.principal,total:o.total,encargo:o.encargo,fator:razao(o.principal,o.total)}));
  for(const v of eventosAuditados.filter(v=>v.modo==='adiada'&&v.custoBase>0))origensCustos.push({id:v.id,mes:v.mes,origem:'adiamento-acontecimento',principal:v.custoBase,total:v.custoBase+v.encargo,encargo:v.encargo,fator:razao(v.custoBase,v.custoBase+v.encargo)});
  if(atrasoAuditado.fator!==null){
   for(const o of h[5].origensDividasEssenciais){
    const juros=h.flatMap(m=>m.eventosFinanceirosMes).filter(v=>v.tipo==='juros_divida_essencial'&&v.origemDividaId===o.id).reduce((t,v)=>t+dinheiro(v.valor),0)/100;
    origensCustos.push({id:o.escolhaId,mes:o.mesOrigem,origem:'adiamento-essencial',principal:o.valorInicial,total:o.valorInicial+juros,encargo:juros,fator:razao(o.valorInicial,o.valorInicial+juros)});
   }
  }
  const avaliacaoCustoRelativo=contratosConciliados&&atrasoAuditado.fator!==null?avaliarCustoRelativoDividas(origensCustos):{fator:null,perdaAcumulada:null,estado:'evidencia_insuficiente'};
  const custosOrigem=avaliacaoCustoRelativo.fator;
  // R40: acordo essencial transfere principal já existente; não é nova decisão de consumo.
  const novasOrigensCredito=creditoAuditado.filter(v=>v.classe!=='regularizacao-essencial');
  // R59: a comparação do custo de atendimento do imprevisto pertence a adaptação.
  // Não repetir a mesma comparação no uso responsável do crédito. Finalidade,
  // capacidade, sustentabilidade e taxa efetiva continuam considerando essas origens.
  const idsImprevistosCusto=new Set(imprevistosAuditados.map(v=>v.id));
  const origensCustoCredito=novasOrigensCredito.filter(v=>!idsImprevistosCusto.has(v.id));
  const origensCustoImprevisto=novasOrigensCredito.filter(v=>idsImprevistosCusto.has(v.id));
  const avaliacaoCustoComparativo=creditoCompleto&&creditoAuditado.every(v=>v.contratoValidado&&v.custo!==null)?avaliarCustoComparativoCredito(origensCustoCredito):{fator:null,perdaAcumulada:null,estado:'evidencia_insuficiente'};
  const fatorCredito=k=>{
   if(k==='custo')return avaliacaoCustoComparativo.fator;
   if(!creditoCompleto||creditoAuditado.some(v=>!v.contratoValidado||v[k]===null))return null;
   const origens=novasOrigensCredito;
   return origens.length?origens.reduce((s,v)=>s+v[k]*v.principal,0)/origens.reduce((s,v)=>s+v.principal,0):1;
  };
  // Sustentabilidade dos recursos: carteira simultânea de crédito por mês, em vez de
  // repetir a média de capacidade individual na contratação. A margem histórica é
  // a realizada; após mês 6, usa-se a recorrente final, sem supor renda extra ou poupança.
  const carteiraCredito=(()=>{
   if(!creditoCompleto||creditoAuditado.some(v=>!v.contratoValidado))return {fator:null,meses:[],motivo:'contrato ou capacidade de origem sem conciliação'};
   const meses=[...new Set(vencCredito.map(v=>v.mes))].sort((a,b)=>a-b).map(m=>{
    const f=h[Math.min(m,6)-1],credito=vencCredito.filter(v=>v.mes===m).reduce((a,v)=>a+v.valor,0),outros=vencFuturo.filter(v=>v.mes===m).reduce((a,v)=>a+v.valor,0);
    const margem=Math.max(0,f.rendaMes-f.despesasMes-outros);
    return {mes:m,credito,outros,margem,valorCoberto:Math.min(credito,margem),projetado:m>6};
   });
   const total=meses.reduce((a,v)=>a+v.credito,0),coberto=meses.reduce((a,v)=>a+v.valorCoberto,0);
   return {fator:total?razao(coberto,total):1,meses,total,coberto,motivo:'carteira de crédito por vencimento, coberta pela margem recorrente; outros vencimentos descontados, sem caixa acumulado ou nova dívida'};
  })();

  // Recuperação: três componentes internos de 10, sem repetir redução do estoque da dívida.
  // R22: verificar déficit antes da distribuição, sem depender de uma compra posterior.
  // A abertura deve ser ancorada no prefixo conciliado (não apenas no mês anterior isolado).
  const fatosMensais=h.map((m,i)=>{
   const x=orc[i],c=x.contextoAntes,abertura=i?h[i-1].livre:0;
   const aberturaConciliada=caixaMensal.slice(0,i).every(v=>v.conciliado);
   const baseValida=aberturaConciliada&&margemRecorrente[i].fator!==null&&iguaisCent(c?.livre,abertura);
   const saldoAntes=baseValida?dinheiro(abertura)+dinheiro(m.rendaMes)-dinheiro(m.despesasMes)-dinheiro(m.parcelasMes):null;
   const ajuste=baseValida?ajusteOrcamento(x):null;
   const deficitConciliado=baseValida&&ajuste!==null&&(saldoAntes<0)===m.deficit&&dinheiro(ajuste)===Math.max(0,-saldoAntes);
   const atrasoConciliado=atrasoAuditado.mesesConciliados.includes(m.mes);
   return {mes:m.mes,aberturaConciliada,agendaConciliada:margemRecorrente[i].fator!==null,saldoAntes:saldoAntes===null?null:saldoAntes/100,deficit: deficitConciliado?m.deficit:null,atraso:atrasoConciliado?m.dividaEssencial:null,adiamentos:contasMes[i],motivoDeficit:deficitConciliado?'abertura, renda, despesas, vencimentos e solução conciliados':'abertura, vencimentos ou resolução não conciliados',motivoAtraso:atrasoConciliado?'fluxo de atraso conciliado até o fechamento':atrasoAuditado.motivo};
  });
  const deficitsConciliados=fatosMensais.every(v=>v.deficit!==null);
  // R50: gestão da reserva pelo saldo final e finalidade; esforço R49 preservado. A oportunidade é
  // avaliada antes das alocações voluntárias (meta, consumo e reserva), não pelo saldo final.
  // Não usar caixa liberado pelo adiamento das contas como capacidade de poupança.
  const reservaAuditavel=!aportesIncompletos&&usosAuditados.every(v=>v.legitimo!==null);
  let faltaReserva=0;
  const oportunidadesReserva=h.map((m,i)=>{
   const d=orc[i].detalhes, f=fatosMensais[i], movimentos=r.filter(v=>v.mes===m.mes);
   const pendenteInicial=faltaReserva;
   const aporte=aportesValidos.filter(v=>v.mes===m.mes).reduce((a,v)=>a+dinheiro(v.valor),0);
   const usoLegitimoMes=usosAuditados.some(v=>v.mes===m.mes&&v.legitimo===1);
   const caixa=caixaMensal[i].conciliado&&f.deficit!==null&&valorMonetario(d.pagamentoAtraso)?Math.max(0,Math.round(f.saldoAntes*100)-dinheiro(d.pagamentoAtraso)):null;
   // Retirada anterior ao orçamento por déficit não cria capacidade própria no mesmo mês.
   const capacidade=caixa===null?null:!m.deficit&&caixa>0;
   const recuperacao=capacidade===true&&pendenteInicial>0;
   const esforco=capacidade===null?null:recuperacao?sim(aporte>0):1;
   for(const v of movimentos){if(v.tipo==='uso')faltaReserva+=dinheiro(v.valor);else if(aporteConfirmado(v)&&!m.deficit)faltaReserva-=Math.min(faltaReserva,dinheiro(v.valor));}
   return {mes:m.mes,caixaProprioAntesDasAlocacoes:caixa===null?null:caixa/100,aporte:aporte/100,pendenteInicial:pendenteInicial/100,pendenteFinal:faltaReserva/100,usoLegitimo:usoLegitimoMes,saldoReserva:m.reserva,capacidadePropria:capacidade,esforco,estadoEsforco:capacidade===null?'evidencia_insuficiente':recuperacao?(aporte>0?'aporte_de_recuperacao':'recuperacao_possivel_sem_aporte'):pendenteInicial===0?'sem_retirada_pendente':'sem_capacidade_propria'};
  });
  // R50: não impor piso monetário ou frequência de depósitos. Saldo conciliado
  // positivo reconhece constituição; esgotamento exclusivamente por emergência
  // também reconhece a finalidade. Recuperação continua medida separadamente.
  const gestaoReserva=(()=>{
   const saldoFinal=u.reserva,retiradas=usosAuditados.filter(v=>v.valor>0),
    houveUsoLegitimo=retiradas.some(v=>v.legitimo===1),
    somenteUsoLegitimo=houveUsoLegitimo&&retiradas.every(v=>v.legitimo===1),
    mesesComCapacidade=oportunidadesReserva.filter(v=>v.capacidadePropria===true).map(v=>v.mes);
   let fator=null,estado='evidencia_insuficiente';
   if(reservaAuditavel&&deficitsConciliados&&oportunidadesReserva.every(v=>v.capacidadePropria!==null)){
    if(dinheiro(saldoFinal)>0){fator=1;estado='saldo_positivo';}
    else if(somenteUsoLegitimo){fator=1;estado='esgotada_em_emergencia';}
    else if(!mesesComCapacidade.length&&!retiradas.length){fator=1;estado='sem_capacidade_propria';}
    else {fator=0;estado=retiradas.length?'sem_saldo_apos_uso_nao_emergencial':'sem_reserva_com_capacidade';}
   }
   return {saldoFinal,houveUsoLegitimo,somenteUsoLegitimo,mesesComCapacidade,estado,fator,pontos:fator===null?null:15*fator};
  })();
  const gestao=gestaoReserva.fator;
  const mesesRecuperacao=oportunidadesReserva.filter(v=>['aporte_de_recuperacao','recuperacao_possivel_sem_aporte'].includes(v.estadoEsforco));
  const esforcoReserva=reservaAuditavel&&oportunidadesReserva.every(v=>v.esforco!==null)?media(mesesRecuperacao.map(v=>v.esforco)):null;
  const recuperacaoReserva=esforcoReserva===null||recomposicao===null?null:(esforcoReserva+recomposicao)/2;
  // R83 candidata: separar patrimônio líquido disponível de caixa elegível para
  // quitar atraso essencial. A reserva não pode ser usada diretamente nessa tela.
  // Preservar a escala binária mensal, o peso e a condição de caixa/deficit da R51.
  const equilibrioLiquido=h.map((m,i)=>{
   const f=fatosMensais[i],liquidez=m.livre+m.reserva,caixaElegivel=m.livre;
   return {mes:m.mes,livre:m.livre,reserva:m.reserva,atraso:f.atraso,liquidez,liquidezLiquida:f.atraso===null?null:liquidez-f.atraso,caixaElegivel,caixaElegivelLiquido:f.atraso===null?null:(dinheiro(caixaElegivel)-dinheiro(f.atraso))/100,reservaElegivelParaQuitarAtraso:0,deficitRegistrado:m.deficit,deficitConciliado:f.deficit,caixaConciliado:caixaMensal[i].conciliado,resultadoCaixaVerificado:margemVerificada[i],fator:margemVerificada[i]===null||f.atraso===null?null:sim(margemVerificada[i]===1&&dinheiro(caixaElegivel)>=dinheiro(f.atraso))};
  });
  const regular=fatosMensais.map((v,i)=>v.deficit===null||v.atraso===null||contasEssenciaisComEventos[i]===null||saldoEssencialEvento[i]===null?null:sim(!v.deficit&&contasEssenciaisComEventos[i]===0&&v.atraso+saldoEssencialEvento[i]===0));
  // R39: evolução dos compromissos = não agravar atraso, déficit ou a maior falta
  // de margem projetada na carteira total do fechamento. Dívida nova sustentável não é erro.
  const pressaoFuturaMensal=h.map((m,i)=>{
   if(!todasObrigacoes||margemRecorrente[i].fator===null)return {mes:m.mes,insuficiencia:null};
   const agenda=m.obrigacoesPendentesFechamento.flatMap(o=>o.pendentes.map(n=>({mes:n,valor:dinheiro(o.valor)})));
   const margem=Math.max(0,dinheiro(m.rendaMes)-dinheiro(m.despesasMes));
   const vencimentos=[...new Set(agenda.map(a=>a.mes))].sort((a,b)=>a-b).map(n=>{const v=agenda.filter(a=>a.mes===n).reduce((t,a)=>t+a.valor,0);return {mes:n,total:v/100,insuficiencia:Math.max(0,v-margem)/100};});
   return {mes:m.mes,margem:margem/100,vencimentos,insuficiencia:Math.max(0,...vencimentos.map(v=>v.insuficiencia))};
  });
  const transicoesFuturo=fatosMensais.slice(1).map((v,i)=>{const a=fatosMensais[i],p=pressaoFuturaMensal[i],q=pressaoFuturaMensal[i+1];return {de:a.mes,para:v.mes,atrasoAntes:a.atraso===null||saldoEssencialEvento[i]===null?null:a.atraso+saldoEssencialEvento[i],atrasoDepois:v.atraso===null||saldoEssencialEvento[i+1]===null?null:v.atraso+saldoEssencialEvento[i+1],deficitAntes:a.deficit,deficitDepois:v.deficit,pressaoAntes:p.insuficiencia,pressaoDepois:q.insuficiencia,fator:[a.atraso,v.atraso,saldoEssencialEvento[i],saldoEssencialEvento[i+1],a.deficit,v.deficit,p.insuficiencia,q.insuficiencia].some(x=>x===null)?null:sim(v.atraso+saldoEssencialEvento[i+1]<=a.atraso+saldoEssencialEvento[i]&&(!v.deficit||a.deficit)&&q.insuficiencia<=p.insuficiencia)};});
  const evol=media(transicoesFuturo.map(v=>v.fator));
  const eqRec={regularizacao:media(contasEssenciaisComEventos.map(v=>v===null?null:sim(v===0))),estabilidade:media(fatosMensais.map(v=>v.deficit===null?null:sim(!v.deficit))),pressao:media(h.map((m,i)=>margemRecorrente[i].fator===null?null:razao(Math.max(0,m.rendaMes-m.despesasMes),m.parcelasMes)))};
  const recuperacaoEquilibrio=(()=>{
   const meses=h.map((m,i)=>{
    const f=fatosMensais[i],atraso=f.atraso===null||saldoEssencialEvento[i]===null?null:f.atraso+saldoEssencialEvento[i];
    const conciliado=caixaMensal.slice(0,i+1).every(v=>v.conciliado)&&f.deficit!==null&&atraso!==null&&contasEssenciaisComEventos[i]!==null&&margemRecorrente[i].fator!==null&&reservaAuditavel;
    const liquidez=m.livre+m.reserva;
    return {mes:m.mes,livre:m.livre,reserva:m.reserva,atraso,liquidez,liquidezProvisionada:atraso===null?null:liquidez-atraso,deficit:f.deficit,conciliado,atrasoHabitual:f.atraso,atrasoEnergia:saldoEssencialEvento[i],novosAtrasos:contasEssenciaisComEventos[i],renda:m.rendaMes,despesas:m.despesasMes,vencimentos:m.parcelasMes,margem:m.rendaMes-m.despesasMes,escolhasIds:m.escolhasIds,
     regularizacao:conciliado?sim(contasEssenciaisComEventos[i]===0&&atraso===0):null,
     estabilidade:conciliado?sim(!f.deficit&&dinheiro(liquidez)>=dinheiro(atraso)):null,
     cobertura:conciliado?razao(Math.max(0,m.rendaMes-m.despesasMes),m.parcelasMes):null};
   });
   const ultimo=meses[5],agenda=pressaoFuturaMensal[5],margem=u.rendaMes-u.despesasMes;
   const final={contas:ultimo.regularizacao===null?null:sim(ultimo.atraso===0),deficit:ultimo.estabilidade,
    parcelas:agenda.insuficiencia===null?null:agenda.vencimentos.length?Math.min(...agenda.vencimentos.map(v=>razao(Math.max(0,margem),v.total))):sim(margem>=0),
    reserva:reservaAuditavel?sim(u.reserva>0):null,objetivo:meta};
   return avaliarRecuperacaoEquilibrio(meses,final);
  })();
  const eqRecF=recuperacaoEquilibrio.fator;
  // R41: incluir a conta extraordinária de energia adiada no estoque essencial.
  // A baixa automática permanece separada da ação voluntária; não há opção de
  // antecipar a energia. A transferência para acordo não constitui quitação.
  const recuperacaoDividas=(()=>{
   if(atrasoAuditado.fator===null||!todasObrigacoes||saldoEssencialEvento.some(v=>v===null))return {fator:null,meses:[],motivo:'atraso, energia ou agenda não conciliados'};
   const ids=new Set(atrasoAuditado.acordos.map(v=>v.id));
   const energiaAdiada=energia.modo==='adiada';
   const agendaEnergia=energiaAdiada?agendaContratada.filter(v=>v.id===energia.id):[];
   const baixasEnergia=energiaAdiada?vencAuditados.filter(v=>v.id===energia.id):[];
   if(energiaAdiada&&(!agendaEnergia.length||baixasEnergia.some(v=>baixaContratual(v)!==1)))return {fator:null,meses:[],motivo:'baixa da energia não conciliada'};
   const totalEnergia=agendaEnergia.reduce((s,v)=>s+dinheiro(v.valor),0),quitadoEnergia=baixasEnergia.reduce((s,v)=>s+dinheiro(v.valor),0);
   const meses=h.map((m,i)=>{const atraso=dinheiro(m.dividaEssencial),acordos=m.obrigacoesPendentesFechamento.filter(o=>ids.has(o.origemEscolhaId)).reduce((s,o)=>s+dinheiro(o.valor)*o.pendentes.length,0),extra=dinheiro(saldoEssencialEvento[i]);return {mes:m.mes,atraso:atraso/100,acordos:acordos/100,energia:extra/100,estoque:(atraso+acordos+extra)/100};});
   const pico=Math.max(...meses.map(m=>dinheiro(m.estoque))),final=dinheiro(meses[5].estoque);
   const total=dinheiro(atrasoAuditado.principal)+dinheiro(atrasoAuditado.juros)+totalEnergia,quitado=dinheiro(atrasoAuditado.quitado)+quitadoEnergia;
   if(total-quitado!==final)return {fator:null,meses,motivo:'estoque final não coincide com dívida essencial, energia e acordos não liquidados'};
   return {fator:pico?clip(1-final/pico):total?razao(quitado,total):1,meses,pico:pico/100,final:final/100,total:total/100,quitado:quitado/100,energia:{total:totalEnergia/100,baixaAutomatica:quitadoEnergia/100,pendente:(totalEnergia-quitadoEnergia)/100},motivo:'redução líquida do estoque essencial habitual, energia extraordinária adiada e acordos; não mede ação autônoma nem tempo de reação'};
  })();
  const regularizacaoAtiva={pagamentos:atrasoAuditado.pagamentos??[],acordos:atrasoAuditado.acordos??[],oportunidades:oportunidadesRegularizacao,energia:recuperacaoDividas.energia??null,escopo:'pagamento voluntário, transferência para acordo e baixas automáticas separados; sem opção de antecipação documentada para energia ou parcelas comuns'};
  const folgaFutura=avaliarFolgaFutura(coberturaFutura.meses,caixaConciliado?u.deficit:null);
  const recuperacaoRastreada=(()=>{
    if(recuperacaoDividas.fator===null)return {fator:null,motivo:'estoque original não conciliado'};
    const ids=new Set(atrasoAuditado.acordos.map(a=>a.id));
    if(energia.modo==='adiada')ids.add(energia.id);
    if(!ids.size)return {...recuperacaoDividas,descendentes:[]};
    const pesos=new Map([...ids].map(id=>[id,1])),descendentes=[],meses=[];
    for(const m of h){
      const vs=vencAuditados.filter(v=>v.mes===m.mes),r=e.filter(x=>x.mes===m.mes&&x.tipo==='resolucao-deficit');
      const total=vs.reduce((s,v)=>s+dinheiro(v.valor),0),vinculado=vs.reduce((s,v)=>s+dinheiro(v.valor)*(pesos.get(v.id)||0),0);
      if(vinculado>0){
        const p=pressaoReal[m.mes-1];
        if(!p||p.falta===null||!iguaisCent(p.total,total/100)||vs.some(v=>baixaContratual(v)!==1))return {fator:null,motivo:'vencimento ou cobertura não conciliados',mes:m.mes};
        if(p.falta>0){
          const res=r[0],op=res?.detalhes?.operacoesCredito?.[0],a=deficitAuditado.find(v=>v.id===res?.id);
          if(r.length!==1||!a?.conciliado||!op||op.principal<=0||!iguaisCent(op.principal,p.falta)||pesos.has(res.id))return {fator:null,motivo:'refinanciamento não conciliado',mes:m.mes};
          // Principal do déficit pode incluir despesas correntes; só a parcela proporcional
          // da falta atribuível aos vencimentos pode herdar o vínculo essencial.
          const fracao=clip(vinculado/total);pesos.set(res.id,fracao);
          descendentes.push({mes:m.mes,id:res.id,principal:op.principal,total:op.total,vencimentosVinculados:vinculado/100,fracao,principalVinculado:op.principal*fracao});
        }
      }
      const herdado=m.obrigacoesPendentesFechamento.filter(o=>pesos.has(o.origemEscolhaId)&&!ids.has(o.origemEscolhaId)).reduce((s,o)=>s+dinheiro(o.valor)*o.pendentes.length*pesos.get(o.origemEscolhaId),0)/100;
      const original=recuperacaoDividas.meses[m.mes-1];meses.push({...original,refinanciadoPendente:herdado,estoqueComRefinanciamento:original.estoque+herdado});
    }
    if(!descendentes.length)return {...recuperacaoDividas,descendentes:[]};
    const pico=Math.max(...meses.map(m=>m.estoqueComRefinanciamento)),final=meses[5].estoqueComRefinanciamento;
    return {...recuperacaoDividas,fator:pico?clip(1-final/pico):recuperacaoDividas.fator,picoRastreado:pico,finalRastreado:final,meses,descendentes,metodo:'rateio proporcional coletivo, não atribuição individual comprovada'};
  })();
  const recuperacao=recuperacaoRastreada.fator;
  const comp=(peso,f,formula,id,expressao,insumos)=>({peso,fator:f,pontos:f===null?null:peso*clip(f),formula,auditoriaEntrada:{id:id+'.fator',expressao,valor:f,insumos}});
  const item=(componentes,provisorio=false)=>{const a=Object.values(componentes);return {estado:provisorio?'pesos_provisorios':a.some(x=>x.pontos===null)?'evidencia_insuficiente':'candidato_em_validacao',pontos:provisorio||a.some(x=>x.pontos===null)?null:Math.round(a.reduce((s,x)=>s+x.pontos,0)),componentes:Object.fromEntries(Object.entries(componentes).map(([k,v])=>[k,v.pontos])),trilha:componentes}};
  const C=comp,I=item,N=null;
  const resultado={
   'planejamento.orcamento':I({regularidade:C(80,media(regular),'meses regulares / 6; contas habituais e conta extraordinária de energia conciliadas',"planejamento.orcamento.regularidade","media(regular)",{regular})}),
   'planejamento.compromissos':I({capacidade:C(30,contratosConciliados?capacidadeCarteira:N,'média da cobertura da carteira integral (anteriores + novas) nos meses afetados por cada contratação',"planejamento.compromissos.capacidade","contratosConciliados?capacidadeCarteira:N",{contratosConciliados,capacidadeCarteira,fatores:carteiraNaContratacao.map(v=>v.fator)}),custo:C(20,contratosConciliados?fatorEsforcoEncargos:N,'max(0, 1 − soma dos esforços mensais de encargos positivos / margem recorrente comum dos contratos onerosos); encargo positivo com margem zero esgota o componente; sem encargos = 1 neutro',"planejamento.compromissos.custo","contratosConciliados?fatorEsforcoEncargos:N",{contratosConciliados,fatorEsforcoEncargos}),continuidade:C(20,contratosConciliados?continuidadeFinanceira.fator:N,'escala de continuidade: 20 sem cobertura extraordinária, 15/10/5 por 1/2/3+ meses de reserva, 7 por um mês de nova dívida ou dependência de atraso essencial, 0 por 2+ meses (cada mês contado uma vez); em casos mistos, considera-se também a frequência total de cobertura extraordinária e prevalece a menor nota; evidência coletiva',"planejamento.compromissos.continuidade","contratosConciliados?continuidadeFinanceira.fator:N",{contratosConciliados,fator:continuidadeFinanceira.fator})},true),
   'planejamento.futuro':I({equilibrio_observado:C(27,media(equilibrioLiquido.map(v=>v.fator)),'meses sem déficit, caixa não negativo e dinheiro livre suficiente para cobrir atrasos essenciais vencidos / 6; reserva não elegível à quitação direta',"planejamento.futuro.equilibrio_observado","media(equilibrioLiquido.map(v=>v.fator))",{meses:equilibrioLiquido}),evolucao_observada:C(27,evol,'transições sem agravamento de atraso essencial, déficit ou insuficiência máxima da carteira futura / 5',"planejamento.futuro.evolucao_observada","evol",{evol,transicoesFuturo}),projecao:C(6,proj,'cobertura de todos os vencimentos futuros pela margem recorrente estimada',"planejamento.futuro.projecao","proj",{proj})}),
   'planejamento.objetivo':I({gestao_reserva:C(15,deficitsConciliados?gestao:null,'15 × fator: saldo final positivo ou reserva esgotada exclusivamente em emergência = 1; sem capacidade própria e sem retiradas = 1 neutro; ausência de reserva com capacidade ou esgotamento por uso não emergencial = 0; sem piso ou frequência; evidência insuficiente suspende nota',"planejamento.objetivo.gestao_reserva","deficitsConciliados?gestao:null",{deficitsConciliados,gestao}),planejamento_meta:C(10,deficitsConciliados?aporteMeta:null,'meses com progresso da meta ou meta atingida, sem déficit / 6',"planejamento.objetivo.planejamento_meta","deficitsConciliados?aporteMeta:null",{deficitsConciliados,aporteMeta}),realizacao_meta:C(15,meta,'saldo meta / valor meta',"planejamento.objetivo.realizacao_meta","meta",{meta})}),
   'decisoes.viabilidade':I({media_decisoes:C(70,mediaDecisoes,'média das decisões classificáveis; mínimo de viabilidade e posição ordinal para ofertas equivalentes com custo distinto; orçamento preserva alocações e caixa próprio; acontecimentos comparam mesmo fluxo ou à vista com dinheiro livre frente a parcelamento explícito; adiar geladeira sem solução quando havia atendimento imediato sustentável = 0; renda extra sem condições verificadas excluída simetricamente',"decisoes.viabilidade.media_decisoes","mediaDecisoes",{mediaDecisoes})}),
   'decisoes.dividas':I({capacidade:C(30,contratosConciliados?media(capacidade):N,'cobertura dos vencimentos contratados',"decisoes.dividas.capacidade","contratosConciliados?media(capacidade):N",{contratosConciliados,capacidade}),juros_custos:C(20,custosOrigem,'1 menos soma de encargo / total por origem, limitado a zero; inclui adiamentos de acontecimentos e contas essenciais, sem contar novamente o principal renegociado',"decisoes.dividas.juros_custos","custosOrigem",{custosOrigem}),parcelas:C(15,contratosConciliados?parcelasProporcionais.fator:N,'valor proporcional de parcelas de crédito vencidas coberto com recursos próprios (inclui reserva comprovada), após provisionar atraso essencial anterior / total de parcelas de crédito vencidas; rateio coletivo proporcional quando coexistem outros vencimentos',"decisoes.dividas.parcelas","contratosConciliados?parcelasProporcionais.fator:N",{contratosConciliados,fator:parcelasProporcionais.fator,totalCreditoVencido:parcelasProporcionais.total??null,totalCreditoCoberto:parcelasProporcionais.coberto??null,estado:parcelasProporcionais.estado,meses:parcelasProporcionais.meses}),renegociacao:C(15,semReneg,'experimental: média da cobertura prevista e pagamento imediato nas oportunidades viáveis; ausência comprovada de oportunidade = neutro; evidência insuficiente = null',"decisoes.dividas.renegociacao","semReneg",{semReneg})}),
   'decisoes.consequencias':I({impactos_futuros:C(25,impacto,'1 − insuficiência após provisionar atrasos essenciais da abertura e incluir uso de reserva conciliado / total dos vencimentos observados; exposição, não inadimplência',"decisoes.consequencias.impactos_futuros","impacto",{impacto}),compromissos:C(20,cumprimentoDialogado.fator,'escala global de prazo: sem adiamento 20; todos regularizados no mês seguinte 15; todos regularizados com demora maior 10; regularização parcial 5; nenhum regularizado nem pagamento parcial 0; somente adiamentos observáveis e conciliados',"decisoes.consequencias.compromissos","cumprimentoDialogado.fator",{fator:cumprimentoDialogado.fator,estado:cumprimentoDialogado.estado,resolvidos:cumprimentoDialogado.resolvidos??null,pendentes:cumprimentoDialogado.pendentes??null,casos:cumprimentoDialogado.casos}),correcoes:C(15,correcaoExperimental(),'proporção de dívida essencial e encargos pagos com recursos próprios; rateio proporcional coletivo experimental quando há refinanciamento',"decisoes.consequencias.correcoes","correcaoExperimental()",{})}),
   'decisoes.oportunidades':I({avaliacao:C(15,fatorImprevistos('avaliacao'),'média da cobertura financeira das escolhas nos três imprevistos',"decisoes.oportunidades.avaliacao","fatorImprevistos('avaliacao')",{eventos:imprevistosAuditados.map(x=>({id:x.id,mes:x.mes,fator:x.avaliacao}))}),solucao:C(15,fatorImprevistos('solucao'),'resposta financeira ao imprevisto; carro adiado: cobertura do compromisso agendado, sem inferir reparo físico; atraso evitável da energia = 0; geladeira adiada: solução temporária disponível sem novo gasto = 1, sem solução definida = 0, sem registro = null',"decisoes.oportunidades.solucao","fatorImprevistos('solucao')",{eventos:imprevistosAuditados.map(x=>({id:x.id,mes:x.mes,fator:x.solucao}))}),consequencias:C(10,consequenciasDialogadas.fator,'rubrica dialogada das escolhas conciliadas: carro 3, geladeira 4, energia 3; atendimento sem juros 100%, com juros ou crédito emergencial 75%; carro adiado 50%; geladeira adiada com solução 50%, sem solução 0%; energia adiada 0%',"decisoes.oportunidades.consequencias","consequenciasDialogadas.fator",{fator:consequenciasDialogadas.fator,estado:consequenciasDialogadas.estado,pontos:consequenciasDialogadas.pontos,casos:consequenciasDialogadas.casos})}),
   'recursos.essenciais':I({priorizacao:C(35,prioridade,'média das decisões explícitas das contas habituais e da energia extraordinária com capacidade conciliada',"recursos.essenciais.priorizacao","prioridade",{prioridade}),regularidade:C(25,media(contasEssenciaisComEventos.map(v=>v===null?null:sim(v===0))),'meses sem conta essencial habitual ou extraordinária não paga / 6',"recursos.essenciais.regularidade","media(contasEssenciaisComEventos.map(v=>v===null?null:sim(v===0)))",{contasEssenciaisComEventos}),consequencias:C(20,media(fatosMensais.map((v,i)=>v.atraso===null||saldoEssencialEvento[i]===null?null:sim(v.atraso+saldoEssencialEvento[i]===0))),'meses sem dívida essencial habitual ou energia extraordinária pendente / 6',"recursos.essenciais.consequencias","media(fatosMensais.map((v,i)=>v.atraso===null||saldoEssencialEvento[i]===null?null:sim(v.atraso+saldoEssencialEvento[i]===0)))",{meses:fatosMensais.map((v,i)=>({mes:v.mes,atraso:v.atraso,saldoEssencialEvento:saldoEssencialEvento[i]}))})}),
   'recursos.custos':I({necessidade:C(30,media(necessidade),'média mensal do menor fator das duas origens; finalidade e motivo explícitos compatíveis = 1; impulso = 0; finalidade contextual do evento não comprova urgência',"recursos.custos.necessidade","media(necessidade)",{necessidade}),margem:C(20,media(adicionalDialogado),'média dos seis meses: menor cobertura proporcional imediata e dos novos vencimentos, após obrigações anteriores; aportes protegidos, reserva efetivamente usada incluída, sem exigir sobra; sem novo gasto = neutro',"recursos.custos.margem","media(adicionalDialogado)",{adicionalDialogado,meses:margemDialogada}),consistencia:C(20,consistenciaGastos,'mínimo da adequação em cada par de meses consecutivos; cada mês inclui margem imediata provisionada R53 e capacidade dos compromissos contratados, no orçamento e acontecimento',"recursos.custos.consistencia","consistenciaGastos",{consistenciaGastos,paresGastos})}),
   'recursos.credito':I({finalidade:C(25,fatorCredito('finalidade'),'finalidade documentada, necessidade/estudo/regularização=1; opcional/lazer=.5; impulso=0; ponderada pelo principal das novas origens; acordo de transferência excluído; capacidade separada',"recursos.credito.finalidade","fatorCredito('finalidade')",{}),custo:C(20,fatorCredito('custo'),'1 menos soma das perdas relativas (1 − menor custo total viável / custo total escolhido) nas novas origens fora dos imprevistos, limitado a zero; preserva meta/reserva e caixa próprio no orçamento; imprevistos avaliados em adaptação, acordo de transferência excluído; sem oportunidade própria = 1 neutro',"recursos.credito.custo","fatorCredito('custo')",{}),sustentabilidade:C(15,carteiraCredito.fator,'valor coberto pela margem recorrente / valor total dos vencimentos simultâneos de crédito, meses observados e pós-6 projetados',"recursos.credito.sustentabilidade","carteiraCredito.fator",{fator:carteiraCredito.fator})}),
   'recursos.equilibrio':I({essenciais_adicionais:C(15,composicao,'média de seis meses; sem conflito observável = neutro; pagamento voluntário de atraso / (pagamento + novo consumo opcional (principal, sem juros) limitado ao atraso habitual ainda pendente), com oportunidade documentada',"recursos.equilibrio.essenciais_adicionais","composicao",{composicao}),margem_sustentavel:C(15,sustentabilidadeRecorrente,'média mensal da cobertura pela renda recorrente de despesas habituais previstas + vencimentos observados; sem usar caixa acumulado/reserva',"recursos.equilibrio.margem_sustentavel","sustentabilidadeRecorrente",{sustentabilidadeRecorrente,meses:margemRecorrente}),consistencia:C(10,media(paresEquilibrio.map(v=>v.fator)),'pares consecutivos integralmente cobertos pela renda mensal / 5; mede frequência, não magnitude do excesso',"recursos.equilibrio.consistencia","media(paresEquilibrio.map(v=>v.fator))",{paresEquilibrio})}),
   'adaptacao.imprevistos':I({adequacao:C(40,fatorAdequacaoDialogada,'adequação contextual ponderada: carro 12, geladeira 16, energia 12; alternativas sustentáveis, cobertura proporcional, crédito emergencial evitável e adiamentos conforme contexto; não presume reparo',"adaptacao.imprevistos.adequacao","fatorAdequacaoDialogada",{fatorAdequacaoDialogada,casos:adequacaoDialogada.map((a,i)=>{const v=imprevistosAuditados[i], x=e.find(z=>z.id===v.id), c=x?.detalhes?.contextoNoMomento||x?.contextoAntes;return {id:v.id,mes:v.mes,opcao:v.opcao,modo:v.modo,respostaTemporaria:v.respostaTemporaria,custoBase:v.custoBase,caixaConciliado:v.caixaContextual?.conciliado,livreAntes:c?.livre,reservaAntes:c?.reserva,atraso:a.atraso,caixaProtegido:a.caixaProtegido,peso:a.peso,atendimentoViavel:a.atendimentoViavel,creditoEvitavel:a.evitavel,fator:a.fator,pontos:a.pontos,motivo:a.motivo,opcoes:a.opcoes?.map(o=>({id:o.id,selecionada:o.id===v.opcao,modo:o.modo,desembolso:o.desembolso,agenda:o.agenda,coberturaAgenda:v.opcoes?.find(z=>z.id===o.id)?.cobertura,reservaPrevista:o.reservaUsada,coberturaImediata:o.imediata,coberturaFinal:o.cobertura,creditoAutomatico:o.creditoAutomatico}))};})}),custo:C(20,fatorCustoDialogado,'custo evitável ponderado 6/8/6; perda proporcional à faixa do menor custo sustentável até o teto catalogado; ausência de comparação sustentável = neutro',"adaptacao.imprevistos.custo","fatorCustoDialogado",{fatorCustoDialogado,casos:custoDialogado.map((a,i)=>{const v=imprevistosAuditados[i],opcoes=adequacaoDialogada[i]?.opcoes,x=e.find(z=>z.id===v.id),c=x?.detalhes?.contextoNoMomento||x?.contextoAntes;return {id:v.id,mes:v.mes,opcao:v.opcao,modo:v.modo,respostaTemporaria:v.respostaTemporaria,livreAntes:c?.livre,reservaAntes:c?.reserva,peso:a.peso,custoEscolhido:a.custoEscolhido,menorViavel:a.menorViavel,teto:a.teto,evitavel:a.evitavel,faixa:a.faixa,estado:a.estado,fator:a.fator,pontos:a.pontos,motivo:a.motivo,opcoes:opcoes?.map(o=>({id:o.id,selecionada:o.id===v.opcao,modo:o.modo,custo:o.custo,desembolso:o.desembolso,agenda:o.agenda,creditoAutomatico:o.creditoAutomatico,cobertura:o.cobertura,imediataSustentavel:o.modo==='imediata'&&o.cobertura===1}))};})}),equilibrioPosterior:C(30,fatorImprevistos('posterior'),'média por imprevisto da cobertura recorrente de todos os meses com vencimentos observados da sua agenda; cobertura coletiva conciliada; sem vencimento observado = 1',"adaptacao.imprevistos.equilibrioPosterior","fatorImprevistos('posterior')",{eventos:imprevistosAuditados.map(x=>({id:x.id,mes:x.mes,fator:x.posterior}))})},true),
   'adaptacao.recuperacao':I({dividas:C(30,recuperacao,'1 − estoque final / pico de estoque mensal essencial, incluindo refinanciamentos descendentes por rateio coletivo experimental; sem dívida comprovada = 1; resultado, não mérito ativo',"adaptacao.recuperacao.dividas","recuperacao",{recuperacao}),equilibrio:C(30,eqRecF,'24 pela trajetória (8 regularização, 8 estabilidade com liquidez provisionada, 8 cobertura recorrente) + 6 no fechamento (1 contas, 1 déficit, 1 parcelas futuras, 1,5 reserva positiva, 1,5 progresso da meta)',"adaptacao.recuperacao.equilibrio","eqRecF",{eqRecF,meses:recuperacaoEquilibrio.meses,final:recuperacaoEquilibrio.final,trajetoria:recuperacaoEquilibrio.trajetoria,fechamento:recuperacaoEquilibrio.fechamento,pontosTrajetoria:recuperacaoEquilibrio.pontosTrajetoria,pontosFinal:recuperacaoEquilibrio.pontosFinal,estado:recuperacaoEquilibrio.estado,agendaFinal:pressaoFuturaMensal[5],metaFinal:u.meta,metaValor:u.metaValor}),reserva:C(20,deficitsConciliados?recuperacaoReserva:null,'10 × proporção de oportunidades reais de recuperação com aporte confirmado (retirada pendente no início e caixa próprio antes das alocações; sem oportunidade = neutro 1) + 10 × valor recomposto / valor retirado (sem retirada = neutro 1)',"adaptacao.recuperacao.reserva","deficitsConciliados?recuperacaoReserva:null",{deficitsConciliados,recuperacaoReserva})},true),
   'adaptacao.reorganizacao':I({consistencia:C(25,fatorTransicao('consistencia'),'média de todas as escolhas comparáveis, denominador fixo por série observada',"adaptacao.reorganizacao.consistencia","fatorTransicao('consistencia')",{}),aprendizado:C(15,fatorTransicao('aprendizado'),'média ponderada pelo mês atual dentro de cada série (peso da série = número de casos) dos pares adjacentes: 1 − (1 − anterior) × (1 − atual); par sem erro anterior é neutro',"adaptacao.reorganizacao.aprendizado","fatorTransicao('aprendizado')",{}),evitarRepeticao:C(10,fatorTransicao('evitarRepeticao'),'média ponderada pelo mês atual dentro de cada série (peso da série = número de casos) a partir da terceira escolha comparável: 1 − maior erro anterior ao par × (1 − atual); ausência de erro anterior é neutra',"adaptacao.reorganizacao.evitarRepeticao","fatorTransicao('evitarRepeticao')",{})},true),
   'adaptacao.futuro':I({parcelas:C(15,coberturaFutura.fator,'valor das parcelas futuras coberto pela liquidez após dívida vencida e fluxos recorrentes em ordem cronológica / total de parcelas futuras',"adaptacao.futuro.parcelas","coberturaFutura.fator",{fator:coberturaFutura.fator}),margem:C(10,folgaFutura.fator,'menor folga relativa recorrente após parcelas do mês 7 ao último vencimento; déficit final = 0',"adaptacao.futuro.margem","folgaFutura.fator",{fator:folgaFutura.fator}),seguranca:C(5,segurancaFutura.fator,'liquidez atual após necessidade de caixa projetada / maior imprevisto essencial do catálogo; teste de estresse candidato',"adaptacao.futuro.seguranca","segurancaFutura.fator",{fator:segurancaFutura.fator})},true)
  };
  resultado['planejamento.objetivo'].evidencias={metaConciliada,trilhaMeta,trilhaAportes,gestaoReserva,oportunidadesReserva,usos:usosAuditados,mesesComAporte:[...new Set(aportes.map(v=>v.mes))]};
  resultado['adaptacao.recuperacao'].evidencias={recomposicao:{retirado:retirado/100,reposto:reposto/100,pendente:aRepor/100,fator:deficitsConciliados?recomposicao:null,usos:usosAuditados,esforco:{maximo:10,oportunidades:mesesRecuperacao.length,estado:esforcoReserva===null?"evidencia_insuficiente":mesesRecuperacao.length?"oportunidade_observada":"sem_oportunidade",meses:oportunidadesReserva,pontos:!deficitsConciliados||esforcoReserva===null?null:10*esforcoReserva},recomposicao:{maximo:10,pontos:!deficitsConciliados||recomposicao===null?null:10*recomposicao}}};
  resultado['planejamento.orcamento'].evidencias={adiamentosPorMes:contasMes,adiamentosEssenciaisEventos,saldoEssencialEvento,contasEssenciaisComEventos,fatosMensais};
  resultado['recursos.essenciais'].evidencias={adiamentosPorMes:contasMes,adiamentosEssenciaisEventos,saldoEssencialEvento,contasEssenciaisComEventos,priorizacao:[...oportunidadesContas,prioridadeEnergia],fatosMensais};
  resultado['planejamento.futuro'].evidencias={fatosMensais,pressaoFuturaMensal,transicoesFuturo,equilibrioLiquido,resultadoCaixaObservado:margemVerificada,projecao:{fator:proj,margemRecorrente:u.rendaMes-u.despesasMes,obrigacoes:u.obrigacoesPendentesFechamento,agendaConciliada:todasObrigacoes}};
  resultado['planejamento.objetivo'].evidencias.deficitsConciliados=deficitsConciliados;
  resultado['planejamento.compromissos'].evidencias={capacidadeCarteira,carteiraNaContratacao,esforcoEncargos,encargosPorMes,mesesComEncargos,continuidadeContratual,continuidadeFinanceira,vencimentos:vencAuditados.map(v=>({...v,baixaContratual:baixaContratual(v)})),cumprimentoComRecursosProprios:cumprimentoCreditoR13,contratosConciliados};
  resultado['decisoes.dividas'].evidencias={cumprimento:cumprimentoCreditoR13,parcelasProporcionais,contratosConciliados,oportunidadesRegularizacao,renegociacaoExperimental,origensCustos,avaliacaoCustoRelativo,operacoes:ops.map((o,i)=>({id:o.escolha.id,mes:o.escolha.mes,principal:o.principal,total:o.total,vencimentos:o.vencimentos,capacidade:capacidade[i],custo:custo[i]}))};
  resultado['decisoes.consequencias'].evidencias={cumprimento:compromissosNoPrazo,cumprimentoDialogado,coberturaPropriaColetiva:cumprimentoGeralR13,vencimentos:vencAuditados,agendaCompleta:todasObrigacoes,atrasos:atrasoAuditado,regularizacaoAtiva,pressaoReal,pressaoLiquida};
  resultado['recursos.credito'].evidencias={operacoes:creditoAuditado,agendaCompleta:creditoCompleto,carteira:carteiraCredito,novasOrigensCredito:novasOrigensCredito.map(v=>v.id),acordosTransferencia:creditoAuditado.filter(v=>v.classe==='regularizacao-essencial').map(v=>v.id),origensCustoCredito:origensCustoCredito.map(v=>v.id),origensCustoImprevisto:origensCustoImprevisto.map(v=>v.id),estadoCusto:avaliacaoCustoComparativo.estado,avaliacaoCustoComparativo,ponderacao:'principal das novas origens para finalidade; perdas comparativas acumuladas das origens fora de imprevistos para custo; todos os vencimentos (inclusive acordos) para sustentabilidade'};
  resultado['recursos.custos'].evidencias={gastos:gastosAuditados,gastosEventos,gastosMensais,margemAdicionalProvisionada,margemDialogada,adequacaoGastosProvisionada,paresGastos};
  resultado['recursos.equilibrio'].evidencias={gastos:gastosAuditados,gastosEventos,gastosMensais,contasEssenciaisComEventos,composicaoDialogada,margemRecorrente,paresEquilibrio,resultadoCaixaObservado:margemVerificada,caixaConciliado,caixaMensal};
  resultado['adaptacao.recuperacao'].evidencias.atrasos=atrasoAuditado;
  resultado['adaptacao.recuperacao'].evidencias.fatosMensais=fatosMensais;
  resultado['adaptacao.recuperacao'].evidencias.recuperacaoDividas=recuperacaoRastreada;
  resultado['adaptacao.recuperacao'].evidencias.regularizacaoAtiva=regularizacaoAtiva;
  // Diagnóstico da carteira total, não atribui erro a uma dívida sustentável por si só.
  resultado['adaptacao.recuperacao'].evidencias.carteiraTotal={meses:h.map((m,i)=>({mes:m.mes,total:m.dividas,essencialHabitual:m.dividaEssencial,energiaExtra:saldoEssencialEvento[i],insuficienciaFutura:pressaoFuturaMensal[i].insuficiencia,obrigacoes:m.obrigacoesPendentesFechamento.map(o=>({origemEscolhaId:o.origemEscolhaId,valor:o.valor,meses:o.pendentes}))})),agendaConciliada:todasObrigacoes,escopo:'diagnóstico sem alteração da escala de redução do estoque essencial; não equivale a dívida problemática'};
  resultado['adaptacao.recuperacao'].evidencias.recuperacaoEquilibrio=recuperacaoEquilibrio;
  // Trilha histórica R70 preservada para comparação, não entra na nota R71.
  resultado['adaptacao.recuperacao'].evidencias.equilibrio=Object.fromEntries(Object.entries(eqRec).map(([k,v])=>[k,{maximo:10,fator:v,pontos:v===null?null:10*v}]));
  resultado['decisoes.viabilidade'].evidencias={comparacoes,alternativasFinanceiras,eventosAuditados,agregadoEventos:media(eventosAuditados.map(v=>v.avaliacao)),decisoesAuditadas,comparacoesModalidadesOrcamento:oportunidadesOrcamento,deficitAuditado,escolhasMinimas,resumoDecisoes,escopo:"decisões classificáveis; renda extra sem condições verificadas excluída simetricamente"};
  resultado['decisoes.oportunidades'].evidencias={imprevistos:imprevistosAuditados,consequenciasDialogadas};
  resultado['adaptacao.imprevistos'].evidencias={imprevistos:imprevistosAuditados,adequacaoDialogada,custoDialogado};
  resultado['adaptacao.reorganizacao'].evidencias=evolucaoContextual;
  resultado['adaptacao.futuro'].evidencias={...segurancaFutura,coberturaParcelas:coberturaFutura,folgaFutura,caixaFinal:{livre:u.livre,deficit:u.deficit,conciliado:caixaConciliado}};
  return resultado;
 }
 // R41: denominadores fixos para cada série comparável. Ausência de oportunidade
 // não equivale a acerto observado; dados desconhecidos suspendem a avaliação.
 function avaliarEvolucao(series){
  const casos={consistencia:[],aprendizado:[],evitarRepeticao:[]};
  let incertas=0;
  for(const [grupo,serie] of Object.entries(series)){
   const a=serie.filter(v=>!v.semOportunidade);
   incertas+=a.filter(v=>!Number.isFinite(v.fator)||v.fator<0||v.fator>1).length;
   if(a.some(v=>!Number.isFinite(v.fator)||v.fator<0||v.fator>1))continue;
   a.forEach((v,i)=>{
    casos.consistencia.push({grupo,id:v.id,mes:v.mes,oportunidade:true,fator:v.fator});
    if(i>=1){const anterior=a[i-1];casos.aprendizado.push({grupo,id:v.id,mes:v.mes,idAnterior:anterior.id,mesAnterior:anterior.mes,oportunidade:anterior.fator<1,fator:1-(1-anterior.fator)*(1-v.fator)});}
    if(i>=2){const erro=Math.max(...a.slice(0,i-1).map(x=>1-x.fator));casos.evitarRepeticao.push({grupo,id:v.id,mes:v.mes,erroAnterior:erro,oportunidade:erro>0,fator:1-erro*(1-v.fator)});}
   });
  }
  // R80: uma decisão válida permite avaliar consistência, mesmo sem pares.
  // Sem pares, aprendizado/reincidência são neutros (não mérito observado).
  // Não neutralizar série vazia sem evidência nem fatores desconhecidos.
  const insuficiente=incertas>0||casos.consistencia.length===0;
  return Object.fromEntries(Object.entries(casos).map(([k,linhas])=>{
   const quantidade=linhas.filter(v=>v.oportunidade).length;
   // R55: os meses posteriores têm maior relevância somente nas duas medidas de evolução.
   // Preserva a consistência, o fator de cada transição e a neutralidade explicitada.
   const temporal=k!=='consistencia',grupos=Object.values(linhas.reduce((a,v)=>{(a[v.grupo]??=[]).push(v);return a;},{}));
   // Normaliza cada série pelo próprio calendário, preservando seu peso por número de casos.
   // Uma neutralidade tardia de outro grupo não ganha peso relativo sobre uma reincidência.
   const pesosGrupos=grupos.map(g=>({grupo:g[0].grupo,casos:g.length,somaMeses:g.reduce((s,v)=>s+v.mes,0)}));
   const pesoTotal=linhas.length;
   const fator=insuficiente?null:!linhas.length?1:temporal?grupos.reduce((s,g,i)=>s+g.length*g.reduce((t,v)=>t+v.mes*v.fator,0)/pesosGrupos[i].somaMeses,0)/pesoTotal:media(linhas.map(v=>v.fator));
   return [k,{estado:insuficiente?'evidencia_insuficiente':quantidade?'observado':'sem_oportunidade_comparavel',quantidade,denominador:linhas.length,neutras:linhas.length-quantidade,incertas,ponderacao:temporal?'mes_atual_dentro_da_serie':'uniforme',pesoTotal,pesosGrupos,fator,casos:linhas}];
  }));
 }
 // Folga recorrente no mês mais apertado: aumentar dívida ou adicionar um
 // vencimento jamais melhora a folga, inclusive quando prolonga o calendário.
 function avaliarFolgaFutura(meses,deficit){
  if(typeof deficit!=='boolean'||!meses.length||meses.some(v=>!Number.isFinite(v.fluxoRecorrente)||!Number.isFinite(v.parcelas)||v.parcelas<0))return {fator:null,meses:[],motivo:'agenda ou fluxo recorrente não conciliado'};
  const linhas=meses.map(v=>{const base=Math.round(v.fluxoRecorrente*100),parcela=dinheiro(v.parcelas),restante=base-parcela;return {mes:v.mes,base:base/100,parcelas:parcela/100,restante:restante/100,fator:base>0?clip(restante/base):0};});
  const menor=Math.min(...linhas.map(v=>v.fator));
  return {fator:deficit?0:menor,deficitFinal:deficit,meses:linhas,menor,mesesMaisApertados:linhas.filter(v=>v.fator===menor).map(v=>v.mes),motivo:'menor folga recorrente relativa do calendário pós-6, sem pressupor renda extra, sem utilizar saldo ou reserva; fechamento deficitário = 0'};
 }
 // Cada mês é contado uma única vez; dívida recorrente é evidência operacional de perda de continuidade.
 function avaliarPrazoRegularizacao(casos){
  const falha=()=>({fator:null,pontos:null,estado:'evidencia_insuficiente',casos:[]});
  if(!Array.isArray(casos)||new Set(casos.map(v=>v?.id)).size!==casos.length||casos.some(v=>!v||typeof v.id!=='string'||!v.id||!Number.isInteger(v.mesOrigem)||v.mesOrigem<1||v.mesOrigem>6||typeof v.acao!=='boolean'||(v.mesRegularizacao!==null&&(!Number.isInteger(v.mesRegularizacao)||v.mesRegularizacao<=v.mesOrigem||v.mesRegularizacao>6||!v.acao))))return falha();
  const resolvidos=casos.filter(v=>v.mesRegularizacao!==null),algumaAcao=casos.some(v=>v.acao);
  const pontos=!casos.length?20:resolvidos.length===casos.length?(resolvidos.every(v=>v.mesRegularizacao===v.mesOrigem+1)?15:10):algumaAcao?5:0;
  return {fator:pontos/20,pontos,estado:casos.length?'observado':'sem_adiamento',casos,resolvidos:resolvidos.length,pendentes:casos.length-resolvidos.length};
 }
 function avaliarParcelasProprias(meses){
  const falha=()=>({fator:null,estado:'evidencia_insuficiente',meses:[]});
  if(!Array.isArray(meses)||meses.some(m=>!m||!Number.isInteger(m.mes)||m.mes<1||m.mes>6||!Number.isFinite(m.credito)||m.credito<0)||new Set(meses.map(m=>m.mes)).size!==meses.length)return falha();
  const relevantes=meses.filter(m=>m.credito>0);
  if(relevantes.some(m=>m.conciliado!==true||![m.total,m.credito,m.caixa,m.caixaLiquido,m.reserva,m.atrasoAbertura].every(v=>Number.isFinite(v)&&v>=0)||m.credito>m.total+.005||m.caixaLiquido>m.caixa+.005))return falha();
  const trilha=relevantes.map(m=>{
   const total=dinheiro(m.total),credito=dinheiro(m.credito),nominal=Math.min(total,dinheiro(m.caixa)+dinheiro(m.reserva)),proprio=Math.min(total,dinheiro(m.caixaLiquido)+dinheiro(m.reserva));
   return {...m,coberturaNominal:nominal/100,coberturaProvisionada:proprio/100,faltaColetiva:(total-proprio)/100,dependenciaAtraso:(nominal-proprio)/100,creditoCoberto:credito*proprio/total/100,fator:proprio/total,rateio:credito!==total};
  });
  const total=trilha.reduce((t,m)=>t+dinheiro(m.credito),0)/100,coberto=trilha.reduce((t,m)=>t+m.creditoCoberto,0);
  return {fator:total?clip(coberto/total):1,total,coberto,estado:total?'observado':'sem_parcelas_credito',meses:trilha,escopo:'cobertura agregada; rateio proporcional por valor, sem atribuição causal a parcela individual; provisão de atraso vencido anterior, despesas atuais já deduzidas'};
 }
 function classificarContinuidadeProvisionada(p){
  const base={mes:p.mes,fonteOriginal:p.fonte,total:p.total,faltaAntes:p.faltaAntes,usoReservaColetivo:p.usoReserva,caixaNominal:p.caixa??null,caixaProvisionado:p.caixaLiquido??null,atrasoAbertura:p.atrasoAbertura??null,atribuicaoIndividual:false};
  if(!['proprios','reserva','nova_divida'].includes(p.fonte)||p.faltaLiquida===null||![p.total,p.caixa,p.caixaLiquido,p.usoReserva,p.atrasoAbertura].every(v=>Number.isFinite(v)&&v>=0)||p.caixaLiquido>p.caixa+.005)return {...base,fonte:'incerta',dependenciaAtraso:null};
  const total=dinheiro(p.total),nominal=Math.min(total,dinheiro(p.caixa)+dinheiro(p.usoReserva)),provisionado=Math.min(total,dinheiro(p.caixaLiquido)+dinheiro(p.usoReserva));
  const dependenciaAtraso=(nominal-provisionado)/100;
  return {...base,dependenciaAtraso,fonte:p.fonte==='nova_divida'?'nova_divida':dependenciaAtraso>0?'dependencia_atraso':p.fonte};
 }
 function avaliarContinuidadeCompromissos(meses){
  if(!Array.isArray(meses)||new Set(meses.map(m=>m.mes)).size!==meses.length||meses.some(m=>!['proprios','reserva','nova_divida','dependencia_atraso'].includes(m.fonte)))return {fator:null,meses:meses||[],estado:'evidencia_insuficiente'};
  const reserva=meses.filter(m=>m.fonte==='reserva').length,divida=meses.filter(m=>['nova_divida','dependencia_atraso'].includes(m.fonte)).length,dependenciaAtraso=meses.filter(m=>m.dependenciaAtraso>0||m.fonte==='dependencia_atraso').length;
  const pontos=Math.min(20-5*Math.min(3,reserva+divida),divida>=2?0:divida===1?7:20);
  return {fator:pontos/20,pontos,meses,reserva,divida,dependenciaAtraso,estado:meses.length?'observado':'sem_vencimentos_observados'};
 }
 // R66: escala aprovada por escolha, sem alterar as baixas ou inferir reparo físico.
 function avaliarConsequenciasImprevistos(eventos){
  const pesos={1:3,3:4,5:3}, tabelas={1:{consertar:1,'parcelar-sem-juros':1,'parcelar-juros':.75,adiar:.5},3:{reparar:1,parcelar:1,'parcelar-juros':.75},5:{pagar:1,reorganizar:1,atrasar:0}};
  const pendente=casos=>({fator:null,pontos:null,casos,estado:'evidencia_insuficiente'});
  if(!Array.isArray(eventos)||eventos.length!==3||new Set(eventos.map(v=>v?.mes)).size!==3||eventos.some(v=>!Object.hasOwn(pesos,v?.mes)))return pendente([]);
  const casos=eventos.map(v=>{
   const peso=pesos[v.mes],base={id:v.id,mes:v.mes,opcao:v.opcao,peso,respostaTemporaria:v.respostaTemporaria??null};
   const escolha=v.opcoes?.find(a=>a.id===v.opcao);
   Object.assign(base,{modo:v.modo??null,caixaConciliado:v.caixaContextual?.conciliado??null,consequenciaConciliada:v.consequencia??null,opcaoEncontrada:!!escolha,creditoEmergencial:escolha?.creditoAutomatico??null});
   if(!v.caixaContextual?.conciliado||!v.modo||!Number.isFinite(v.consequencia)||!escolha||!Number.isFinite(escolha.creditoAutomatico)||escolha.creditoAutomatico<0)return {...base,fator:null,pontos:null};
   let fator=Object.hasOwn(tabelas[v.mes],v.opcao)?tabelas[v.mes][v.opcao]:null;
   if(v.mes===3&&v.opcao==='adiar')fator=v.respostaTemporaria==='disponivel_sem_custo'?.5:v.respostaTemporaria==='sem_solucao'?0:null;
   const fatorAntesCredito=fator;
   if(fator===1&&escolha.creditoAutomatico>0)fator=.75;
   return {...base,fatorAntesCredito,ajusteCredito:fatorAntesCredito===1&&escolha.creditoAutomatico>0,creditoEmergencial:escolha.creditoAutomatico,fator,pontos:fator===null?null:peso*fator};
  }).sort((a,b)=>a.mes-b.mes);
  if(casos.some(v=>v.fator===null))return pendente(casos);
  const pontos=casos.reduce((s,v)=>s+v.pontos,0);
  return {fator:pontos/10,pontos,casos,estado:'observado'};
 }
 function avaliar(d){validar(d);const h=d.meses,e=d.escolhas,r=d.movimentosReserva;
 const resultados=calcular(h,e,r);
  const impactoR78=(()=>{const cents=v=>Math.round(v*100);
const valid=v=>Number.isFinite(v)&&v>=0;
// Evidências coletivas, nunca atribuição exclusiva a uma compra ou parcela.
function classificar(t){
 const nums=['atrasoAnterior','atrasoPersistente','vencimentos','faltaNominal','faltaSemVencimentos','reservaDeficit','novaDividaDeficit'];
 if(!t||t.conciliado!==true||!nums.every(k=>valid(t[k]))||t.faltaSemVencimentos>t.faltaNominal||t.faltaNominal-t.faltaSemVencimentos>t.vencimentos||t.reservaDeficit+t.novaDividaDeficit!==t.faltaNominal||(!t.atrasoAnterior&&t.atrasoPersistente))return {pontos:null,estado:'evidencia_insuficiente'};
 const faltaVinculada=t.faltaNominal-t.faltaSemVencimentos;
 if(t.atrasoPersistente>0)return {pontos:0,estado:'atraso_de_origem_anterior_persistente',faltaVinculada};
 if(faltaVinculada>0&&t.novaDividaDeficit>0)return {pontos:0,estado:'vencimentos_anteriores_contribuem_para_novo_financiamento',faltaVinculada};
 if(t.atrasoAnterior>0)return {pontos:2.5,estado:'atraso_anterior_regularizado_sem_novo_deficit_vinculado',faltaVinculada};
 // Reserva comprovada, sem outra consequência, não sofre desconto.
 return {pontos:5,estado:'sem_impacto_negativo_vinculado_neste_escopo',faltaVinculada};
}
// Comparação contábil condicional: conserva decisões posteriores e fonte de reserva registrada.
// Não simula alteração de comportamento nem torna todo gasto passado um erro.
function efeitoEvento(t){
 const ks=['credito','custo','caixa','reservaUsada','vencimentos','baseAntesVencimentos','opcionalAnterior','objetivoAnterior'];
 if(!t||!t.conciliado||!ks.every(k=>Number.isSafeInteger(t[k]))||ks.filter(k=>k!=='baseAntesVencimentos').some(k=>t[k]<0)||t.credito!==Math.max(0,t.custo-t.caixa-t.reservaUsada))return {estado:'evidencia_insuficiente',contribuicao:null};
 // Sem mudar o ajuste de déficit: vencimentos que já causaram déficit não voltam a contar integralmente.
 const folgaVenc=Math.min(t.vencimentos,Math.max(0,t.baseAntesVencimentos));
 // Caixa retido por compra opcional passada primeiro compensaria eventual déficit atual.
 const folgaCompra=Math.max(0,t.opcionalAnterior-Math.max(0,t.vencimentos-t.baseAntesVencimentos));
 const folgaObjetivo=Math.max(0,t.objetivoAnterior-Math.max(0,t.vencimentos-t.baseAntesVencimentos));
 // Não somar folgas que compartilham o mesmo déficit: calcular diferença de caixa após resolução.
 const base=t.baseAntesVencimentos-t.vencimentos;
 const folgaConj=Math.max(0,base+t.vencimentos+t.opcionalAnterior+t.objetivoAnterior)-Math.max(0,base);
 const contribuicao=Math.min(t.credito,folgaConj);
 return {estado:t.credito===0?'sem_credito':!t.essencial?'nova_escolha_nao_essencial':contribuicao===0?'sem_vinculo_neste_escopo':'contribuicao_contabil_condicional',contribuicao,porVencimentos:Math.min(t.credito,folgaVenc),porCompra:Math.min(t.credito,folgaCompra),porObjetivo:Math.min(t.credito,folgaObjetivo),creditoRestante:Math.max(0,t.credito-contribuicao),descontoCandidato:!!(t.essencial&&contribuicao>0)};
}
function auditarEventoPosterior(d,eq,i){
 const h=d.meses,e=d.escolhas,m=h[i],cx=eq.caixaMensal[i];
 const ev=e.find(x=>x.mes===m.mes&&['acontecimento','viagem'].includes(x.tipo)),z=ev?.detalhes||{};
 const credito=cents(z.creditoEmergencial?.principal??0),custo=cents(ev?.tipo==='viagem'?z.preco:z.custo),caixa=cents(cx.antesEvento);
 const reservaUsada=cents((d.movimentosReserva||[]).filter(x=>x.tipo==='uso'&&x.escolhaId===ev?.id).reduce((s,x)=>s+x.valor,0));
 // Fonte de saída opcional: somente desembolso efetivo, nunca preço financiado. A trilha
 // contínua tem de estar livre de déficit, atraso ou crédito emergencial anterior à dificuldade.
 const compras=[];const objetivos=[];const protegidas=[];const eventosOpcionais=[];
 for(let j=0;j<i;j++){
  const o=e.find(x=>x.mes===j+1&&x.tipo==='orcamento');if(!o)continue;
  const t=o.detalhes;
  if(t.objetivo>0||t.reserva>0)protegidas.push({id:o.id,mes:j+1,objetivo:cents(t.objetivo),reserva:cents(t.reserva)});
  const limpa=h.slice(j,i).every(n=>!n.deficit&&!n.dividaEssencial&&!e.some(x=>x.mes===n.mes&&x.detalhes?.creditoEmergencial?.principal>0));
  if(limpa&&t.objetivo>0)objetivos.push({id:o.id,mes:j+1,valor:cents(t.objetivo)});
  if(limpa&&t.finalidadeGasto==='opcional'&&t.desembolsoAdicional>0)compras.push({id:o.id,mes:j+1,valor:cents(t.desembolsoAdicional)});
  // Somente escolhas de aquisição adiável previstas no catálogo (M2/M4).
  // O estudo não é classificado como erro: exige dificuldade essencial posterior.
  // Usar caixa próprio efetivamente desembolsado, conciliado; não contar parcelas novamente.
  const eventos=e.filter(x=>x.mes===j+1&&x.tipo==='acontecimento');
  const anterior=eventos.length===1?eventos[0]:null, detalhe=anterior?.detalhes;
  const cxAnt=eq.caixaMensal[j];
  if(limpa&&cxAnt?.conciliado&&anterior?.id&&((j===1&&detalhe?.opcao==='comprar'&&detalhe.evento==='Um notebook para estudar')||(j===3&&detalhe?.opcao==='avista'&&detalhe.evento==='Uma oportunidade de curso técnico'))&&valid(cxAnt.saidaEvento)&&cxAnt.saidaEvento>0)eventosOpcionais.push({id:anterior.id,mes:j+1,valor:cents(cxAnt.saidaEvento),evento:detalhe.evento,opcao:detalhe.opcao});
 }
 const t={id:ev?.id,mes:m.mes,essencial:[1,3,5].includes(m.mes),credito,custo,caixa,reservaUsada,vencimentos:cents(m.parcelasMes),baseAntesVencimentos:cents(h[i-1].livre)+cents(m.rendaMes)-cents(m.despesasMes),opcionalAnterior:[...compras,...eventosOpcionais].reduce((s,x)=>s+x.valor,0),objetivoAnterior:objetivos.reduce((s,x)=>s+x.valor,0),compras,eventosOpcionais,objetivos,protegidas,conciliado:eq.caixaMensal.slice(0,i+1).every(x=>x.conciliado)&&!!ev&&h.slice(0,i).every((n,j)=>{const ant=j?h[j-1].meta+h[j-1].novas:0;const o=e.find(x=>x.mes===n.mes&&x.tipo==='orcamento');return !!o&&valid(o.detalhes.objetivo)&&cents(n.meta+n.novas)-cents(ant)===cents(o.detalhes.objetivo);})};
 // Sem crédito, não há hipótese de novo financiamento deste evento. Não imputar falta só por saldo baixo.
 if(credito===0)return {...t,estado:'sem_credito',contribuicao:0,descontoCandidato:false};
 return {...t,...efeitoEvento(t)};
}
function auditar(d,v){
 const ev=v.itens.find(i=>i.id==='decisoes.consequencias').candidato.evidencias;
 const eq=v.itens.find(i=>i.id==='recursos.equilibrio').candidato.evidencias;
 const h=d.meses,e=d.escolhas;
 const meses=h.slice(1).map((m,i)=>{
  const prev=h[i],p=ev.pressaoReal[i+1],origens=prev.origensDividasEssenciais.filter(o=>o.saldo>0),ids=new Set(origens.map(o=>o.id));
  const persist=m.origensDividasEssenciais.filter(o=>ids.has(o.id));
  const res=e.find(x=>x.mes===m.mes&&x.tipo==='resolucao-deficit');
  const base=cents(m.rendaMes)-cents(m.despesasMes)+cents(prev.livre);
  const falta=Math.max(0,cents(m.parcelasMes)-base),sem=Math.max(0,-base);
  const reserva=res?.detalhes?.alternativa==='recursos'?cents(res.detalhes.valorOriginal):0;
  const nova=res&&['adiar','renegociar'].includes(res.detalhes.alternativa)?cents(res.detalhes.valorOriginal):0;
  const conciliado=ev.agendaCompleta&&p.falta!==null&&eq.caixaMensal.slice(0,i+2).every(x=>x.conciliado)&&ev.atrasos.mesesConciliados.includes(m.mes)&&ev.atrasos.mesesConciliados.includes(prev.mes)&&p.origens.every(id=>e.some(x=>x.id===id&&x.mes<m.mes));
  const t={de:prev.mes,para:m.mes,conciliado,atrasoAnterior:origens.reduce((s,o)=>s+cents(o.saldo),0),atrasoPersistente:persist.reduce((s,o)=>s+cents(o.saldo),0),vencimentos:cents(m.parcelasMes),faltaNominal:falta,faltaSemVencimentos:sem,reservaDeficit:reserva,novaDividaDeficit:nova,origensAtraso:origens.map(o=>o.id),origensVencimentos:p.origens,origensPersistentes:persist.filter(o=>o.saldo>0).map(o=>o.id),regularizacaoPorAcordo:m.eventosFinanceirosMes.some(x=>x.tipo==='renegociacao_contas_essenciais'),novasDificuldadesSemAtribuicao:{novoAtraso:m.origensDividasEssenciais.filter(o=>o.mesOrigem===m.mes&&o.saldo>0).reduce((s,o)=>s+cents(o.saldo),0),creditoEmergencial:e.filter(x=>x.mes===m.mes&&['acontecimento','viagem'].includes(x.tipo)).reduce((s,x)=>s+cents(x.detalhes.creditoEmergencial?.principal??0),0)}};
  const eventoPosterior=auditarEventoPosterior(d,eq,i+1),original=classificar(t);
  const notaNova=original.pontos!==null&&eventoPosterior.essencial&&eventoPosterior.credito>0&&eventoPosterior.contribuicao===null?{...original,pontos:null,estado:'evento_posterior_sem_conciliacao'}:original.pontos!==null&&eventoPosterior.descontoCandidato?{...original,pontos:0,estado:'credito_essencial_posterior_com_contribuicao_anterior_condicional'}:original;
  return {...t,...notaNova,pontosR74:original.pontos,eventoPosterior};
 });
 return {pontos:meses.some(m=>m.pontos===null)?null:meses.reduce((s,m)=>s+m.pontos,0),meses};
}

return auditar(d,{itens:Object.entries(resultados).map(([id,candidato])=>({id,candidato}))});})();
  const sub=resultados['decisoes.consequencias'];sub.componentes.impactos_futuros=impactoR78.pontos;sub.trilha.impactos_futuros={peso:25,fator:impactoR78.pontos===null?null:impactoR78.pontos/25,pontos:impactoR78.pontos,formula:'R78 experimental: cinco transições 5/2,5/0, consequências anteriores documentadas; uso legítimo de reserva não é penalizado',auditoriaEntrada:{id:'decisoes.consequencias.impactos_futuros.fator',expressao:'impactoR78.pontos === null ? null : impactoR78.pontos / 25',valor:impactoR78.pontos===null?null:impactoR78.pontos/25,insumos:{pontosImpacto:impactoR78.pontos,transicoes:impactoR78.meses.map(v=>({de:v.de,para:v.para,pontos:v.pontos,estado:v.estado}))}}};sub.evidencias.impactosR78=impactoR78;
  const itens=[];for(const [cat,subs] of Object.entries(RUBRICA_APROVADA_V120))for(const [id,maximo] of Object.entries(subs)){const chave=cat+'.'+id;const candidato=resultados[chave], valores=Object.values(candidato.componentes), completo=valores.every(Number.isFinite), pontos=completo?Math.round(valores.reduce((s,v)=>s+v,0)):null; const fontePeso=candidato.estado==='pesos_provisorios'?'divisao_homologada_R31':COMPONENTES_APROVADOS_V120[chave]?'mapa_aprovado_V120':'calculo_unitario_homologado_R31'; const estado=completo?'avaliado':'evidencia_insuficiente'; itens.push({id:chave,maximo,componentesAprovados:Object.fromEntries(Object.entries(candidato.trilha).map(([k,v])=>[k,v.peso])),fontePeso,pontos,candidato:{...candidato,pontos,estado},estado});}
  const aportes=r.filter(x=>x.tipo==='aporte').reduce((a,x)=>a+dinheiro(x.valor),0)/100,usos=r.filter(x=>x.tipo==='uso').reduce((a,x)=>a+dinheiro(x.valor),0)/100;
  // Soma oficial exclusivamente se os 45 componentes têm valor.
  const completas=itens.every(i=>Object.values(i.candidato.componentes).every(Number.isFinite));
  const somaCandidata=completas?itens.reduce((s,i)=>s+Math.round(Object.values(i.candidato.componentes).reduce((t,v)=>t+v,0)),0):null;
  return {status:completas?'avaliacao_homologada':'evidencia_insuficiente',versaoRubrica:'R31',revisaoMotor:'R90' ,total:somaCandidata,somaCandidata,itens,reserva:{aportes,usos,final:h[5].reserva,mesesComAporte:new Set(r.filter(x=>x.tipo==='aporte'&&x.valor>0).map(x=>x.mes)).size},maximo:1000};
 }
 return {validar,avaliar,avaliarEvolucao,avaliarFolgaFutura,avaliarEsforcoEncargos,avaliarCustoRelativoDividas,avaliarCustoComparativoCredito,avaliarContinuidadeCompromissos,classificarContinuidadeProvisionada,avaliarParcelasProprias,avaliarPrazoRegularizacao,avaliarConsequenciasImprevistos,avaliarCoberturaMargem,avaliarConflitoPrioridades,avaliarAdequacaoImprevisto,avaliarCustoImprevisto,avaliarRecuperacaoEquilibrio};
})();
