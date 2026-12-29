/* Navegação das seções de aprendizagem, preservando o estado dos módulos. */
(function () {
    "use strict";
    const sobre = document.getElementById("sobre");
    const dlf = document.getElementById("dlf");
    const simulados = document.getElementById("simulados");
    const etapas = document.getElementById("etapas-ensino");
    const main = sobre && sobre.parentElement;
    const menus = {
        sobre: document.querySelector("[data-menu-sobre]"),
        dlf: document.querySelector("[data-menu-dlf]"),
        simulados: document.querySelector("[data-menu-simulados]"),
        etapas: document.querySelector("[data-menu-etapas]"),
        modulos: document.querySelector("[data-menu-modulos]")
    };
    if (!main || !menus.sobre || !menus.modulos) return;

    function atualizar(reposicionar) {
        const pagina = location.hash === "#sobre" ? "sobre" :
            (location.hash === "#dlf" && dlf && menus.dlf ? "dlf" :
            (location.hash === "#simulados" && simulados && menus.simulados ? "simulados" :
            (location.hash === "#etapas-ensino" && etapas && menus.etapas ? "etapas" : "modulos")));
        main.classList.toggle("sobre-aberto", pagina === "sobre");
        main.classList.toggle("dlf-aberto", pagina === "dlf");
        main.classList.toggle("sim-aberto", pagina === "simulados");
        main.classList.toggle("ee-aberto", pagina === "etapas");
        Object.entries(menus).forEach(([chave, menu]) => {
            if (!menu) return;
            menu.classList.toggle("ativo", pagina === chave);
            if (pagina === chave) menu.setAttribute("aria-current", "location");
            else menu.removeAttribute("aria-current");
        });
        if (reposicionar && pagina !== "modulos") {
            (pagina === "sobre" ? sobre : pagina === "dlf" ? dlf : pagina === "etapas" ? etapas : simulados).focus({preventScroll: true});
            window.scrollTo({top:0,behavior:"auto"});
        }
    }
    atualizar(false);
    window.addEventListener("hashchange", function () { atualizar(true); });
})();
