(function () {
    "use strict";
    const raiz = document.getElementById("dlf");
    if (!raiz || typeof DLF_DADOS === "undefined") return;
    const {categorias, termos, casos, fontes} = DLF_DADOS;
    const $ = id => document.getElementById(id);
    const n = (tag, classe, texto) => {
        const el = document.createElement(tag);
        if (classe) el.className = classe;
        if (texto !== undefined) el.textContent = texto;
        return el;
    };
    const normalizar = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").trim();
    const termoPorId = new Map(termos.map(t => [t[0],t]));
    const catPorId = new Map(categorias.map(c => [c.id,c]));
    const cor = (el, categoria) => el.dataset.dlfCategoria = categoria;
    const tituloCat = id => catPorId.get(id).titulo;
    const botao = (classe, texto) => {
        const b = n("button",classe,texto); b.type = "button"; return b;
    };

    let categoria = "banco", modo = "palavras";
    const busca = $("dlf-busca"), lista = $("dlf-lista"), limpar = $("dlf-limpar");
    const categoriasEl = $("dlf-categorias");
    const botoesCat = categorias.map(c => {
        const el = botao("dlf-categoria",c.titulo);
        cor(el,c.id); el.dataset.filtro = c.id;
        el.addEventListener("click",() => {
            categoria = c.id; busca.value = ""; renderizarPalavras();
        });
        categoriasEl.append(el); return el;
    });
    const todas = botao("dlf-categoria dlf-todas","Todas");
    todas.dataset.filtro = "todas";
    todas.addEventListener("click", () => {categoria = "todas"; busca.value = ""; renderizarPalavras();});
    categoriasEl.append(todas); botoesCat.push(todas);

    function blocoTermo(t) {
        const card = n("article","dlf-termo"); cor(card,t[1]);
        const categoria = n("p","dlf-termo-cat",tituloCat(t[1]));
        const titulo = n("h3","",t[2]);
        const definicao = n("p","dlf-definicao",t[3]);
        const detalhes = n("details","dlf-exemplo");
        detalhes.append(n("summary","","Exemplo do cotidiano"),n("p","",t[4]));
        card.append(categoria,titulo,definicao,detalhes);
        return card;
    }

    function renderizarPalavras() {
        const consulta = normalizar(busca.value);
        limpar.hidden = !busca.value;
        botoesCat.forEach(b => b.setAttribute("aria-pressed",String(
            consulta ? b.dataset.filtro === "todas" : b.dataset.filtro === categoria)));
        const encontrados = termos.filter(t => consulta
            ? normalizar([t[2],t[3],tituloCat(t[1])].join(" ")).includes(consulta)
            : categoria === "todas" || t[1] === categoria);
        $("dlf-contagem").textContent = (consulta ? "Busca em todas as categorias · " : "") +
            encontrados.length + (encontrados.length === 1 ? " palavra" : " palavras");
        lista.replaceChildren();
        if (!encontrados.length) lista.append(n("p","dlf-vazio","Nenhuma palavra encontrada. Tente outro termo ou escolha uma categoria."));
        else encontrados.forEach(t => lista.append(blocoTermo(t)));
    }
    busca.addEventListener("input",renderizarPalavras);
    limpar.addEventListener("click",()=>{busca.value=""; renderizarPalavras(); busca.focus();});

    function selecionarModo(novo) {
        modo = novo;
        for (const tipo of ["palavras","casos"]) {
            $("dlf-modo-"+tipo).setAttribute("aria-pressed",String(tipo===modo));
            $("dlf-"+tipo).hidden = tipo!==modo;
        }
    }
    $("dlf-modo-palavras").addEventListener("click",()=>selecionarModo("palavras"));
    $("dlf-modo-casos").addEventListener("click",()=>selecionarModo("casos"));

    function blocoCaso(caso) {
        const card = n("article","dlf-caso"); cor(card,caso.categoria);
        const cat = n("p","dlf-termo-cat",tituloCat(caso.categoria));
        const h = n("h3","",caso.titulo);
        const texto = n("p","dlf-caso-texto");
        const painel = n("div","dlf-consulta");
        painel.id = "dlf-consulta-"+caso.id; painel.hidden=true;
        painel.setAttribute("aria-live","polite");
        const botoes = [];
        let ativo = null;
        for (const parte of caso.texto) {
            if (typeof parte === "string") { texto.append(document.createTextNode(parte)); continue; }
            const t = termoPorId.get(parte.termo);
            const b = botao("dlf-palavra",parte.rotulo); cor(b,t[1]);
            b.setAttribute("aria-label",parte.rotulo+": consultar significado");
            b.setAttribute("aria-controls",painel.id);
            b.setAttribute("aria-expanded","false");
            botoes.push(b);
            b.addEventListener("click",()=>{
                if (ativo === b) {
                    ativo=null; painel.hidden=true; b.setAttribute("aria-expanded","false"); return;
                }
                ativo=b; botoes.forEach(x=>x.setAttribute("aria-expanded",String(x===b)));
                cor(painel,t[1]);
                painel.replaceChildren(n("strong","",t[2]),n("p","",t[3]),n("p","dlf-consulta-exemplo","Exemplo: "+t[4]));
                const fechar=botao("dlf-fechar","Fechar significado");
                fechar.addEventListener("click",()=>{painel.hidden=true; ativo=null; b.setAttribute("aria-expanded","false"); b.focus();});
                painel.append(fechar); painel.hidden=false;
            });
            texto.append(b);
        }
        const grupo = n("fieldset","dlf-pergunta");
        grupo.append(n("legend","",caso.pergunta));
        const feedback = n("p","dlf-feedback"); feedback.hidden=true;
        feedback.setAttribute("role","status");
        caso.alternativas.forEach(([rotulo,explicacao],i)=>{
            const label=n("label","dlf-alternativa");
            const input=n("input"); input.type="radio"; input.name="dlf-"+caso.id; input.value=String(i);
            input.addEventListener("change",()=>{
                const certo = i===caso.correta;
                feedback.classList.toggle("dlf-certo",certo);
                feedback.classList.toggle("dlf-tente",!certo);
                feedback.textContent=(certo?"Correto! ":"Tente novamente. ")+explicacao;
                feedback.hidden=false;
            });
            label.append(input,n("span","",rotulo)); grupo.append(label);
        });
        card.append(cat,h,texto,painel,grupo,feedback);
        return card;
    }
    casos.forEach(c => $("dlf-situacoes").append(blocoCaso(c)));
    fontes.forEach(([rotulo,url])=>{
        const li=n("li"), a=n("a","",rotulo); a.href=url; a.target="_blank"; a.rel="noopener";
        li.append(a); $("dlf-fontes-lista").append(li);
    });
    selecionarModo("palavras"); renderizarPalavras();
})();
