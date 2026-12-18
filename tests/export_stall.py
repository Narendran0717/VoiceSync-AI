"""Run with Vite on port 5174 and CHROME set to a Chromium executable.
Usage: python tests/export_stall.py normal|recover|cancel path/to/490-second.mp4
The fixture needs an MP4-compatible video track. All narration is synthetic.
"""
from playwright.sync_api import sync_playwright
import sys,os,tempfile
from pathlib import Path
assert sys.argv[1] in ('normal','recover','cancel')
work = tempfile.TemporaryDirectory()
output=Path(work.name)/'result.mp4'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ["CHROME"],args=['--no-sandbox','--enable-unsafe-swiftshader'])
 t=b.new_page()
 t.on('console',lambda m:print(m.text[:130],flush=True) if m.type=='log' else None)
 t.on('download',lambda d:d.save_as(output))
 t.goto('http://127.0.0.1:5174/tests/blank.html')
 t.evaluate("document.body.innerHTML='<input type=file>'")
 t.locator('input').set_input_files(sys.argv[2])
 if sys.argv[1]!='normal':
  t.evaluate("""window.AudioEncoder=class extends EventTarget{
    static async isConfigSupported(config){return {config,supported:true}}
    constructor(){super();this.encodeQueueSize=0;this.state='unconfigured'}
    configure(c){this.state='configured';this.rate=c.sampleRate}
    encode(){if(this.rate===24000) console.log('Audio queued '+(++this.encodeQueueSize))}
    async flush(){}
    close(){this.state='closed'}
  };void 0""")
 t.evaluate("""async mode=>{
  const {inspect,render}=await import('/media.js');
  const {parseSrt,mix,plan}=await import('/core.js');
  const info=await inspect(document.querySelector('input').files[0])
  if(Math.abs(info.duration-490)>.01)throw Error('Expected 490s input')
  const c=new AbortController()
  let retried=false
  const format=s=>new Date(s*1000).toISOString().slice(11,23).replace('.',',')
  const text=Array.from({length:77},(_,i)=>(i+1)+'\\n'+format(.5+i*6.35)+' --> '+format(6.45+i*6.35)+'\\na²+b²=c²').join('\\n\\n')
  const rows=parseSrt(text,'en').map(r=>({...r,language:'en',pcm:Float32Array.from({length:144000},(_,i)=>.2*Math.sin(i*2*Math.PI*330/24000))}))
  const pcm=await mix(plan(rows,490,0),490,c.signal)
  const start=performance.now()
  if(mode==='cancel')setTimeout(()=>c.abort(),1500)
  try{
   const r=await Promise.race([render(info,pcm,"Original",s=>{if(s.includes('AAC retry'))retried=true;if(!s.includes(' / ')||s.includes('0:0')||s.includes(':00 /'))console.log(s)},c.signal),new Promise((_,rej)=>setTimeout(()=>rej(Error('test timeout')),70000))])
   if(mode==='cancel'||(mode==='recover'&&!retried))throw Error('Recovery check failed')
   console.log('done '+r.duration+' in '+(performance.now()-start)/1000+'s')
   const a=document.createElement('a');a.download='result.mp4';a.href=URL.createObjectURL(r.blob);a.click()
  }catch(e){console.log('failure '+e.message);if(mode!=='cancel'||e.name!=='AbortError')throw e}
 }""",sys.argv[1])
 if sys.argv[1]!='cancel':
  t.wait_for_timeout(400)
  t.evaluate("void 0")
  assert output.stat().st_size > 0
work.cleanup()
