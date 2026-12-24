"""Testes do site em Chromium com rotas locais. Não acessa o painel nem envia dados."""
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit
import os
from playwright.sync_api import sync_playwright, expect

SITE = Path(__file__).resolve().parents[1]
BASE = 'https://andersonferreiradecamargo-afc.github.io/AjudaNasFinancas-Web-2.0/'
TAG = 'https://www.googletagmanager.com/gtag/js?id=G-DCNN9HXMEW'
SIM, NAO = '[data-escolha=sim]', '[data-escolha=nao]'


def ambiente(browser, largura=1280):
    contexto = browser.new_context(viewport={'width': largura, 'height': 844},
                                   is_mobile=largura < 600, service_workers='block')
    tags, erros = [], []

    def servir(rota):
        url = rota.request.url
        if url == TAG:
            tags.append(url)
            # Usa a fila real do site. Não executa scripts de terceiros.
            return rota.fulfill(body='/* teste local */', content_type='application/javascript')
        if url.startswith(BASE):
            nome = urlsplit(url[len(BASE):]).path
            arquivo = (SITE / nome).resolve()
            if arquivo.is_dir():
                arquivo = arquivo / 'index.html'
            if SITE in arquivo.parents and arquivo.is_file():
                return rota.fulfill(path=arquivo)
        erros.append(url)
        rota.abort()

    contexto.route('**/*', servir)
    contexto.on('page', lambda p: p.on('pageerror', lambda e: erros.append(str(e))))
    pagina = contexto.new_page()
    pagina.set_default_timeout(4000)
    return contexto, pagina, tags, erros


def eventos(p):
    return p.evaluate("""() => (window.dataLayer || []).filter(a=>a[0]==='event')
        .map(a=>[a[1],a[2]])""")


def validar(p):
    ev = eventos(p)
    assert ev and ev[0][0] == 'page_view', p.url
    assert sum(nome == 'page_view' for nome, _ in ev) == 1
    for nome, dados in ev:
        assert set(dados) <= {'send_to','versao_site','area_site','modulo','etapa','mes_jogo','segundos_foco'}
        assert dados['versao_site'] == 'web_2_1' and dados['area_site']
        if nome == 'tempo_area':
            assert dados['segundos_foco'] > 0
        assert dados['send_to'] == TAG.split('=')[1]
    return Counter(n for n, _ in ev)


def privacidade(browser):
    c, p, tags, erros = ambiente(browser, 390)
    for pagina in ['', 'aprender/', 'calcular/', 'decida/']:
        p.goto(BASE + pagina)
        assert p.is_visible('.af-priv') and not eventos(p) and not tags
        assert 'responsável' in p.locator('.af-explicacao').inner_text()
        p.click('.af-priv summary')
        assert p.locator('.af-detalhes a').get_attribute('href') == 'https://policies.google.com/technologies/partner-sites?hl=pt-BR'
        assert not eventos(p) and not tags
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    p.click(NAO)
    p.click('#iniciar')
    assert p.get_attribute('#app','data-fase') == 'orcamento' and not eventos(p)
    p.goto(BASE + '?utm_source=sala&utm_medium=segredo&email=segredo#segredo')
    assert not p.is_visible('.af-priv') and not tags
    p.click('a.af-privacidade')
    assert 'recusadas' in p.locator('.af-priv strong').inner_text() and not tags
    p.click(SIM)
    p.wait_for_function("document.querySelector('script[src*=googletagmanager]') !== null")
    cfg = p.evaluate("window.dataLayer.find(e=>e[0]==='config')[2]")
    assert not cfg['allow_google_signals'] and not cfg['allow_ad_personalization_signals']
    assert not cfg['send_page_view'] and 'utm_source=sala' in cfg['page_location']
    assert 'segredo' not in str(cfg)
    assert len(tags) == 1 and validar(p)['area_aberta'] == 1
    p2 = c.new_page()
    p2.goto(BASE + 'calcular/index.html?utm_source=segredo')
    assert len(tags) == 2 and 'segredo' not in p2.evaluate("JSON.stringify(dataLayer)")
    p2.evaluate("document.cookie='af21_ga=exemplo; Path=/AjudaNasFinancas-Web-2.0/; Secure'; document.cookie='outro=preservar; Path=/; Secure'")
    p.click('a.af-privacidade')
    p.click(NAO)
    p2.wait_for_function("window['ga-disable-G-DCNN9HXMEW'] === true")
    assert 'af21_ga=' not in p2.evaluate('document.cookie') and 'outro=preservar' in p2.evaluate('document.cookie')
    antes = eventos(p2)
    p2.evaluate("window.dispatchEvent(new Event('blur'))")
    assert antes == eventos(p2)
    p2.reload()
    assert not eventos(p2) and len(tags) == 2
    p2.evaluate("localStorage.clear()")
    p2.reload()
    assert p2.is_visible('.af-priv')
    assert not erros, erros
    c.close()
    print('OK | permissão, recusa, privacidade na URL, revogação entre abas e cookies')


