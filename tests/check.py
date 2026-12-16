import hashlib,av,sys,numpy as np
def check(path):
 with av.open(path) as f:
  v=f.streams.video[0]
  h=hashlib.sha256()
  for p in f.demux(v):
   if p.size:h.update(bytes(p))
  return v.frames, float(v.duration*v.time_base),v.width,v.height,h.hexdigest()
for n in sys.argv[1:]:
 a=check('/tmp/media/'+n+'.mp4')
 b=check('/tmp/'+n+'Original.mp4')
 print(n,a,b,a==b)
 with av.open('/tmp/'+n+'Original.mp4') as f:
  assert len(f.streams.audio)==1
  audio=f.streams.audio[0]
  x=np.concatenate([x.to_ndarray()[0] for x in f.decode(audio=0) if x.time<1])
  print('frequency',np.argmax(abs(np.fft.rfft(x)))*audio.rate/len(x), 'audio duration',float(audio.duration*audio.time_base))
 assert a==b
