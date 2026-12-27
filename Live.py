"""NoWait Eats. Local live reader for official restaurant pages. Python 3.9+."""
import concurrent.futures as cf
import html,json,re,time,threading,webbrowser,sys
from pathlib import Path
from urllib.request import Request,urlopen
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer

root=Path(__file__).resolve().parent
app=(root/'NoWait-Eats.html').read_bytes()
records=json.JSONDecoder().raw_decode(app.decode().split('const data=',1)[1])[0]
def clean(s):
 s=re.sub(r'(?is)<(script|style|svg)\b.*?</\1>',' ',s)
 return ' '.join(html.unescape(re.sub('<[^>]+>',' ',s)).replace('–','-').replace('—','-').lower().split())

# Each pattern describes the branch's regular hours block. Never infer a new
# schedule if the day labels or expected intervals change.
recipes={
'Sizzle Pie':('234-7437 @ every day','0'),
'AFURI Izakaya':('mon-thu - @ fri - @ sat - @ sun - @ onigiri','3 0 0 0 0 1 2'),
'Little Big Burger':('daily · @ details','0'),
'Screen Door':('every day brunch: @ | dinner: @','0,1'),
'Grassa':('open daily, @','0'),
'Voodoo Doughnut':('mon-sun: @','0'),
'Bollywood Theater':('7 days a week @ order','0'),
'My Father’s Place':('hours @ everyday','0'),
'Lardo':('234-7786 everyday @','0'),
'Pambiche':('open wednesday-sunday @ closed monday & tuesday','0 x x 0 0 0 0'),
'Kann':('restaurant hours wednesday @ thursday @ friday @ saturday @ sunday @ monday closed tuesday closed','4 x x 0 1 2 3'),
'Tusk':('open for dinner sunday-thursday: @ friday and saturday: @ golden hour','0 0 0 0 0 1 1'),
'Tiny’s Coffee':('open everyday @ 1412','0'),
'Mother’s Bistro':('monday: closed tuesday: @ wednesday: @; @ thursday: @; @ friday: @; @ saturday: @; @ sunday: @','9 x 0 1,2 3,4 5,6 7,8'),
'Huber’s Cafe':('monday - thursday: @ friday - saturday: @ sunday: @ happy hour','2 0 0 0 0 1 1'),
'Pine State Biscuits':('mon-sun: @ directions','0'),
'Pine State Food Truck':('fri/sat/sun: @ directions','0 x x x x 0 0'),
'Laughing Planet':('every day open @ open for dine-in','0'),
'Harlow':('winter hours: @ seven days a week','0')}
def hour(s):
 if s=='midnight':return 0
 m=re.fullmatch(r'(\d{1,2})(?::([0-5]\d))?([ap])m?',s.replace(' ',''))
 if not m or not 1<=int(m[1])<=12:raise ValueError()
 return int(m[1])%12+(12 if m[3]=='p' else 0)+int(m[2] or 0)/60
def schedule(r,s):
 n,a=r['name'],r['address']
 if re.search(r'(temporarily closed|permanently closed|closed until further notice)',s):raise ValueError()
 if n=='Denny’s':
  if not re.search(r"denny's - "+a.split()[0]+r" [^\d]{1,25}open 24 hours",s):raise ValueError()
  return '0-24'
 spec,order=recipes[n]
 if a.startswith('1501 '):spec,order='mon-thurs: @ fri-sun: @','1 0 0 0 0 1 1'
 if a.startswith(('1914 ','909 ')):spec,order='sunday - monday open @ tuesday - saturday open @ open for dine-in','0 0 1 1 1 1 1'
 if n in ('Little Big Burger','Grassa','Voodoo Doughnut','Screen Door','Pine State Biscuits','Pine State Food Truck','Laughing Planet','Harlow'):
  marker=' '.join(a.lower().split()[:2])
  s=s.split(marker,1)[1][:170]
  if n=='Harlow' and time.gmtime().tm_mon not in [11,12,1,2,3]:raise ValueError()
 if n=='Kann':s=re.sub(r'(day )([1-9]) - (\d+:\d+ pm)',r'\1\2pm - \3',s)
 token=r'(midnight|\d{1,2}(?::\d{2})?\s*[ap]m?\b)'
 span=token+r'\s*(?:-|until)\s*'+token
 pattern=span.join(re.escape(x).replace(r'\ ',r'\s*').replace(';',r'\s*;') for x in spec.split('@'))
 m=re.search(pattern,s)
 if not m:raise ValueError()
 v=list(map(hour,m.groups()))
 slots=[]
 for start,stop in zip(v[::2],v[1::2]):
  if stop<start:stop+=24
  if not 0<stop-start<24:raise ValueError()
  slots.append(f'{start:g}-{stop:g}')
 return re.sub(r'\d',lambda x:slots[int(x[0])],order)

