import os,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chrome-headless-shell-linux64/chrome-headless-shell'),args=['--no-sandbox'])
 t=b.new_page()
 t.goto('http://127.0.0.1:5175/tests/blank.html')
 for path in sys.argv[1:]:
  t.locator('input').set_input_files(os.path.abspath(path))
  print(path, t.evaluate("""async()=>{
   const {inspect,render}=await import('/media.js')
   const info=await inspect(document.querySelector('input').files[0])
   const pcm=Float32Array.from({length:Math.round(info.duration*24000)},(_,i)=>.2*Math.sin(i*2*Math.PI*330/24000))
   const result=await render(info,pcm,'Original',()=>{},new AbortController().signal)
   const size=result.blob.size
   const v=document.createElement('video')
   v.src=URL.createObjectURL(result.blob)
   await new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=no})
   v.currentTime=info.duration-.5
   await new Promise((ok,no)=>{v.onseeked=ok;v.onerror=no})
   URL.revokeObjectURL(v.src)
   await result.remove()
   return [info.file.size,size,result.duration,v.currentTime]
  }"""),flush=True)
