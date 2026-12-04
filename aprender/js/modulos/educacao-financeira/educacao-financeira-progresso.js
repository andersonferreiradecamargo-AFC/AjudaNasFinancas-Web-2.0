(()=>{'use strict';
const modulo=document.getElementById('educacao-financeira');if(!modulo)return;
// Progresso exclusivo do módulo 4. A trilha com IDs sem prefixo pertence ao módulo 1.
// Como nos módulos 1–3, o progresso pertence à abertura atual da página.
// Não restaurar conclusões de testes anteriores guardadas no navegador.
const etapas=['aprenda','faca','interprete','decida'];
const concluidas=new Set();
function ativo(){return modulo.classList.contains('modulo-aberto');}
function atualizar(){if(!ativo())return;
const pct=concluidas.size*25,terminou=pct===100;
const ct=document.getElementById('progressoCompactoTexto'),cf=document.getElementById('progressoCompactoPreenchimento'),cr=document.getElementById('progressoCompactoRotulo'),cm=document.getElementById('progressoCompactoMensagem'),compacto=document.getElementById('progressoCompacto');
if(ct)ct.textContent=pct+'%';if(cf)cf.style.width=pct+'%';if(cr)cr.textContent=terminou?'🏆 Educação Financeira concluída!':'Progresso — Educação Financeira';if(cm){cm.hidden=!terminou;if(terminou)cm.textContent='Você concluiu as quatro etapas.';}if(compacto)compacto.classList.toggle('concluido',terminou);
// Não modificar progressoTexto, trilhaPreenchimento, trilha-passo ou mensagemConclusao: pertencem ao Módulo 1.
}
function marcar(etapa,concluida){if(!etapas.includes(etapa))return;if(concluida)concluidas.add(etapa);else concluidas.delete(etapa);atualizar();}
document.addEventListener('ef:progresso',e=>{const d=e.detail||{};marcar(d.etapa,!!d.concluida)});
// Somente interação com um tema dentro do APRENDA; abrir/fechar a etapa não conta.
modulo.querySelectorAll('#efEtapaAPRENDA .subtopico-titulo').forEach(b=>b.addEventListener('click',()=>marcar('aprenda',true)));
document.addEventListener('af:modulo-ativo',e=>{if(e.detail?.id===modulo.id)atualizar();});
})();
