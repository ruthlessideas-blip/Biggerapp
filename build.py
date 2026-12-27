import base64,json
def url(f,t):return 'data:image/'+t+';base64,'+base64.b64encode(open(f,'rb').read()).decode()
s=open('index.html').read().replace('burger.svg',url('burger.svg','svg+xml')).replace('<script src="data.js"></script>', '<script>'+open('data.js').read()+'const photos='+json.dumps({i:url(str(i)+'.jpg','jpeg') for i in [0,1,3,5,6,7,9,10,11,12,13,14,15,16]})+';</script>').replace('${r.image}.jpg','${photos[r.image]}')
s=s.replace('<script src="register.js"></script>',"").replace('<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-192.png">',"")
open('NoWait-Eats.html','w').write(s)
