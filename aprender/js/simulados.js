/* Seleção, sorteio, dois modos de resolução e geração de atividades. */
(function(root){
"use strict";
const sortear=(array,rng=Math.random)=>{const a=array.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const filtrar=(banco,tema,nivel)=>banco.filter(q=>(tema==="todos"||q.tema===tema)&&(nivel==="todos"||q.nivel===nivel));
function selecionar(banco,tema,nivel,quantidade,rng=Math.random){
 const pool=filtrar(banco,tema,nivel);
 const n=Number(quantidade);
 if(!Number.isInteger(n)||n<1||n>pool.length)throw Error("Quantidade inválida");
 return sortear(pool,rng).slice(0,n).map(q=>{
   const ordem=sortear(q.alternativas.map((_,i)=>i),rng);
   return {...q,alternativas:ordem.map(i=>q.alternativas[i]),correta:ordem.indexOf(q.correta)};
 });
}
const resultado=(questoes,respostas)=>questoes.reduce((acc,q,i)=>acc+(q.correta===respostas[i]?1:0),0);
/* Uma sessão permanece apenas nesta aba, sem cadastro ou envio de dados. */
const CHAVE_SESSAO="ajudaFinancas.simulado.ativo.v1";
function criarSessao({modo,tema,nivel,questoes,respostas,verificadas,atual}){
 return {v:1,modo,tema,nivel,questoes:questoes.map(q=>({id:q.id,alternativas:q.alternativas.slice()})),
  respostas:respostas.slice(),verificadas:verificadas.slice(),atual};
}
function restaurarSessao(banco,s){
 if(!s||s.v!==1||!["estudo","avaliacao"].includes(s.modo)||!Array.isArray(s.questoes)||!Array.isArray(s.respostas)||!Array.isArray(s.verificadas))return null;
 const n=s.questoes.length;
 if(!n||n>banco.length||s.respostas.length!==n||s.verificadas.length!==n||!Number.isInteger(s.atual)||s.atual<0||s.atual>=n)return null;
 if(s.respostas.some(r=>r!==null&&(!Number.isInteger(r)||r<0||r>3))||
    s.verificadas.some((v,i)=>typeof v!=="boolean"||(v&&(s.respostas[i]===null||s.modo==="avaliacao"))))return null;
 if(s.modo==="estudo"&&s.verificadas.slice(0,s.atual).some(v=>!v))return null;
 const pool=filtrar(banco,s.tema,s.nivel),vistos=new Set(),questoes=[];
 for(const item of s.questoes){
  if(!item||vistos.has(item.id)||!Array.isArray(item.alternativas)||item.alternativas.length!==4||new Set(item.alternativas).size!==4)return null;
  const q=pool.find(x=>x.id===item.id);
  if(!q||!item.alternativas.every(x=>q.alternativas.includes(x)))return null;
  vistos.add(item.id);questoes.push({...q,alternativas:item.alternativas.slice(),correta:item.alternativas.indexOf(q.alternativas[q.correta])});
 }
 return {...s,questoes,respostas:s.respostas.slice(),verificadas:s.verificadas.slice()};
}
const api={sortear,filtrar,selecionar,resultado,criarSessao,restaurarSessao,CHAVE_SESSAO};
if(typeof module!=="undefined"){module.exports=api;return;}
const D=root.SimuladosDados,A=root.SimuladosArquivos;
const $=id=>document.getElementById(id);
if(!D||!A||!$("simulados"))return;
const letras="ABCD";
const e=(tag,txt,classe)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(classe)n.className=classe;return n;};
function comSinal(tag,txt,certo,classe=""){
 const n=e(tag,undefined,classe);
 const sinal=e("span",certo?"✓":"✕","feedback-sinal "+(certo?"feedback-correto":"feedback-erro"));
 sinal.setAttribute("aria-hidden","true");n.append(sinal,document.createTextNode(txt));return n;
}
const show=(id)=>{for(const n of ["sim-config","sim-execucao","sim-resultado","sim-material"])$(n).hidden=n!==id;};
let formato="online",modo="estudo",questoes=[],respostas=[],verificadas=[],atual=0,material=null,downloads=null;
function salvarSessao(){
 if(formato!=="online"||!questoes.length||$("sim-execucao").hidden)return false;
 try{
  const sessao=criarSessao({modo,tema:$("sim-tema").value,nivel:$("sim-nivel").value,questoes,respostas,verificadas,atual});
  root.sessionStorage.setItem(CHAVE_SESSAO,JSON.stringify(sessao));
  return true;
 }catch(_){return false;}
}
function limparSessao(){try{root.sessionStorage.removeItem(CHAVE_SESSAO);}catch(_){}}
function recuperarSessao(){
 try{
  const raw=root.sessionStorage.getItem(CHAVE_SESSAO);
  return raw?restaurarSessao(D.banco,JSON.parse(raw)):null;
 }catch(_){return null;}
}
function voltarSessao(){
 const salva=recuperarSessao();
 if(!salva)return false;
 modo=salva.modo;formato="online";questoes=salva.questoes;respostas=salva.respostas;verificadas=salva.verificadas;atual=salva.atual;
 $("sim-tema").value=salva.tema;$("sim-nivel").value=salva.nivel;
 configurar();atualizarQtd();$("sim-quantidade").value=String(questoes.length);
 show("sim-execucao");renderQuestao(false);return true;
}
const explicacoes={
 estudo:["Como funciona o Modo Estudo?","Após responder a cada questão, você poderá verificar se acertou ou errou, acompanhar a resolução comentada e compreender os cálculos antes de avançar para a próxima questão."],
 avaliacao:["Como funciona o Modo Avaliação?","Responda às questões sem consultar as correções durante o simulado. Ao finalizar, você poderá visualizar seu desempenho, conferir seus acertos e erros e acompanhar a resolução comentada das questões. Você pode rever suas respostas antes de finalizar."]
};
function configurar(){
 document.querySelectorAll("[data-sim-formato]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.simFormato===formato)));
 document.querySelectorAll("[data-sim-modo]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.simModo===modo)));
 $("sim-online-config").hidden=formato!=="online";$("sim-arquivo-config").hidden=formato!=="arquivo";
 const [t,p]=explicacoes[modo],painel=$("sim-modo-explicacao");
 painel.dataset.modo=modo;painel.replaceChildren(e("strong",t),e("p",p));
 $("sim-iniciar").textContent=formato==="online"?"Iniciar simulado":"Gerar atividade";
}
function atualizarQtd(){
 const lista=filtrar(D.banco,$("sim-tema").value,$("sim-nivel").value);
 const max=lista.length,ant=Number($("sim-quantidade").value)||10;
 const select=$("sim-quantidade");select.replaceChildren();
 for(let i=1;i<=max;i++){const op=e("option",i+" "+(i===1?"questão":"questões")+(i===max?" (todas disponíveis)":""));op.value=i;select.append(op);}
 select.value=String(Math.min(ant,max));
 $("sim-disponiveis").textContent=max+" "+(max===1?"questão disponível":"questões disponíveis")+" para essa seleção. As questões e alternativas são sorteadas sem repetição na mesma atividade.";
 $("sim-iniciar").disabled=!max;
}
document.querySelectorAll("[data-sim-formato]").forEach(b=>b.addEventListener("click",()=>{formato=b.dataset.simFormato;configurar();}));
document.querySelectorAll("[data-sim-modo]").forEach(b=>b.addEventListener("click",()=>{modo=b.dataset.simModo;configurar();}));
for(const id of ["sim-tema","sim-nivel"])$(id).addEventListener("change",atualizarQtd);
function novaSelecao(){return selecionar(D.banco,$("sim-tema").value,$("sim-nivel").value,Number($("sim-quantidade").value));}
function inicio(){
 questoes=novaSelecao();
 if(formato==="arquivo"){
  material={questoes,escola:$("sim-escola").value.trim(),titulo:$("sim-doc-titulo").value.trim()||"Simulado de Matemática Financeira",gabarito:$("sim-gabarito").checked,resolucao:$("sim-resolucao").checked};
  exibirMaterial();return;
 }
 atual=0;respostas=Array(questoes.length).fill(null);verificadas=Array(questoes.length).fill(false);
 show("sim-execucao");renderQuestao(true);salvarSessao();
}
function atualizarBotoes(){
 const estudo=modo==="estudo",respondida=respostas[atual]!==null;
 $("sim-voltar").hidden=estudo||atual===0;
 $("sim-verificar").hidden=!estudo||verificadas[atual];
 $("sim-verificar").disabled=!respondida;
 $("sim-proxima").hidden=estudo&&!verificadas[atual];
 $("sim-proxima").disabled=!respondida;
 $("sim-proxima").textContent=atual===questoes.length-1?"Finalizar simulado":"Próxima questão";
}
function renderQuestao(focus){
 const q=questoes[atual],estudo=modo==="estudo";
 $("sim-modo-atual").textContent=estudo?"Modo Estudo":"Modo Avaliação";
 $("sim-progresso").textContent="Questão "+(atual+1)+" de "+questoes.length;
 $("sim-tema-atual").textContent=D.temas[q.tema]+" · "+D.niveis[q.nivel];
 $("sim-barra").max=questoes.length;$("sim-barra").value=atual+1;
 $("sim-enunciado").textContent=q.enunciado;
 const alt=$("sim-alternativas");alt.replaceChildren();
 q.alternativas.forEach((x,i)=>{
  const label=e("label",undefined,"sim-alternativa"),r=e("input");r.type="radio";r.name="sim-resposta";r.value=i;r.checked=respostas[atual]===i;r.disabled=estudo&&verificadas[atual];
  const corrigida=estudo&&verificadas[atual],certa=corrigida&&i===q.correta,errada=corrigida&&i===respostas[atual]&&!certa;
  if(certa)label.classList.add("sim-certa");else if(errada)label.classList.add("sim-errada");
  r.addEventListener("change",()=>{respostas[atual]=i;atualizarBotoes();salvarSessao();});
  label.append(r,e("span",letras[i]+") "+x,"sim-alternativa-texto"));
  if(certa||errada)label.append(comSinal("span",certa?"Correta":"Resposta incorreta",certa,"sim-sinal-alternativa"));
  alt.append(label);
 });
 const feedback=$("sim-feedback");feedback.hidden=!estudo||!verificadas[atual];
 if(!feedback.hidden){
  const certo=respostas[atual]===q.correta;feedback.classList.toggle("sim-erro",!certo);
  feedback.replaceChildren(comSinal("strong",certo?"Muito bem! Você acertou.":"Sua resposta está incorreta.",certo,certo?"sim-certo-texto":"sim-erro-texto"));
  if(!certo)feedback.append(comSinal("strong","A resposta correta é "+letras[q.correta]+") "+q.alternativas[q.correta]+".",true,"sim-certo-texto"));
  feedback.append(e("p",q.resolucao));
 }
 else{feedback.replaceChildren();feedback.classList.remove("sim-erro");}
 atualizarBotoes();
 if(focus)$("sim-enunciado").focus({preventScroll:false});
}
function finalizar(){
 const acertos=resultado(questoes,respostas),total=questoes.length,percent=Math.round(acertos*100/total);
 $("sim-pontuacao").replaceChildren(e("strong",acertos+" de "+total+" acertos"),e("p",percent+"% de aproveitamento · "+(total-acertos)+" "+(total-acertos===1?"erro":"erros")));
 const revisao=$("sim-revisao");revisao.replaceChildren();
 questoes.forEach((q,i)=>{
  const certo=respostas[i]===q.correta,d=e("details",undefined,"sim-revisao-item");d.append(e("summary","Questão "+(i+1)+" — "+(certo?"Acertou":"Errou")),e("p",q.enunciado),comSinal("p","Sua resposta: "+letras[respostas[i]]+") "+q.alternativas[respostas[i]],certo,certo?"sim-certo-texto":"sim-erro-texto"),comSinal("p","Resposta correta: "+letras[q.correta]+") "+q.alternativas[q.correta],true,"sim-certo-texto"),e("p",q.resolucao));revisao.append(d);
 });
 limparSessao();show("sim-resultado");$("sim-resultado-titulo").focus();
}
$("sim-iniciar").addEventListener("click",inicio);
$("sim-verificar").addEventListener("click",()=>{if(respostas[atual]!==null){verificadas[atual]=true;renderQuestao(false);salvarSessao();$("sim-feedback").setAttribute("tabindex","-1");$("sim-feedback").focus();}});
$("sim-proxima").addEventListener("click",()=>{
 if(respostas[atual]===null||(modo==="estudo"&&!verificadas[atual]))return;
 if(atual===questoes.length-1){finalizar();return;} atual++;renderQuestao(true);salvarSessao();
});
$("sim-voltar").addEventListener("click",()=>{if(modo==="avaliacao"&&atual>0){atual--;renderQuestao(true);salvarSessao();}});
function voltarConfig(){limparSessao();$("sim-retorno-aviso").hidden=true;show("sim-config");$("sim-titulo").setAttribute("tabindex","-1");$("sim-titulo").focus();}
$("sim-cancelar").addEventListener("click",()=>{if(confirm("Ao voltar, você encerrará este simulado. Deseja continuar?"))voltarConfig();});
$("sim-refazer").addEventListener("click",voltarConfig);
function limparDownloads(){
 if(downloads){downloads.liberar();downloads=null;}
 for(const id of ["sim-pdf","sim-word"]){$(id).removeAttribute("href");$(id).setAttribute("aria-disabled","true");}
}
function exibirMaterial(){
 $("sim-material-info").textContent=material.questoes.length+" questões · "+(material.gabarito?"Com":"Sem")+" gabarito · "+(material.resolucao?"Com":"Sem")+" resolução comentada";
 $("sim-previa").replaceChildren(A.folha(material,document));show("sim-material");$("sim-material-titulo").focus();
 limparDownloads();
 const aviso=$("sim-download-aviso");
 try{
  downloads=A.prepararDownloads(material);
  for(const [id,tipo] of [["sim-pdf","pdf"],["sim-word","docx"]]){
   $(id).href=downloads.urls[tipo];$(id).removeAttribute("aria-disabled");
  }
  aviso.textContent="Os dois arquivos estão prontos. Clique no formato desejado para baixar.";
  if(root.self!==root.top)aviso.textContent+=" Caso a visualização incorporada bloqueie o download, abra o portal diretamente no navegador.";
 }catch(_){
  aviso.textContent="Não foi possível preparar os arquivos neste navegador. Tente gerar a atividade novamente.";
 }
 aviso.hidden=false;
}
$("sim-material-voltar").addEventListener("click",()=>{limparDownloads();voltarConfig();});
$("sim-novo-material").addEventListener("click",inicio);
for(const id of ["sim-pdf","sim-word"])$(id).addEventListener("click",ev=>{if(!downloads)ev.preventDefault();});
$("sim-abrir-calculadora").addEventListener("click",ev=>{
 ev.preventDefault();
 const aviso=$("sim-calculadora-aviso");
 if(!salvarSessao()){
  aviso.textContent="Não foi possível guardar seu simulado nesta aba. Para não perder as respostas, a calculadora não será aberta. Confira se o armazenamento do navegador está permitido.";
  aviso.hidden=false;return;
 }
 aviso.hidden=true;
 root.location.assign(ev.currentTarget.href);
});
configurar();atualizarQtd();
const retomado=voltarSessao();
const retorno=new URLSearchParams(root.location.search).get("retorno")==="calculadora";
if(retorno&&!retomado){
 const aviso=$("sim-retorno-aviso");aviso.textContent="Não encontramos um simulado em andamento nesta aba. Você pode iniciar outro abaixo.";aviso.hidden=false;
}
if(retorno){
 // Remove o parâmetro de retorno, sem alterar o hash nem acrescentar navegação.
 try{const url=new URL(root.location.href);url.searchParams.delete("retorno");root.history.replaceState(null,"",url);}catch(_){}
}
})(typeof window!=="undefined"?window:globalThis);