menus={'Huber’s Cafe':('https://www.hubers.com/menu/',['hot turkey sandwich','the club house','california club']),
'Mother’s Bistro':('https://www.mothersbistro.com/menu/lunch/',['ham & swiss panini','grilled marinated portabella','grilled chicken breast cobb salad']),
'AFURI Izakaya':('https://www.afuri.us/menu',['yuzu shio','tonkotsu shio','tantanmen']),
'Tiny’s Coffee':('https://www.tinyscoffee.com/',['vegan breakfast sandwich','lox bagel','breakfast burrito'])}
def prices(name,s):
 out=[]
 for label in menus[name][1]:
  amount=r'(\d{1,2}(?:\.\d{1,2})?)\b'
  pattern=re.escape(label)+r' \$?'+amount
  if name=='AFURI Izakaya':pattern=r'\$ '+amount+' '+re.escape(label)
  if name=='Tiny’s Coffee':pattern=re.escape(label)+r' [^0-9]{8,120}'+amount
  m=re.search(pattern,s)
  if not m or not 1<float(m[1])<100:raise ValueError()
  out.append(float(m[1]))
 return out

def fetch(url):
 try:
  req=Request(url,headers={'User-Agent':'NoWaitEats/1.0 (Portland restaurant hours checker)','Cache-Control':'no-cache'})
  with urlopen(req,timeout=10) as response:
   if not response.url.startswith('https://'):return ''
   return clean(response.read(3500000).decode('utf8','ignore'))
 except Exception:return ''
def refresh(get=fetch):
 urls=sorted({r['source'] for r in records}|{x[0] for x in menus.values()})
 with cf.ThreadPoolExecutor(8) as pool:pages=dict(zip(urls,pool.map(get,urls)))
 result={}
 for r in records:
  item=result[r['address']]={}
  s=pages[r['source']]
  try:item['hours']=schedule(r,s)
  except (ValueError,IndexError):item['issue']='review' if s else 'offline'
  if r['name'] in menus:
   try:item['prices']=prices(r['name'],pages[menus[r['name']][0]])
   except ValueError:pass
 return {'time':int(time.time()*1000),'rows':result}

lock=threading.Lock()
cache={}
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  global cache
  if self.headers.get('Host')!='127.0.0.1:'+str(self.server.server_port):return self.send_error(403)
  if self.path=='/':
   body=app.replace(b'const liveMode=false',b'const liveMode=true')
   kind='text/html'
  elif self.path=='/hours' and self.headers.get('X-NoWait')=='1':
   with lock:
    if time.time()-cache.get('time',0)/1000>=900:cache=refresh()
    body=json.dumps(cache).encode()
   kind='application/json'
  else:return self.send_error(404)
  self.send_response(200)
  self.send_header('Cache-Control','no-store')
  self.send_header('Content-Type',kind+'; charset=utf-8')
  self.send_header('Content-Length',str(len(body)))
  self.end_headers()
  self.wfile.write(body)
if __name__=='__main__':
 server=ThreadingHTTPServer(('127.0.0.1',8765),Handler)
 url='http://127.0.0.1:8765/'
 print('NoWait Eats is running at',url,'Keep this window open. Press Ctrl+C to stop.')
 webbrowser.open(url)
 server.serve_forever()
