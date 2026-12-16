"""Run after npm run build and python tests/fixtures.py /tmp/media.
Pass CHROME and EDGE executable paths. No HTTP server or network needed."""
import os, hashlib, mimetypes, tempfile
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root = Path('dist').resolve()
def local(route):
    print(route.request.url[:75])
    target = (root / (urlsplit(route.request.url).path[1:] or 'index.html')).resolve()
    if not target.is_relative_to(root) or not target.is_file():
        return route.abort()
    return route.fulfill(path=target,content_type=mimetypes.guess_type(target)[0] or 'application/octet-stream')

def run(browser):
    t=browser.new_page(accept_downloads=True)
    t.route('**/*',local)
    t.on('pageerror',lambda e:print('PAGE ERROR',e))
    t.on('console',lambda m:print(m.text[:160]) if m.type=='error' else None)
    t.on("requestfailed",lambda r:print("FAILED",r.url[:75],r.failure))
    t.goto('https://studio.test/')
    print(browser.version,'picker',t.evaluate('typeof window.showSaveFilePicker'))
    t.get_by_label('Choose voice').set_input_files('/tmp/media/voice.wav')
    t.locator('.good').wait_for()
    t.locator('textarea').fill('Welcome to our classroom.')
    t.get_by_label('Choose video').set_input_files('/tmp/media/board.mp4')
    t.get_by_text('Fit duration',exact=True).click()
    t.get_by_text('Generate Cloned Voice',exact=True).click()
    print('starting generation')
    t.locator('.generated audio, .toast.warn').first.wait_for(state='attached',timeout=180000)
    if t.locator('.toast.warn').count(): raise RuntimeError(t.locator('.toast.warn').inner_text())
    t.get_by_text('I reviewed',exact=False).click()
    t.get_by_text('Generate Synchronized Video').click()
    t.locator('#result video, .toast.warn').first.wait_for(state='attached',timeout=60000)
    if t.locator('.toast.warn').count():raise RuntimeError(t.locator('.toast.warn').inner_text())
    t.get_by_label('Output filename').fill('Math lesson 01.mp4')
    def grab(label,name,selector):
        preview=t.locator(selector)
        original=preview.evaluate("el=>el.src")
        digest=preview.evaluate("""async el=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await (await fetch(el.src)).arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('')""")
        with t.expect_download(timeout=10000) as ev:
            t.get_by_role('button',name=label,exact=True).click()
        d=ev.value
        assert d.suggested_filename==name,d.suggested_filename
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/name
            d.save_as(path)
            data=path.read_bytes()
            assert hashlib.sha256(data).hexdigest()==digest
            assert data[4:8]==b'ftyp' if name.endswith('mp4') else data[:4]==b'RIFF'
            print('saved',name,len(data),'bytes, preview hash matched')
        assert preview.evaluate('el=>el.src')==original
        t.get_by_label('Dismiss save message').click()
    # Force the non-picker path so the test needs no OS dialog.
    t.evaluate('window.showSaveFilePicker=undefined')
    grab('Download MP4','Math lesson 01.mp4','#result video')
    grab('Download narration WAV','Math lesson 01.wav','.generated audio')
    t.evaluate("window.showSaveFilePicker=async()=>{throw new DOMException('blocked','SecurityError')};void 0")
    grab('Download WAV','Math lesson 01.wav','.generated audio')
    # Real filesystem writer with a substituted picker destination, no local dialog.
    t.evaluate("""window.showSaveFilePicker=async opts=>{
      if(!navigator.userActivation.isActive)throw Error('lost activation')
      return (await navigator.storage.getDirectory()).getFileHandle(opts.suggestedName,{create:true})
    };void 0""")
    for label,ext,sel in [('Download MP4','mp4','#result video'),('Download narration WAV','wav','.generated audio')]:
        t.get_by_role('button',name=label,exact=True).click()
        t.get_by_text('Saved Math lesson 01.'+ext,exact=True).wait_for(timeout=5000)
        assert t.locator(sel).evaluate("""async (el,ext)=>{
          const root=await navigator.storage.getDirectory(),name='Math lesson 01.'+ext
          const file=await (await root.getFileHandle(name)).getFile()
          const a=new Uint8Array(await file.arrayBuffer()),b=new Uint8Array(await (await fetch(el.src)).arrayBuffer())
          await root.removeEntry(name)
          return a.length===b.length&&a.every((v,i)=>v===b[i])
        }""",ext)
        print('verified picker writer',ext)
    t.evaluate("window.showSaveFilePicker=async()=>{throw new DOMException('cancelled','AbortError')};void 0")
    t.get_by_text('Download MP4',exact=True).click()
    t.get_by_text('Save cancelled.',exact=False).wait_for()
    grab('Use browser download','Math lesson 01.mp4','#result video')
    t.locator('#result video').evaluate('v=>v.play()')
    t.wait_for_function('document.querySelector("#result video").currentTime>0.1')
    print('preview still plays')
    t.close()

with sync_playwright() as p:
    for key in ('CHROME','EDGE'):
        if not os.getenv(key):continue
        args=['--disable-dev-shm-usage']
        if key=='EDGE' and os.getenv('OLD_HEADLESS'):args.append('--headless=old')
        b=p.chromium.launch(executable_path=os.environ[key],args=args)
        try:run(b)
        finally:b.close()
