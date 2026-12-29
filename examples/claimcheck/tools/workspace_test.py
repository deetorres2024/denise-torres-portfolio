"""Run against the locally served workspace. Optional --card accepts the Opus 4.8 PDF."""
from argparse import ArgumentParser
from io import BytesIO
import openpyxl
from playwright.sync_api import sync_playwright

parser = ArgumentParser(description=__doc__)
parser.add_argument('--url',default='http://127.0.0.1:8040')
parser.add_argument('--browser')
parser.add_argument('--card')
args=parser.parse_args()

def smoke(browser,width):
    p=browser.new_page(viewport={'width':width,'height':900},accept_downloads=True)
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.on('request',lambda req:errors.append('Unexpected request') if req.method!='GET' or not req.url.startswith((args.url+'/','blob:','data:')) else None)
    p.goto(args.url+'/claimcheck-tool.html#check')
    def get(key):return p.locator('#'+key)
    def fit():assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),p.url
    get('verdicts').wait_for()
    assert '7.46' in get('verdicts').inner_text()
    fit()
    get('add').click()
    get('sheet').wait_for()
    assert '5.32' in get('sheetBody').inner_text()
    fit()
    p.locator('nav a[href="#scan"]').click()
    get('scanSample').click()
    get('hits').locator('select').first.select_option(label='Check with author')
    fit()
    with p.expect_download() as d:get('excel').click()
    book=openpyxl.load_workbook(BytesIO(d.value.path().read_bytes()),data_only=True)
    assert book.sheetnames==['Reference','Notes','Mentions']
    assert round(book['Reference']['I7'].value,2)==7.46
    assert book['Mentions']['C7'].value==85
    p.locator('nav a[href="#check"]').click()
    get('paste').click()
    get('raw').fill('Name,Speed,Error\nOriginal,25.0,20\nRevised,50.0,5')
    get('column').select_option(label='Error')
    get('useTable').click()
    get('source').fill('Demonstration')
    get('target').select_option(label='Revised')
    get('summary').fill('Revised improved fourfold compared with Original. Revised improved tenfold compared with Original.')
    get('run').click()
    assert get('verdicts').locator('.badge').all_text_contents()==['Match','Discrepancy']
    get('add').click()
    get('sheet').wait_for()
    p.reload()
    get('sheetBody').locator('button[data-detail]').first.wait_for()
    assert get('sheetBody').locator('button[data-detail]').count()==3
    if args.card and width==1280:
        p.set_default_timeout(120000)
        get('another').click()
        get('tableFile').set_input_files(args.card)
        get('tablePage').fill('126')
        get('tableOcr').check()
        get('readTable').click()
        get('rawSlot').wait_for()
        get('useTable').click()
        assert get('rates').locator('.rateRow').count()==6
        get('metric').fill('Omission rate')
        get('target').select_option(label='Opus 4.8')
        get('summary').fill('Opus 4.8 showed a fivefold improvement over Mythos Preview.')
        get('run').click()
        assert '7.46' in get('verdicts').inner_text()
        get('investigate').click()
        get('samePdf').click()
        get('docName').filter(has_text='246 pages').wait_for()
        get('context').fill('Mythos Preview')
        get('search').click()
        assert get('hits').locator('strong').all_text_contents()==['Page 85','Page 125']
    assert not errors,errors
    p.close()
    print('PASS',width)

with sync_playwright() as session:
    b=session.chromium.launch(executable_path=args.browser)
    for w in [1280,820,390,320]:smoke(b,w)
    b.close()
