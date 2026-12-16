import os
from playwright.sync_api import sync_playwright
import base64,subprocess,time
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chrome-headless-shell-linux64/chrome-headless-shell'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
 t=b.new_page()
 t.on('console',lambda m:print(m.text[:175],flush=True))
 t.on('pageerror',lambda m:print(m))
 t.goto('http://127.0.0.1:5174/tests/blank.html')
 for i,v in enumerate(['slt','rms']):
  raw=subprocess.check_output(['ffmpeg','-loglevel','error','-f','lavfi','-i',"flite=text='Today we shall learn about the numbers that we use every day. Let us look at this example together. What is three plus four? Seven is the answer.':voice="+v,'-ar','24000','-f','f32le','-'])
  start=time.time()
  for j,script in enumerate(['Welcome to our classroom.','Three plus four equals seven.']):
   data=t.evaluate("""async ([raw,text,init])=>{
   if(init){
   window.model?.destroy()
   window.model=new (await import('/engine/index.js')).PocketTTS({ortBaseUrl:location.origin+'/engine/',maxThreads:1})
   await model.load(p=>{if(p.loaded===p.total)console.log(JSON.stringify(p))})
   window.voice=await model.cloneVoice(new Float32Array(Uint8Array.from(atob(raw),x=>x.charCodeAt(0)).buffer))
   }
   let a=[]
   console.log(await model.generate(text,{voice,onChunk:c=>a.push(...c)}))
   return btoa(await new Blob([new Float32Array(a)]).arrayBuffer().then(b=>new Uint8Array(b).reduce((s,x)=>s+String.fromCharCode(x),'')))
   }""",[base64.b64encode(raw).decode(),script,j==0])
   open(f'/tmp/{i}{j}.pcm','wb').write(base64.b64decode(data))
   print(time.time()-start,flush=True)