def link_privacidade(browser, largura):
    c, p, tags, erros = ambiente(browser, largura)
    p.goto(BASE)
    p.click(SIM)
    for pagina in ['', 'aprender/', 'calcular/', 'decida/']:
        p.goto(BASE + pagina)
        link = p.get_by_role('link', name='Privacidade', exact=True)
        expect(link).to_be_visible()
        assert not p.is_visible('.af-priv') and not p.is_visible('.af-rodape button')
        assert 'Ativadas' not in p.locator('body').inner_text()
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        link.focus()
        p.keyboard.press('Enter')
        expect(p.locator(NAO)).to_be_focused()
        assert 'permitidas' in p.locator('.af-priv strong').inner_text()
        assert p.is_visible(SIM) and p.url == BASE + pagina
        link.click()
        assert not p.is_visible('.af-priv')
        assert validar(p)['page_view'] == 1
    assert not erros, erros
    c.close()
    print('OK |', largura, 'px | link de privacidade nas quatro páginas e permissão preservada')


def tempo(browser):
    c, p, tags, erros = ambiente(browser)
    p.clock.install()
    p.goto(BASE + 'aprender/index.html')
    p.click(SIM)
    # Relógio controlado. Um período oculto não pode virar tempo de estudo.
    p.evaluate("""() => {
        window.dispatchEvent(new Event('blur'));
        window.simVisivel = true;
        Object.defineProperty(document,'hidden',{get:()=>!simVisivel});
        document.hasFocus=()=>simVisivel;
        window.dispatchEvent(new Event('focus'));
    }""")
    p.clock.run_for(2000)
    p.evaluate("""() => {
        window.simVisivel = false;
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('blur'));
    }""")
    p.clock.fast_forward(93000)
    p.evaluate("""() => {
        window.simVisivel = true;
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('focus'));
    }""")
    p.clock.run_for(4000)
    p.evaluate("document.querySelector('#juros-simples .modulo-acordeao-titulo').click()")
    p.clock.run_for(65000)
    p.evaluate("window.dispatchEvent(new Event('pagehide'))")
    p.clock.run_for(3000)
    p.evaluate("window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('pagehide'))")
    tempos = Counter()
    for nome, d in eventos(p):
        if nome == 'tempo_area':
            tempos[d['area_site']] += d['segundos_foco']
    assert abs(tempos['Quero Aprender']-6) < .3, tempos
    assert abs(tempos['Quero Aprender / Juros Simples']-65) < .3, tempos
    assert validar(p)['modulo_aberto'] == 1 and not erros, erros
    print('OK | 6 s na lista e 65 s no módulo, 93 s ocultos excluídos', dict(tempos))
    c.close()


