/* Testes de lógica sem navegador. Não substituem testes de renderização. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const raiz = path.resolve(__dirname, "..");
const ler = p => fs.readFileSync(path.join(raiz, p), "utf8");
function elemento() {
    const classes = new Set(), atributos = new Map();
    return {
        classes, atributos, foco: 0,
        classList: {toggle(k, v) { v ? classes.add(k) : classes.delete(k); }},
        setAttribute(k, v) { atributos.set(k, v); },
        removeAttribute(k) { atributos.delete(k); },
        focus() { this.foco++; }
    };
}
function navegacao(hashInicial) {
    const main = elemento(), secao = elemento(), sobre = elemento(), modulos = elemento();
    secao.parentElement = main;
    const listeners = {};
    const location = {hash: hashInicial};
    let rolagens = 0;
    const window = {
        addEventListener(tipo, fn) {listeners[tipo] = fn;},
        scrollTo() {rolagens++;}
    };
    const document = {
        getElementById() {return secao;},
        querySelector(s) {return s === "[data-menu-sobre]" ? sobre : modulos;}
    };
    vm.runInNewContext(ler("aprender/js/sobre.js"), {document, window, location});
    function verificar(ativo) {
        assert.equal(main.classes.has("sobre-aberto"), ativo);
        assert.equal(sobre.classes.has("ativo"), ativo);
        assert.equal(modulos.classes.has("ativo"), !ativo);
        assert.equal(sobre.atributos.has("aria-current"), ativo);
        assert.equal(modulos.atributos.has("aria-current"), !ativo);
    }
    function ir(hash) {location.hash = hash; listeners.hashchange();}
    verificar(hashInicial === "#sobre");
    ir("#sobre"); verificar(true);
    assert.equal(secao.foco, 1); assert.equal(rolagens, 1);
    ir("#porcentagem"); verificar(false);
    ir("#sobre"); verificar(true);
    ir(""); verificar(false);
    assert.equal(secao.foco, 2); assert.equal(rolagens, 2);
}
navegacao("");
navegacao("#sobre");
console.log("OK | abertura, hash direto, retorno, foco e navegação pelo histórico");

function estatisticas() {
    // Exercita a função real, com dependências de DOM/Analytics substituídas
    // por objetos locais: não carrega tag nem transmite eventos.
    const texto = ler("assets/estatisticas.js");
    const trecho = texto.slice(texto.indexOf("  function aprendizagem(signal)"),
                               texto.indexOf("  function calculadora(signal)"));
    const location = {hash: ""};
    const listeners = {}, docListeners = {}, historico = [], eventos = [];
    let aberto = {id: "porcentagem", querySelector() {return null;}};
    const ctx = {
        location, titulo: "Quero Aprender",
        modulos: {porcentagem: "Porcentagem"}, etapas: {},
        area: null, emitir(nome) {eventos.push(nome);},
        mudar(proxima) {
            if (ctx.area?.area_site === proxima.area_site) return false;
            ctx.area = JSON.parse(JSON.stringify(proxima)); historico.push(ctx.area); return true;
        },
        window: {addEventListener(tipo, fn) {listeners[tipo] = fn;}},
        document: {
            querySelector() {return aberto;},
            addEventListener(tipo, fn) {docListeners[tipo] = fn;}
        }
    };
    vm.runInNewContext(trecho + "\naprendizagem({});", ctx);
    assert.equal(ctx.area.area_site, "Quero Aprender / Porcentagem");
    location.hash = "#sobre"; listeners.hashchange();
    assert.deepEqual(ctx.area, {area_site: "Quero Aprender / Sobre"});
    docListeners["af:modulo-ativo"]();
    assert.equal(historico.length, 2);
    location.hash = "#porcentagem"; listeners.hashchange();
    assert.equal(ctx.area.modulo, "Porcentagem");
    assert.equal(eventos.length, 0, "retornar por hash não reconta módulo aberto");
    aberto = null;
    docListeners["af:modulo-ativo"]();
    assert.deepEqual(ctx.area, {area_site: "Quero Aprender"});
}
estatisticas();
console.log("OK | área Sobre sem contabilizar tempo no módulo oculto; retorno sem evento de abertura fictício");
