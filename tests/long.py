import os
from playwright.sync_api import sync_playwright
import base64,subprocess,time
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chrome-headless-shell-linux64/chrome-headless-shell'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
 t=b.new_page()
 t.on('console',lambda m:print(m.text[:175],flush=True))
 t.on('pageerror',lambda m:print(m))
 t.goto('http://127.0.0.1:5174/tests/blank.html')

 t.set_default_timeout(3600000)
 raw=base64.b64encode(open('/tmp/media/voice.wav','rb').read()).decode()
 print(t.evaluate("""async raw=>{
 const {decode,generate}=await import('/voice.js'),{parse}=await import('/core.js')
 const ref=await decode(new Blob([Uint8Array.from(atob(raw),x=>x.charCodeAt(0))]))
 let text=Array.from({length:110},(_,i)=>"In example "+(i+1)+", we add three and four to get seven.").join(" ")
 let rows=await generate(ref,parse(text),1,console.log,new AbortController().signal)
 return [rows.length,rows.reduce((n,r)=>n+r.pcm.length/24000,0)]
 }""",raw))
