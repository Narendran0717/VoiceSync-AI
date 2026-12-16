"""Isolated browser regression for embedded downloads using synthetic fixtures."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
script=Path("downloads.js").read_text()
doc="""<!doctype html><meta charset="utf-8"><button disabled>Save</button><output></output>
<script type=module>
"""+script+"""
window.showSaveFilePicker=undefined;
const blob=await (await fetch('/board.mp4')).blob()
const alt=document.createElement("button")
alt.textContent='New tab'
alt.onclick=()=>openSaveTab(blob,'My file.mp4')
document.body.append(alt)
const b=document.querySelector('button')
b.disabled=false
b.onclick=async()=>{document.querySelector('output').textContent=(await saveMedia(blob,'My file.mp4')).message}
</script>"""
media=Path('/tmp/media/board.mp4').read_bytes()
with sync_playwright() as p:
 for key in ('CHROME','EDGE'):
  if not os.getenv(key):continue
  args=['--headless=old'] if key=='EDGE' and os.getenv('OLD_HEADLESS') else []
  b=p.chromium.launch(executable_path=os.environ[key],args=args)
  for restricted in (False,True):
   t=b.new_page(accept_downloads=True)
   policy='allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox'+('' if restricted else ' allow-downloads')
   def serve(route):
    if route.request.url.endswith('board.mp4'):return route.fulfill(body=media,content_type="video/mp4")
    route.fulfill(body=doc if route.request.url.endswith('frame') else f'<iframe sandbox="{policy}" src="/frame"></iframe>',content_type="text/html")
   t.route('**/*',serve)
   t.goto('https://studio.test/')
   f=t.frame_locator('iframe')
   if restricted:
    f.get_by_text('Save',exact=True).click()
    assert 'blocks downloads' in f.locator('output').inner_text()
   else:
    with t.expect_download(timeout=5000) as ev:f.get_by_text('Save',exact=True).click()
    assert ev.value.path().read_bytes()==media
    with t.expect_popup(timeout=5000) as pop:f.get_by_text('New tab',exact=True).click()
    popup=pop.value
    with popup.expect_download(timeout=5000) as ev:popup.locator('a').click()
    assert ev.value.path().read_bytes()==media
    assert ev.value.suggested_filename=='My file.mp4'
    popup.close()
   print(b.version,policy,f.locator('output').inner_text())
   t.close()
  b.close()
