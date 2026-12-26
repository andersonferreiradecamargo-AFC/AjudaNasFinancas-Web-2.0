/* Sobre usa o menu existente e mantém o estado dos módulos durante a visita. */
(function () {
    "use strict";
    const secao = document.getElementById("sobre");
    const main = secao && secao.parentElement;
    const menuSobre = document.querySelector("[data-menu-sobre]");
    const menuModulos = document.querySelector("[data-menu-modulos]");
    if (!main || !menuSobre || !menuModulos) return;

    function atualizar(reposicionar) {
        const sobreAberto = location.hash === "#sobre";
        main.classList.toggle("sobre-aberto", sobreAberto);
        menuSobre.classList.toggle("ativo", sobreAberto);
        menuModulos.classList.toggle("ativo", !sobreAberto);
        if (sobreAberto) {
            menuSobre.setAttribute("aria-current", "location");
            menuModulos.removeAttribute("aria-current");
            if (reposicionar) {
                secao.focus({preventScroll: true});
                window.scrollTo({top: 0, behavior: "auto"});
            }
        } else {
            menuModulos.setAttribute("aria-current", "location");
            menuSobre.removeAttribute("aria-current");
        }
    }
    atualizar(false);
    window.addEventListener("hashchange", function () { atualizar(true); });
})();