def calculadora(browser, largura):
    c, p, tags, erros = ambiente(browser, largura)
    p.goto(BASE + 'calcular/index.html')
    p.click(SIM)
    p.click('#info')
    info = p.locator('#areaInformacoes')
    assert info.is_visible() and p.get_attribute('#info', 'aria-expanded') == 'true'
    assert info.locator('article').count() == 2
    assert 'Capital, Taxa e Montante' in info.inner_text()
    assert '2 meses' in info.inner_text()
    info.locator('summary').click()
    assert info.locator('details dt').count() == 5
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    p.click('#info')
    assert not info.is_visible()

    campos = ['capital', 'taxa', 'tempo', 'juros', 'montante']
    casos = [(0,1,2), (0,1,4), (0,2,4), (1,2,4), (0,1,3),
             (0,2,3), (1,2,3), (1,3,4), (2,3,4)]
    for tipo, valores in [('simples', [1000, 5, 2, 100, 1100]),
                          ('compostos', [1000, 5, 2, 102.5, 1102.5])]:
        p.check('#' + tipo)
        for conhecidos in casos:
            p.click('#limpar')
            for i in conhecidos:
                p.fill('#' + campos[i], str(valores[i]))
            antes = validar(p)['calculo_realizado']
            p.click('#calcular')
            saida = [p.input_value('#' + campo) for campo in campos]
            assert all(saida) and list(map(float, saida)) == valores, (tipo, conhecidos, saida)
            assert validar(p)['calculo_realizado'] == antes + 1

    # Ao apagar campos, os dados da conta anterior não podem reaparecer.
    p.check('#simples')
    for campo in ['tempo', 'juros', 'montante']:
        p.fill('#' + campo, '')
    p.click('#calcular')
    assert all(not p.input_value('#' + campo) for campo in ['tempo', 'juros', 'montante'])
    p.fill('#montante', '1100')
    p.click('#calcular')
    assert p.input_value('#tempo') == '2'
    assert p.input_value('#juros') == '100.00'
    p.fill('#tempo', '')
    p.fill('#juros', '')
    p.fill('#taxa', '0')
    p.fill('#montante', '1000')
    p.click('#calcular')
    assert not p.input_value('#tempo') and p.input_value('#juros') == '0.00'
    p.click('#questoes')
    assert p.locator('[data-questao="1"]').is_visible()
    assert len(tags) == 1 and not erros, erros
    print('OK | calculadora', largura, 'px | informações, 18 casos, campos apagados, taxa zero e questionário')
    c.close()


