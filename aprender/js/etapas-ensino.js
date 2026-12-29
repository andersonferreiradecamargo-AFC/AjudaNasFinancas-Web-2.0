(function () {
  "use strict";
  const raiz=document.getElementById("etapas-ensino");
  const dados=window.AF_ETAPAS_ENSINO;
  if (!raiz || !dados) return;
  const selectores=[...raiz.querySelectorAll("[data-ee-etapa]")];
  const modos=[...raiz.querySelectorAll("[data-ee-modo]")];
  const titulo=raiz.querySelector("#ee-selecao-titulo");
  const corpo=raiz.querySelector("#ee-tabela-dados");
  const lista=raiz.querySelector("#ee-atividades-lista");
  const status=raiz.querySelector("#ee-status");
  let etapa="finais", modo="orientacoes";
  function el(tag,classe,texto){
    const node=document.createElement(tag);
    if(classe) node.className=classe;
    if(texto) node.textContent=texto;
    return node;
  }
  function desenharTabela(anos){
    const fragmento=document.createDocumentFragment();
    for(const item of anos){
      const tr=el("tr");
      const ano=el("th","ee-ano",item.ano); ano.scope="row"; tr.append(ano);
      const conteudos=el("td","",item.conteudos); conteudos.dataset.label="Conteúdos"; tr.append(conteudos);
      const habilidades=el("td"); habilidades.dataset.label="Habilidades curriculares";
      habilidades.append(el("strong","ee-bncc",item.bncc));
      if(item.complemento) habilidades.append(el("span","ee-complemento",item.complemento));
      tr.append(habilidades);
      const enfoque=el("td","",item.enfoque); enfoque.dataset.label="Enfoque pedagógico"; tr.append(enfoque);
      fragmento.append(tr);
    }
    corpo.replaceChildren(fragmento);
  }
  function desenharAtividades(anos){
    const fragmento=document.createDocumentFragment();
    for(const item of anos){
      const secao=el("details","ee-ano-atividades");
      const resumo=el("summary","",item.ano);
      secao.append(resumo);
      const painel=el("div","ee-ano-painel");
      if(!item.atividades.length){
        painel.append(el("p","ee-vazio","Nenhuma atividade em PDF publicada neste ano ainda."));
      } else {
        for(const material of item.atividades){
          const card=el("article","ee-material");
          card.append(el("h4","",material.titulo));
          if(material.descricao) card.append(el("p","",material.descricao));
          const links=el("div","ee-links");
          for(const [rotulo,url] of [["Baixar atividade (PDF)",material.pdf],["Gabarito (PDF)",material.gabarito]]){
            if(!url) continue;
            const link=el("a","",rotulo); link.href=url; link.download=""; links.append(link);
          }
          card.append(links); painel.append(card);
        }
      }
      secao.append(painel); fragmento.append(secao);
    }
    lista.replaceChildren(fragmento);
  }
  function atualizar(){
    const selecionado=dados[etapa];
    titulo.textContent=selecionado.titulo;
    selectores.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.eeEtapa===etapa)));
    modos.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.eeModo===modo)));
    raiz.querySelector("#ee-orientacoes").hidden=modo!=="orientacoes";
    raiz.querySelector("#ee-atividades").hidden=modo!=="atividades";
    status.textContent=selecionado.titulo+" — "+(modo==="orientacoes"?"Orientações pedagógicas":"Atividades em PDF");
  }
  function escolherEtapa(chave){
    if(!Object.hasOwn(dados,chave)) return;
    etapa=chave;
    desenharTabela(dados[etapa].anos); desenharAtividades(dados[etapa].anos);
    atualizar();
  }
  selectores.forEach(b=>b.addEventListener("click",()=>escolherEtapa(b.dataset.eeEtapa)));
  modos.forEach(b=>b.addEventListener("click",()=>{modo=b.dataset.eeModo; atualizar();}));
  escolherEtapa(etapa);
})();
