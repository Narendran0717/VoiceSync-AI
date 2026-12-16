from playwright.sync_api import sync_playwright
import os,sys,time
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chrome-headless-shell-linux64/chrome-headless-shell'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
 t=b.new_page()
 t.on('console',lambda m:print(m.text[:160],flush=True) if m.type!='warning' else None)
 t.on('pageerror',lambda m:print(m))
 t.on('download',lambda d:d.save_as('/tmp/'+d.suggested_filename))
 t.goto('http://127.0.0.1:5174/tests/blank.html')
 t.evaluate("document.body.innerHTML='<input type=file>'")
 for name in sys.argv[1:]:
  t.locator('input').set_input_files('/tmp/media/'+name+'.mp4')
  try:
   print(t.evaluate("""async name=>{
   const {inspect,render,analyze}=await import('/media.js')
   const info=await inspect(document.querySelector('input').files[0])
   const signal=new AbortController().signal
   console.log(JSON.stringify(info.options))
   if(name=="scan"){
   let a=await analyze(info,[],name==="30",s=>{if(!s.includes('Scanning')||s.endsWith('0:00 / 10:00'))console.log(s)},signal)
   console.log(JSON.stringify(a).slice(0,450),a.note)
   }
   const pcm=Float32Array.from({length:Math.round(info.duration*24000)},(_,i)=>.2*Math.sin(i*2*Math.PI*330/24000))
   for(let q of name==="30"?Object.keys(info.options):['Original']){
    if(!info.options[q].enabled)continue
    let r=await render(info,pcm,q,s=>{if(!s.includes(' / ')||s.includes(':00 /'))console.log(s)},signal)
    console.log(name,q,r.blob.size,r.duration,r.width)
    const a=document.createElement('a');a.download=name+q+'.mp4';a.href=URL.createObjectURL(r.blob);a.click()
    window.keep=r
   }
   return info.duration
   }""",name),flush=True)
   t.wait_for_timeout(1500)
  except Exception as e:print(e,flush=True)
