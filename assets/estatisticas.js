// Ajuda nas Finanças 2.1 — medição opcional, separada dos dados das atividades.
(() => {
  'use strict';

  const pagina = document.currentScript.dataset.pagina;
  const paginas = {
    inicio: ['Início', ''],
    calculadora: ['Calculadora', 'calcular/'],
    aprender: ['Quero Aprender', 'aprender/'],
    jogo: ['Jogo Extra', 'decida/']
  };
  const [titulo, pasta] = paginas[pagina];
  const raiz = '/AjudaNasFinancas-Web-2.0/';
  const caminho = raiz + pasta;
  const previa = location.protocol === 'file:' ||
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  // Evita que cópias, outros projetos e ambientes de teste alimentem a propriedade.
  if (!previa && (location.origin !== 'https://andersonferreiradecamargo-afc.github.io' ||
      ![caminho, caminho + 'index.html'].includes(location.pathname))) return;

  const id = 'G-DCNN9HXMEW';
  const chave = 'af.web21.estatisticas.v1';
  const validade = 90 * 86400;
  const bloqueio = 'ga-disable-' + id;
  const modulos = {
    'porcentagem': 'Porcentagem', 'juros-simples': 'Juros Simples',
    'juros-compostos': 'Juros Compostos', 'educacao-financeira': 'Educação Financeira'
  };
  const etapas = {aprenda: 'APRENDA', faca: 'FAÇA', interprete: 'INTERPRETE', decida: 'DECIDA'};
  let ativo = false;
  let configurado = false;
  let expira = 0;
  let ciclo;
  let area;
  let inicioFoco = null;
  let intervalo;
  let suspensa = false;

  // Links de divulgação usam somente origens pré-definidas. Não copiar parâmetros
  // arbitrários, fragmentos, dados de formulários ou identificadores de usuários.
  function endereco() {
    const url = new URL(location.pathname, location.origin);
    const origem = new URLSearchParams(location.search).get('utm_source');
    if (['sala', 'professores', 'pesquisa', 'redes'].includes(origem)) {
      url.search = new URLSearchParams({
        utm_source: origem, utm_medium: 'link', utm_campaign: 'ajuda_21'
      });
    }
    return url.href;
  }

  function referencia() {
    if (!document.referrer) return '';
    try {
      const ref = new URL(document.referrer);
      if (ref.origin === location.origin && Object.values(paginas).some(([, dir]) =>
          [raiz + dir, raiz + dir + 'index.html'].includes(ref.pathname))) {
        return ref.origin + ref.pathname;
      }
      return ref.protocol === 'https:' ? ref.origin + '/' : '';
    } catch { return ''; }
  }

  function tag() { window.dataLayer.push(arguments); }

  function conectar() {
    window[bloqueio] = false;
    if (configurado) {
      tag('consent', 'update', {analytics_storage: 'granted'});
      return;
    }
    configurado = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = tag;
    tag('consent', 'default', {
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
      analytics_storage: 'granted'
    });
    tag('js', new Date());
    tag('config', id, {
      send_page_view: false,
      page_location: endereco(), page_referrer: referencia(),
      page_title: 'Ajuda nas Finanças | ' + titulo,
      allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_prefix: 'af21', cookie_path: raiz, cookie_expires: validade, cookie_update: false
    });
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }

  const totais = new Map();
  let relogio;
  function duracao(segundos) {
    const min = Math.floor(segundos / 60);
    return min + ' min ' + String(Math.floor(segundos % 60)).padStart(2, '0') + ' s';
  }
  function resumoLocal() {
    if (!painel.open || !ativo) return;
    const linhas = new Map(totais);
    const atual = area?.area_site;
    if (atual) {
      const parcial = inicioFoco === null ? 0 : (performance.now() - inicioFoco) / 1000;
      linhas.set(atual, (linhas.get(atual) || 0) + parcial);
    }
    resumo.replaceChildren();
    for (const [nome, segundos] of linhas) {
      const rotulo = document.createElement('dt');
      const valor = document.createElement('dd');
      rotulo.textContent = nome;
      valor.textContent = duracao(segundos);
      resumo.append(rotulo, valor);
    }
  }

  function registrarPrevia(nome, campos) {
    const local = campos.area_site;
    if (nome === 'tempo_area') {
      totais.set(local, (totais.get(local) || 0) + campos.segundos_foco);
      return;
    }
    const item = document.createElement('li');
    const hora = document.createElement('time');
    hora.textContent = new Date().toLocaleString('pt-BR');
    const rotulos = {
      page_view: 'Página visitada', area_aberta: 'Área aberta', modulo_aberto: 'Módulo aberto',
      calculo_realizado: 'Cálculo realizado', jogo_iniciado: 'Partida iniciada',
      mes_concluido: 'Mês concluído', jogo_concluido: 'Partida concluída',
      jogo_reiniciado: 'Nova partida após a conclusão'
    };
    const acao = rotulos[nome] || (campos.etapa ? 'Etapa aberta' : nome);
    item.append(hora, acao + ' · ' + local);
    if (lista.childElementCount >= 60) lista.lastElementChild.remove();
    lista.prepend(item);
  }

  function emitir(nome, extra = {}) {
    if (!ativo || Date.now() >= expira) return;
    const campos = {versao_site: 'web_2_1', ...area, ...extra};
    if (previa) {
      registrarPrevia(nome, campos);
    } else {
      tag('event', nome, {...campos, send_to: id});
    }
  }

  // Apenas trechos disjuntos de aba visível e janela em foco. Um pulso por minuto
  // evita perder a visita inteira quando o sistema encerra o navegador sem aviso.
  function pausar() {
    if (inicioFoco === null) return;
    const segundos = Math.round(performance.now() - inicioFoco) / 1000;
    inicioFoco = null;
    if (segundos > 0) emitir('tempo_area', {segundos_foco: segundos});
  }
  function retomar() {
    if (ativo && !suspensa && !document.hidden && document.hasFocus() && inicioFoco === null) {
      inicioFoco = performance.now();
    }
  }
  function mudar(proxima) {
    if (area?.area_site === proxima.area_site) return false;
    pausar();
    area = proxima;
    emitir('area_aberta');
    retomar();
    return true;
  }

  function aprendizagem(signal) {
    function atualizar(inicial) {
      if (location.hash === '#sobre' || location.hash === '#dlf' || location.hash === '#simulados' || location.hash === '#etapas-ensino') {
        const secao = {'#sobre': 'Sobre', '#dlf': 'DLF', '#simulados': 'Simulados', '#etapas-ensino': 'Etapas de Ensino'}[location.hash];
        mudar({area_site: titulo + ' / ' + secao});
        return;
      }
      const aberto = document.querySelector('section.modulo.modulo-aberto');
      const modulo = modulos[aberto?.id];
      if (!modulo) {
        mudar({area_site: titulo});
        return;
      }
      const el = aberto.querySelector('.etapa.acordeao.aberto');
      const codigo = Object.keys(etapas).find(k => el?.classList.contains(k));
      const etapa = etapas[codigo];
      const novoModulo = area?.modulo !== modulo;
      const proxima = {area_site: [titulo, modulo, etapa].filter(Boolean).join(' / '), modulo};
      if (etapa) proxima.etapa = etapa;
      if (!mudar(proxima) || inicial) return;
      if (novoModulo) emitir('modulo_aberto');
      if (etapa) emitir('etapa_' + codigo);
    }
    atualizar(true);
    document.addEventListener('af:modulo-ativo', () => atualizar(false), {signal});
    window.addEventListener('hashchange', () => atualizar(true), {signal});
    document.addEventListener('click', e => {
      if (e.target.closest('.acordeao-titulo')) atualizar(false);
    }, {signal});
  }

  function calculadora(signal) {
    mudar({area_site: titulo});
    const botao = document.getElementById('calcular');
    // Só verifica se o cálculo preencheu ao menos um campo antes vazio.
    // Não lê nem transmite capital, taxa, prazo, juros ou montante.
    let vazios = [];
    botao.addEventListener('click', () => {
      vazios = Array.from(document.querySelectorAll('.campo input:placeholder-shown'));
    }, {signal, capture: true});
    botao.addEventListener('click', () => {
      if (vazios.some(input => !input.matches(':placeholder-shown'))) emitir('calculo_realizado');
    }, {signal});
  }

  function jogo(signal) {
    // O motor R90 e a interface R92 permanecem intocados. Observamos a transição
    // já confirmada pelo render, inclusive se o jogador cancelar uma ação.
    const tela = document.getElementById('app');
    let faseAnterior;
    let repeticao = false;
    function atualizar() {
      const fase = tela.dataset.fase;
      const anterior = faseAnterior;
      if (!fase || fase === anterior) return;
      faseAnterior = fase;
      if (fase === 'inicio') {
        repeticao = anterior === 'fim';
        mudar({area_site: titulo + ' / Apresentação'});
        return;
      }
      if (fase === 'fim') {
        mudar({area_site: titulo + ' / Resultado'});
        if (anterior === 'fechamento') emitir('jogo_concluido');
        return;
      }
      const passos = Array.from(tela.querySelectorAll('.step > i'));
      const mes = passos.findIndex(el => el.classList.contains('active')) + 1;
      if (mes < 1 || mes > 6) return;
      mudar({area_site: titulo + ' / Mês ' + mes, mes_jogo: 'M' + mes});
      if (anterior === 'inicio' && mes === 1 && fase === 'orcamento') {
        emitir('jogo_iniciado');
        if (repeticao) emitir('jogo_reiniciado');
      }
      if (anterior && fase === 'fechamento') emitir('mes_concluido');
    }
    atualizar();
    const observador = new MutationObserver(atualizar);
    observador.observe(tela, {attributes: true, attributeFilter: ['data-fase']});
    signal.addEventListener('abort', () => observador.disconnect(), {once: true});
  }

  function ativar() {
    if (ativo) return;
    if (!previa) conectar();
    ativo = true;
    ciclo = new AbortController();
    const signal = ciclo.signal;
    emitir('page_view', {area_site: titulo});
    if (pagina === 'aprender') aprendizagem(signal);
    else if (pagina === 'calculadora') calculadora(signal);
    else if (pagina === 'jogo') jogo(signal);
    else mudar({area_site: titulo});
    window.addEventListener('blur', pausar, {signal});
    window.addEventListener('focus', retomar, {signal});
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pausar();
      else retomar();
    }, {signal});
    intervalo = setInterval(() => {
      if (Date.now() >= expira) { sincronizar(); return; }
      pausar();
      retomar();
    }, 60000);
  }

  function removerCookies() {
    // Preserva os cookies de outras versões e aplicativos no mesmo domínio.
    for (const cookie of document.cookie.split(';')) {
      const nome = cookie.split('=')[0].trim();
      if (!nome.startsWith('af21_')) continue;
      for (const path of [raiz, '/']) {
        const remover = nome + '=; Max-Age=0; Path=' + path + '; Secure';
        document.cookie = remover;
        document.cookie = remover + '; Domain=' + location.hostname;
      }
    }
  }

  function desativar() {
    ativo = false;
    inicioFoco = null;
    area = undefined;
    ciclo?.abort();
    clearInterval(intervalo);
    if (previa) {
      clearInterval(relogio);
      painel.open = false;
      totais.clear();
      lista.replaceChildren();
      resumo.replaceChildren();
      return;
    }
    window[bloqueio] = true;
    if (configurado) tag('consent', 'update', {analytics_storage: 'denied'});
    try { removerCookies(); } catch { /* cookies indisponíveis */ }
  }

  // A escolha é opcional. Sem autorização, a biblioteca externa nem é carregada.
  const aviso = document.createElement('aside');
  aviso.className = 'af-priv';
  aviso.id = 'af-privacidade';
  aviso.setAttribute('aria-label', 'Privacidade e estatísticas');
  aviso.innerHTML = `
    <div class="af-interior">
      <div class="af-texto">
        <strong></strong>
        <div class="af-explicacao"></div>
        <details>
          <summary>Como funciona</summary>
          <div class="af-detalhes"></div>
        </details>
      </div>
      <div class="af-acoes">
        <button type="button" data-escolha="nao">Recusar</button>
        <button type="button" data-escolha="sim">Permitir</button>
      </div>
    </div>`;
  const rodape = document.createElement('div');
  rodape.className = 'af-rodape';
  rodape.innerHTML = `
    <a class="af-privacidade" href="#af-privacidade" aria-controls="af-privacidade" aria-expanded="false">Privacidade</a>
    <details hidden>
      <summary>Ver a prévia desta página</summary>
      <strong>Tempo em foco por área</strong>
      <dl></dl>
      <strong>Horários e ações mais recentes</strong>
      <ol></ol>
    </details>`;
  const ajustar = rodape.querySelector('.af-privacidade');
  const painel = rodape.querySelector('details');
  const lista = painel.querySelector('ol');
  const resumo = painel.querySelector('dl');
  painel.addEventListener('toggle', () => {
    clearInterval(relogio);
    if (previa && painel.open && ativo) {
      resumoLocal();
      relogio = setInterval(resumoLocal, 1000);
    }
  });
  const aceitar = aviso.querySelector('[data-escolha="sim"]');
  const negar = aviso.querySelector('[data-escolha="nao"]');
  const tituloAviso = aviso.querySelector('strong');
  if (previa) tituloAviso.textContent = 'Prévia local das estatísticas';
  aviso.querySelector('.af-explicacao').textContent = previa ?
    'Simule as visitas nesta página. Os registros aparecem no rodapé e ficam só neste navegador, sem envio ao Google.' :
    'Para melhorar as atividades, usamos o Google Analytics com cookies, se você permitir. Ele registra o horário da visita, as áreas que você abre e o tempo em que cada uma fica em foco. Você pode recusar e usar tudo. Se você é criança, deixe a decisão para seu responsável.';
  aviso.querySelector('.af-detalhes').textContent = previa ?
    'A simulação termina ao trocar de página. Selecione Simular em cada página que quiser testar.' :
    'O Google Analytics pode identificar o tipo de aparelho, a localização aproximada e de onde veio a visita. ' +
    'O site registra que você fez um cálculo, quais etapas abriu e até que mês chegou no jogo. ' +
    'Esses registros não incluem nomes, valores digitados, respostas ou notas. ' +
    'Sua escolha vale por até 90 dias neste navegador. Para mudar, abra Privacidade no fim da página. ' +
    'Recusar interrompe a medição e não apaga dados já enviados.';
  if (!previa) {
    const informacoes = document.createElement('a');
    informacoes.href = 'https://policies.google.com/technologies/partner-sites?hl=pt-BR';
    informacoes.rel = 'noreferrer';
    informacoes.textContent = 'Como o Google usa os dados de sites e apps';
    aviso.querySelector('.af-detalhes').append(' ', informacoes);
  }
  if (previa) { aceitar.textContent = 'Simular'; negar.textContent = 'Pular'; }
  document.body.prepend(aviso);
  document.body.append(rodape);
  // Na calculadora o link permanece no próprio rodapé das estatísticas.
  const rodapePagina = document.querySelector('body > footer');
  if (rodapePagina) rodapePagina.append(ajustar);

  function exibir(mostrar) {
    aviso.hidden = !mostrar;
    ajustar.setAttribute('aria-expanded', String(mostrar));
    painel.hidden = !previa || !ativo;
  }
  ajustar.addEventListener('click', evento => {
    evento.preventDefault();
    if (rodape.contains(aviso) && !aviso.hidden) {
      exibir(false);
      return;
    }
    aviso.querySelector('details').open = false;
    painel.before(aviso);
    exibir(true);
    negar.focus();
  });
  function aplicar(escolha) {
    if (escolha === 'sim') ativar();
    else desativar();
    if (!previa) {
      tituloAviso.textContent = escolha
        ? (ativo ? 'Estatísticas permitidas neste navegador.' : 'Estatísticas recusadas neste navegador.')
        : 'Podemos medir o uso do site?';
    }
    exibir(!escolha);
  }
  for (const botao of [aceitar, negar]) {
    botao.addEventListener('click', () => {
      const escolha = botao.dataset.escolha;
      expira = Date.now() + validade * 1000;
      if (!previa) {
        try { localStorage.setItem(chave, JSON.stringify({escolha, expira})); }
        catch { /* Sem armazenamento, a escolha vale só nesta página. */ }
      }
      aplicar(escolha);
      if (rodape.contains(aviso)) ajustar.focus({preventScroll:true});
    });
  }
  function sincronizar() {
    let salvo;
    try { salvo = JSON.parse(localStorage.getItem(chave)); } catch { /* recusar por padrão */ }
    if (salvo && Number.isFinite(salvo.expira) && salvo.expira > Date.now() &&
        ['sim','nao'].includes(salvo.escolha)) {
      expira = salvo.expira;
      aplicar(salvo.escolha);
    } else aplicar(null);
  }
  window.addEventListener('pagehide', () => { suspensa = true; pausar(); });
  window.addEventListener('pageshow', e => {
    suspensa = false;
    if (!e.persisted) return;
    const estavaAtivo = ativo;
    if (!previa) sincronizar();
    if (estavaAtivo && ativo) {
      emitir('page_view', {area_site: titulo});
      emitir('area_aberta');
      retomar();
    }
  });
  if (!previa) {
    window.addEventListener('storage', e => {
      if (e.key === chave || e.key === null) sincronizar();
    });
    sincronizar();
  } else exibir(true);
})();