def uso(browser, largura):
    c, p, tags, erros = ambiente(browser, largura)
    p.goto(BASE)
    p.click(SIM)
    assert validar(p)['area_aberta'] == 1
    p.click('.cartao-calcular')
    p.click('#calcular')
    assert not validar(p)['calculo_realizado']
    for tipo in ['simples','compostos']:
        p.click('#limpar')
        p.check('#' + tipo)
        for el, valor in [('capital', '7493'), ('taxa', '2'), ('tempo', '6')]:
            p.fill('#' + el, valor)
        p.click('#calcular')
        assert p.input_value('#montante') and '7493' not in str(eventos(p))
    assert validar(p)['calculo_realizado'] == 2
    p.click('.voltar-inicio')
    p.click('.cartao-aprender')
    for modulo in ['porcentagem','juros-simples','juros-compostos','educacao-financeira']:
        bloco = p.locator('section#' + modulo)
        bloco.locator('.modulo-acordeao-titulo').click()
        for etapa in ['aprenda','faca','interprete','decida']:
            botao = bloco.locator('.etapa.' + etapa + ' .acordeao-titulo')
            botao.click()
            botao.click()
        bloco.locator('.modulo-acordeao-titulo').click()
    n = validar(p)
    assert n['modulo_aberto'] == 4, n
    assert all(n['etapa_'+e] == 4 for e in ['aprenda','faca','interprete','decida']), n
    assert len(tags) == 4, tags
    p.locator('#educacao-financeira .modulo-acordeao-titulo').click()
    p.locator('a.ef-bonus-botao').click()
    p.wait_for_url(BASE + 'decida/index.html', wait_until='load')
    p.wait_for_selector('#iniciar')
    assert not validar(p)['jogo_iniciado']
    p.on('dialog', lambda d: d.accept())
    p.click('#iniciar')
    decidir = ['parcelar-sem-juros','alternativas','parcelar','esperar','pagar','nao']
    for escolha in decidir:
        p.fill('#al-reserva','80')
        p.fill('#al-meta','200')
        p.click('#confirmar-orcamento')
        if p.locator('#aceitar-extra').count():
            p.click('#aceitar-extra')
        p.check('input[name=escolha][value="'+escolha+'"]')
        p.click('#escolher')
        if p.locator('#confirmar-viagem').count():
            p.click('#confirmar-viagem')
        p.click('#proximo')
    nota = p.locator('.fim-numero').inner_text().split('/')[0].strip().replace('.','')
    assert nota == '1000', nota
    nomes = validar(p)
    assert nomes['jogo_iniciado'] == nomes['jogo_concluido'] == 1, nomes
    assert [d['mes_jogo'] for n,d in eventos(p) if n == 'mes_concluido'] == ['M'+str(i) for i in range(1,7)]
    assert not nomes['jogo_reiniciado']
    p.click('#reiniciar')
    assert not validar(p)['jogo_reiniciado']
    p.click('#iniciar')
    assert validar(p)['jogo_reiniciado'] == 1 and validar(p)['jogo_iniciado'] == 2
    assert len(tags) == 5 and not erros, erros
    c.close()
    print('OK |', largura, 'px | 2 cálculos, 4 módulos, 16 etapas, 6 meses, 1000 pontos e reinício')


def previa_local(browser):
    c, p, tags, erros = ambiente(browser, 390)
    # Arquivo extraído, sem depender de conexão ou de um servidor.
    c.unroute('**/*')
    c.route('https://**/*', lambda r: (erros.append(r.request.url), r.abort()))
    p.goto((SITE / 'aprender/index.html').as_uri())
    p.click(SIM)
    p.click('#educacao-financeira .modulo-acordeao-titulo')
    p.click('#educacao-financeira .faca .acordeao-titulo')
    p.click('.af-rodape details summary')
    assert 'Etapa aberta · Quero Aprender / Educação Financeira / FAÇA' in p.locator('.af-rodape ol').text_content()
    expect(p.locator('.af-rodape dt')).to_have_count(3)
    assert p.locator('.af-rodape time').count() >= 3
    p.click('a.af-privacidade')
    p.click(NAO)
    assert not p.locator('.af-rodape li').count()
    assert not eventos(p) and not erros, erros
    c.close()
    print('OK | prévia local sem envio ao Google')


def sem_armazenamento(browser):
    c, p, tags, erros = ambiente(browser)
    p.add_init_script("""Object.defineProperty(window,'localStorage',{
        get: () => {throw new Error('armazenamento indisponível')}
    })""")
    p.goto(BASE + 'calcular/')
    p.click(SIM)
    assert validar(p)['page_view'] == 1
    p.reload()
    assert p.is_visible('.af-priv') and not eventos(p)
    p.click(NAO)
    assert len(tags) == 1 and not erros, erros
    c.close()
    print('OK | sem armazenamento, escolha limitada à página')


if __name__ == '__main__':
    with sync_playwright() as pw:
        navegador = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
        try:
            privacidade(navegador)
            link_privacidade(navegador, 390)
            link_privacidade(navegador, 1280)
            tempo(navegador)
            calculadora(navegador, 1280)
            calculadora(navegador, 360)
            uso(navegador, 1280)
            uso(navegador, 390)
            previa_local(navegador)
            sem_armazenamento(navegador)
        finally:
            navegador.close()
