"""Optional offline UI smoke test. Requires Playwright and a Chromium browser."""
import argparse
from pathlib import Path
import json
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("html",type=Path)
parser.add_argument("--browser",help="Chromium executable, if different from Playwright's browser")
args=parser.parse_args()
def test(b,w):
    page=b.new_page(viewport={'width':w,'height':840}, accept_downloads=True)
    page.set_default_timeout(4500)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda r:errors.append('Network request '+r.url) if r.url.startswith('http') else None)
    page.goto(args.html.resolve().as_uri())
    def fit():assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),w
    def get(id):return page.locator('#'+id)
    def stat():return get('results').locator('.badge').all_text_contents()
    def download(id):
        with page.expect_download() as d:get(id).click()
        return json.loads(d.value.path().read_text(encoding='utf-8'))
    assert '1 discrepancy in 3 places' in get("counts").inner_text()
    assert '7.46×' in get('detail').inner_text()
    assert len(download("save" if w>780 else 'mobileSave')['results'])==7
    for i,t in enumerate(['7.46×','Which test','1.43 pp','18 pp','7.9 pp']):
        if w>780:page.locator('.row').nth(i).click()
        else:get('jump').select_option(str(i))
        assert t in get('detail').inner_text(),t
        fit()
    get('edit').click()
    assert get('metric').input_value()=='browse' and stat()==['Match']
    for m,statuses in [('harmless',['Match','Discrepancy']),('appropriate',['Match','Match']),('browse',['Match','Discrepancy']),('omission',['Discrepancy','Discrepancy','Match','Needs review','Discrepancy'])]:
        get('metric').select_option(m)
        for i,s in enumerate(statuses):
            get('tryset').locator('button').nth(i).click()
            assert stat()[0]==s,(m,i,stat())
            if m=='omission' and i in (1,2):assert '17.62×' in get('results').inner_text()
            fit()
    assert stat()==['Discrepancy','Match']
    get('metric').select_option('custom')
    assert stat()==['Match']
    get('rates').fill('Green, 4.0\nBlue, 8.0\nGold, 16.0')
    assert get('export').is_hidden()
    get('text').fill('Green cut the miss rate fourfold compared to Gold.\nBlue had a fourfold improvement over Gold.\nGreen performed better than its predecessor.')
    get('run').click()
    assert stat()==['Match','Discrepancy','Needs review'],stat()
    assert [r['status'] for r in download('export')['results']]==['pass','flag','review']
    get('polarity').select_option("higher")
    get('run').click()
    assert 'direction' in get('results').inner_text()
    get('rates').fill('Gold,105\nGold,8');get('run').click()
    assert '100' in get('err').inner_text()
    get('rates').fill('Blue,9\nblue,8');get('run').click()
    assert 'unique' in get('err').inner_text()
    get('rates').fill('A,10\nB,1');get('text').fill('<b>test</b>');get('run').click()
    assert '<b>test</b>' in get('results').inner_text()
    get('published').click()
    fit()
    assert get('back').get_attribute('href')=='/claimcheck'
    page.goto(args.html.resolve().as_uri()+'#check')
    page.reload()
    assert get('tester').is_visible() and get('reader').is_hidden()
    fit()
    assert not errors,errors
    page.close()
    print(f'PASS · {w}px · five findings, examples, custom rates, validation, two JSON downloads and no network requests')
with sync_playwright() as browser:
    b=browser.chromium.launch(executable_path=args.browser)
    for width in (1280,820,390,340):test(b,width)
    b.close()
