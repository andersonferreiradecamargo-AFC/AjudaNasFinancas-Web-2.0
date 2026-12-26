"""Teste de navegador para o Sobre, sem envio de dados ao Analytics.
Executar na raiz da versão: python testes/sobre.py (com Playwright e Chromium).
"""
import os
from playwright.sync_api import sync_playwright, expect
from estatisticas import ambiente, BASE, SIM, NAO, eventos

def teste(browser, largura):
    ctx, pagina, tags, erros = ambiente(browser, largura)
    try:
        pagina.goto(BASE + 'aprender/')
        pagina.click(NAO)
        menu = pagina.locator('[data-menu-sobre]')
        modulo = pagina.locator('#porcentagem > .modulo-acordeao-titulo')
        expect(menu).to_be_visible()
        expect(pagina.locator('#sobre')).to_be_hidden()
        modulo.click()
        expect(modulo).to_have_attribute('aria-expanded', 'true')
        menu.click()
        expect(pagina).to_have_url(BASE + 'aprender/#sobre')
        expect(pagina.locator('#sobre')).to_be_visible()
        expect(menu).to_have_attribute('aria-current', 'location')
        expect(pagina.locator('#porcentagem')).to_be_hidden()
        expect(pagina.locator('#ef-atividade-extra')).to_be_hidden()
        expect(pagina.locator('#progressoCompacto')).to_be_hidden()
        expect(pagina.locator('.sobre-etapa')).to_have_count(4)
        expect(pagina.locator('.sobre-referencias a')).to_have_count(3)
        expect(pagina.locator('.sobre-avatar')).to_be_visible()
        pagina.wait_for_function("document.querySelector('.sobre-avatar').naturalWidth === 512")
        assert pagina.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert pagina.evaluate("""() => {
          const artigo = document.querySelector('#sobre').getBoundingClientRect();
          return [...document.querySelectorAll('#sobre p,#sobre h2,#sobre h3,#sobre img,#sobre .sobre-autor')]
            .every(el => {
              const r = el.getBoundingClientRect();
              return r.left >= artigo.left - 1 && r.right <= artigo.right + 1;
            });
        }""")
        pagina.locator('[data-menu-modulos]').click()
        expect(pagina.locator('#sobre')).to_be_hidden()
        expect(modulo).to_be_visible()
        expect(modulo).to_have_attribute('aria-expanded', 'true')
        pagina.go_back()
        expect(pagina.locator('#sobre')).to_be_visible()
        pagina.go_forward()
        expect(pagina.locator('#sobre')).to_be_hidden()
        assert not eventos(pagina) and not tags
        pagina.goto(BASE + 'aprender/index.html#sobre')
        expect(pagina.locator('#sobre')).to_be_visible()
        pagina.locator('a.af-privacidade').click()
        pagina.click(SIM)
        pagina.wait_for_function("window.dataLayer?.some(e=>e[0]==='event' && e[2]?.area_site==='Quero Aprender / Sobre')")
        pagina.locator('[data-menu-modulos]').click()
        pagina.wait_for_function("window.dataLayer?.some(e=>e[0]==='event' && e[1]==='area_aberta' && e[2]?.area_site==='Quero Aprender')")
        expect(pagina.locator('nav a[href="../index.html"]')).to_be_visible()
        pagina.locator('nav a[href="../index.html"]').click()
        expect(pagina).to_have_url(BASE + 'index.html')
        expect(pagina.locator('a.cartao-calcular')).to_be_visible()
        expect(pagina.locator('a.cartao-aprender')).to_be_visible()
        assert not erros, erros
        print(f'OK | Sobre, menu, avatar, retorno, consentimento e largura {largura}px')
    finally:
        ctx.close()

if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
        try:
            for largura in (1440, 1024, 390, 320):
                teste(browser, largura)
        finally:
            browser.close()
