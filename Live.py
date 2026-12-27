"""NoWait Eats live server. Reads restaurants' own pages. Python 3.9+, no packages.

python3 Live.py                 this computer only, http://127.0.0.1:8765/
python3 Live.py --lan           also phones on the same Wi-Fi
python3 Live.py --check         read every source once, print a report and exit
python3 Live.py --add-host ID   create a private wait-posting key for a restaurant that agreed to use it

Hosting settings (environment): PORT, NOWAIT_BIND, NOWAIT_HOSTS (comma-separated public host names), NOWAIT_STATE (folder).
"""
import collections,concurrent.futures as cf,hashlib,html,json,os,re,secrets,socket,sys,threading,time,webbrowser
from datetime import datetime
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request,urlopen
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer

root=Path(__file__).resolve().parent
state_dir=Path(os.environ.get('NOWAIT_STATE') or root/'state')
app=(root/'NoWait-Eats.html').read_bytes()
records=json.JSONDecoder().raw_decode(app.decode('utf-8').split('const data=',1)[1])[0]
EVERY=900          # seconds between reads of the restaurants' sites
AGENT='NoWaitEats/2.0 (Portland restaurant hours checker)'
now_ms=lambda:int(time.time()*1000)

# ---- Reading pages ----
Page=collections.namedtuple('Page','state text')   # state: ok, offline, limited, blocked, missing
def clean(s):
    s=re.sub(r'(?is)<(script|style|svg)\b.*?</\1>',' ',s)
    s=html.unescape(re.sub('<[^>]+>',' ',s)).replace('\u2013','-').replace('\u2014','-').replace("'",'\u2019')
    return ' '.join(s.lower().split())
def embedded(raw):
    """Some menu pages carry prices only as data for a script. Return them as plain 'dish $12' text."""
    pairs=re.findall(r'"price":"(\d+(?:\.\d+)?)","title":"([^"<>]{2,80})"',raw.replace('\\"','"'))
    return ' '.join(clean(title)+' $'+price for price,title in pairs)
LIMIT=8000000      # the largest page read, in bytes
def whole(raw,length):
    """False when a page was cut short. Half a page must never look like a changed page."""
    return len(raw)<=LIMIT and not(length and length.isdigit() and len(raw)<int(length))
def fetch_once(url):
    """Return (Page, seconds the site asked us to wait)."""
    try:
        with urlopen(Request(url,headers={'User-Agent':AGENT,'Cache-Control':'no-cache'}),timeout=12) as r:
            if not r.url.startswith('https://'):return Page('offline',''),0
            raw=r.read(LIMIT+1)
            if not whole(raw,r.headers.get('Content-Length')):return Page('offline',''),2
            raw=raw.decode('utf8','ignore');text=(clean(raw)+' '+embedded(raw)).strip()
        if len(text)<900 and re.search(r'request is being verified|just a moment|verify you are human|enable javascript and cookies',text):return Page('blocked',''),0
        return Page('ok',text),0
    except HTTPError as e:
        wait=e.headers.get('Retry-After','') if e.headers else ''
        if e.code==429:return Page('limited',''),int(wait) if wait.isdigit() else 5
        if e.code in(401,403):return Page('blocked',''),0
        if e.code in(404,410):return Page('missing',''),0
        return Page('offline',''),2
    except Exception:return Page('offline',''),2
def fetch(url):
    """One bounded retry, and never sooner than the site asks."""
    page,wait=fetch_once(url)
    if page.state in('limited','offline') and 0<wait<=20:
        time.sleep(wait);page,_=fetch_once(url)
    return page
def fetch_all(urls,get=fetch):
    """Different sites in parallel, pages from one site one at a time."""
    groups=collections.defaultdict(list)
    for u in urls:groups[urlsplit(u).hostname.replace('www.','')].append(u)
    def run(group):
        out={}
        for i,u in enumerate(group):
            if i and get is fetch:time.sleep(1.2)
            out[u]=get(u)
        return out
    with cf.ThreadPoolExecutor(8) as pool:return {k:v for part in pool.map(run,groups.values()) for k,v in part.items()}

# ---- Understanding hours. Each pattern describes a branch's regular hours block. @ is a time range.
# A changed layout or missing day label raises ValueError and is flagged. It is never guessed. ----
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
'Harlow':('winter hours: @ seven days a week','0'),
'Behind the Museum Café':('visit us hours monday: tuesday - sunday: @ @ location','1 0 1 1 1 1 1'),
'Either/Or':('open daily: @ cocktail bar & dinner : @ (thu-sat)','0 0 0 0 0,1 0,1 0,1'),
'Gravy':('hours mon - sun @','0'),
'The Stacks Coffeehouse':('hours mon-sat @ sun @','1 0 0 0 0 0 0'),
'Wild Rose Coffee':('hours monday - sunday @','0'),
'Toast':('hours: monday @ tuesday @ wednesday @ thursday @ friday @ saturday @ sunday @','6 0 1 2 3 4 5'),
'The Daily Feast':('mon, tue, wed, thur, fri @ | sun, sat @','1 0 0 0 0 0 1'),
'The Dragonfly Coffee House':('hours everyday @','0'),
'Tin Shed Garden Cafe':('hours mon @ tue @ wed @ thu @ fri @ sat @ sun @','6 0 1 2 3 4 5'),
'Sweedeedee':('open : mon-thurs @, fri-sun @','1 0 0 0 0 1 1'),
'Gabbiano’s':('5411 ne 30th ave portland, or 97211 monday - sunday @','0'),
'Mucca Osteria':('monday-friday: @ (last seating 9:30) saturday: @ (last seating 9:30) sunday: @','2 0 0 0 0 0 1'),
'Serratto':('hours sun-thu @ fri-sat @','0 0 0 0 0 1 1'),
'Noble Rot':('hours fri, sat @ tue, wed, thur @ find us','x x 1 1 1 0 0'),
'Clyde’s Prime Rib':('hours sunday @ monday @ tuesday @ wednesday @ thursday @ friday @ saturday @','0 1 2 3 4 5 6'),
'Papa Haydn':('open daily @ monday to thursday @ friday & saturday @ sundays','2 0 0 0 0 1 1'),
'Luce':('open everyday @','0'),
'Alma':('hours thursday - sunday @','0 x x x 0 0 0')}
# Some sites leave out am or pm. Each fix covers one restaurant whose meal makes the meaning plain.
rewrite={
'Kann':(r'(day )([1-9]) - (\d+:\d+ pm)',r'\1\2pm - \3'),
'Sweedeedee':(r'\b(9|10)-([1-6])\b',r'\1am-\2pm'),
'Gabbiano’s':(r'sunday (\d) to (\d+:\d+) pm',r'sunday \1pm to \2 pm'),
'Mucca Osteria':(r'day: (\d)-(\d+(?::\d+)?pm)',r'day: \1pm-\2'),
'Luce':(r'everyday (\d) - (\d+) pm',r'everyday \1pm - \2pm')}
MARKED=('Little Big Burger','Grassa','Voodoo Doughnut','Screen Door','Pine State Biscuits','Pine State Food Truck','Laughing Planet','Harlow')
class Closure(ValueError):pass
def hour(s):
    if s=='midnight':return 0
    m=re.fullmatch(r'(\d{1,2})(?::([0-5]\d))?([ap])m?',s.replace(' ',''))
    if not m or not 1<=int(m[1])<=12:raise ValueError(s)
    return int(m[1])%12+(12 if m[3]=='p' else 0)+int(m[2] or 0)/60
def schedule(r,s):
    n,a=r['name'],r['address']
    if n=='Denny’s':
        m=re.search(r'denny’s - '+a.split()[0]+r' [^\d]{1,25}(.{0,20})',s)
        if m and 'closed' in m[1]:raise Closure()
        if not m or not m[1].startswith('open 24 hours') and not re.search(r'denny’s - '+a.split()[0]+r' [^\d]{1,25}open 24 hours',s):raise ValueError('layout')
        return '0-24'
    spec,order=recipes[n]
    if a.startswith('1501 '):spec,order='mon-thurs: @ fri-sun: @','1 0 0 0 0 1 1'
    if a.startswith(('1914 ','909 ')):spec,order='sunday - monday open @ tuesday - saturday open @ open for dine-in','0 0 1 1 1 1 1'
    if n in MARKED:
        parts=s.split(' '.join(a.lower().split()[:2]),1)
        if len(parts)<2:raise ValueError('address missing')
        s=parts[1][:170]
    if re.search(r'(temporarily closed|permanently closed|closed until further notice)',s):raise Closure()
    s=re.sub(r'\b([ap])\.m\.',r'\1m',s)
    if n in rewrite:s=re.sub(*rewrite[n],s)
    if a.startswith('701 '):spec='open daily @ monday-thursday @ friday-saturday @ sundays'
    token=r'(midnight|\d{1,2}(?::\d{2})?\s*[ap]m?\b)'
    span=token+r'\s*(?:-|~|until|to)\s*'+token
    m=re.search(span.join(re.escape(x).replace(r'\ ',r'\s*').replace(';',r'\s*;') for x in spec.split('@')),s)
    if not m:raise ValueError('layout')
    v=list(map(hour,m.groups()));slots=[]
    for start,stop in zip(v[::2],v[1::2]):
        if stop<=start:stop+=24
        if not 0<stop-start<24:raise ValueError('range')
        slots.append(f'{round(start,3):g}-{round(stop,3):g}')
    return re.sub(r'\d',lambda x:slots[int(x[0])],order)
def prices(menu,s):
    """Prices found beside each dish. A dish missing from a readable page is left out.
    Fewer than half found means the page changed, so the whole read is flagged."""
    out={};amount=r'(\d{1,2}(?:\.\d{1,2})?)(?![\d,])'
    for item in menu['items']:
        label=r'(?<![\w’])'+re.escape(item['find'])
        pattern={'after':label+r'\*?(?: \([^)]{1,60}\))* \$? ?'+amount,'before':r'\$ ?'+amount+' '+re.escape(item['find'])+r'\b','far':label+r'(?!\w)[^0-9]{2,240}'+amount}[menu['style']]
        m=re.search(pattern,s)
        if m and 1<float(m[1])<100:out[item['name']]=float(m[1])
    if len(out)*2<len(menu['items']):raise ValueError('layout')
    return out
def notice(s):
    """A holiday or closure sentence from the page, shown word for word so people can judge it."""
    for m in re.finditer(r'[^.|•!?]{0,90}\b(?:christmas|new year’s|thanksgiving|holiday hours|temporarily closed|closed for)\b[^.|•!?]{0,90}',s):
        if re.search(r'\b(?:closed|hours|open|closing)\b',m[0]):return m[0].strip()[:180]
    return ''

# ---- Remembering. A failed read never erases the last good one ----
def merge(prev,state,value,now,doubt=''):
    """prev holds value, ok (last success), doubt. doubt is cleared only by a later success."""
    f=dict(prev);f.update(checked=now,state=state)
    if state=='ok':
        if f.get('value') is not None and f['value']!=value:f.update(was=f['value'],changed=now)
        f.update(value=value,ok=now,doubt='')
    elif doubt:f['doubt']=doubt
    return f
LAYOUT='The restaurant’s page changed. Confirm before you go'
CLOSED='The restaurant’s page mentions a closure. Confirm before you go'
MENU_LAYOUT='The menu page changed. Confirm prices'
def refresh(prev=None,get=fetch,now=None):
    now=now or now_ms();old=(prev or {}).get('rows',{});rows={}
    live=lambda r:[m for m in r['menus'] if m['style']]
    pages=fetch_all(sorted({r['source'] for r in records}|{m['url'] for r in records for m in live(r)}),get)
    for r in records:
        was=old.get(r['id'],{});base=int(datetime.fromisoformat(r['checked']).timestamp()*1000)
        page=pages[r['source']];state,value,doubt=page.state,None,''
        if page.state=='ok':
            try:value=schedule(r,page.text)
            except Closure:state,doubt='review',CLOSED
            except (ValueError,IndexError):state,doubt='review',LAYOUT
            if value and r['season'] and (datetime.now().month not in r['season']):state,value,doubt='review',None,'Only winter hours are published'
        row=rows[r['id']]=dict(hours=merge(was.get('hours') or dict(value=r['hours'],ok=base),state,value,now,doubt),menus={},
            notice=notice(page.text) if page.state=='ok' else was.get('notice',''))
        for m in live(r):
            page=pages[m['url']];state,value,doubt=page.state,None,''
            if page.state=='ok':
                try:value=prices(m,page.text)
                except ValueError:state,doubt='review',MENU_LAYOUT
            saved=dict(value={i['name']:i['price'] for i in m['items']},ok=base)
            row['menus'][m['url']]=merge(was.get('menus',{}).get(m['url']) or saved,state,value,now,doubt)
    return dict(time=now,rows=rows)

def read_json(path,default):
    try:return json.loads(path.read_text(encoding='utf-8'))
    except (OSError,ValueError):return default
def write_json(path,value):
    path.parent.mkdir(parents=True,exist_ok=True)
    temp=path.with_suffix('.tmp');temp.write_text(json.dumps(value,ensure_ascii=False),encoding='utf-8');os.replace(temp,path)

class Store:
    """Answers at once from memory while one background thread refreshes."""
    def __init__(self,folder=state_dir,get=fetch):
        self.folder,self.get,self.lock,self.busy,self.tried=folder,get,threading.Lock(),False,0
        self.facts=read_json(folder/'facts.json',{});self.waits=read_json(folder/'waits.json',{})
        self.posts=collections.defaultdict(collections.deque)
        known={r['id'] for r in records}
        self.facts['rows']={k:v for k,v in self.facts.get('rows',{}).items() if k in known}
    def due(self):return time.time()-max(self.facts.get('time',0)/1000,self.tried)>=EVERY
    def start(self):
        with self.lock:
            if self.busy or not self.due():return
            self.busy=True;self.tried=time.time()
        threading.Thread(target=self.run,daemon=True).start()
    def run(self):
        try:
            facts=refresh(self.facts,self.get)
            with self.lock:self.facts=facts
            write_json(self.folder/'facts.json',facts)
        except Exception as e:print('Refresh failed:',repr(e),file=sys.stderr)
        finally:self.busy=False
    def payload(self):
        now=now_ms()
        with self.lock:
            waits={k:{x:v[x] for x in('lo','hi','party','at','expires')} for k,v in self.waits.items() if v['expires']>now}
            return dict(time=self.facts.get('time',0),rows=self.facts['rows'],refreshing=self.busy,next=int((max(self.facts.get('time',0)/1000,self.tried)+EVERY)*1000),waits=waits)
    def post_wait(self,body):
        """A restaurant host's own estimate. Returns (HTTP status, message)."""
        keys=read_json(self.folder/'hosts.json',{})
        venue=keys.get(hashlib.sha256(str(body.get('key','')).encode()).hexdigest())
        if not venue:return 403,'That key isn’t recognized.'
        lo,hi,party,last=(body.get(k) for k in('lo','hi','party','minutes'))
        whole=lambda x:isinstance(x,int) and not isinstance(x,bool)
        if not all(map(whole,(lo,hi,party,last))) or not(0<=lo<=hi<=240 and 1<=party<=20 and 5<=last<=30):return 400,'Check the numbers. Estimates last 5 to 30 minutes.'
        with self.lock:
            recent=self.posts[venue];t=time.time()
            while recent and t-recent[0]>60:recent.popleft()
            if len(recent)>=10:return 429,'Too many updates. Try again in a minute.'
            recent.append(t);now=now_ms()
            self.waits[venue]=dict(lo=lo,hi=hi,party=party,at=now,expires=now+last*60000)
            write_json(self.folder/'waits.json',self.waits)
        return 200,'Posted for '+next(r['name'] for r in records if r['id']==venue)+'. It expires in '+str(last)+' minutes.'

store=None
allowed=set()
POLICY="default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
class Handler(BaseHTTPRequestHandler):
    timeout=15
    server_version='NoWaitEats';sys_version=''
    def log_message(self,*a):pass
    def reply(self,code,body,kind='application/json'):
        if not isinstance(body,bytes):body=json.dumps(body,ensure_ascii=False).encode()
        self.send_response(code)
        for k,v in {'Cache-Control':'no-store','Content-Type':kind+'; charset=utf-8','Content-Length':str(len(body)),'Content-Security-Policy':POLICY,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}.items():self.send_header(k,v)
        self.end_headers()
        if self.command!='HEAD':self.wfile.write(body)
    def known(self):
        port=self.server.server_port
        return self.headers.get('Host','').lower() in allowed|{f'127.0.0.1:{port}',f'localhost:{port}'}
    def do_GET(self):
        if not self.known():return self.reply(403,{'error':'Unknown host'})
        path=urlsplit(self.path).path
        if path=='/':return self.reply(200,app.replace(b'const liveMode=false',b'const liveMode=true',1),'text/html')
        if path=='/host':return self.reply(200,(root/'host.html').read_bytes(),'text/html')
        if path=='/healthz':return self.reply(200,{'ok':True,'lastRead':store.facts.get('time',0)})
        if path=='/api/facts' and self.headers.get('X-NoWait')=='1':
            store.start();return self.reply(200,store.payload())
        self.reply(404,{'error':'Not found'})
    do_HEAD=do_GET
    def do_POST(self):
        size=self.headers.get('Content-Length','')
        if not self.known():return self.reply(403,{'error':'Unknown host'})
        if self.path!='/api/waits' or self.headers.get('X-NoWait')!='1':return self.reply(404,{'error':'Not found'})
        if not size.isdigit() or int(size)>2000:return self.reply(413,{'error':'Too large'})
        try:body=json.loads(self.rfile.read(int(size)))
        except ValueError:body=None
        if not isinstance(body,dict):return self.reply(400,{'error':'Not readable'})
        code,message=store.post_wait(body)
        self.reply(code,{'ok' if code==200 else 'error':message})

def lan_address():
    s=socket.socket(socket.AF_INET,socket.SOCK_DGRAM)
    try:s.connect(('192.0.2.1',9));return s.getsockname()[0]   # picks the outgoing interface, sends nothing
    except OSError:return ''
    finally:s.close()
def report():
    facts=refresh();hours=collections.Counter();menus=collections.Counter()
    for r in records:
        row=facts['rows'][r['id']];h=row['hours'];hours[h['state']]+=1
        if h['state']!='ok' or 'was' in h:print(f"{r['name']}, {r['address']}: {h['state']}"+(f" changed from {h['was']} to {h['value']}" if 'was' in h else ''))
        for url,m in row['menus'].items():
            menus[m['state']]+=1
            gone=[i['name'] for x in r['menus'] if x['url']==url for i in x['items'] if i['name'] not in m['value']]
            if m['state']!='ok' or 'was' in m:print(f"  menu {url}: {m['state']}",'missing: '+', '.join(gone) if gone else '')
    print('Schedules',dict(hours),'· menus',dict(menus),'· prices',sum(len(m['value']) for x in facts['rows'].values() for m in x['menus'].values() if m['state']=='ok'))
def add_host(venue):
    if venue not in {r['id'] for r in records}:
        print('Use one of these IDs:',*sorted(r['id'] for r in records),sep='\n  ');return 1
    keys=read_json(state_dir/'hosts.json',{});key=secrets.token_urlsafe(18)
    keys[hashlib.sha256(key.encode()).hexdigest()]=venue;write_json(state_dir/'hosts.json',keys)
    print('Give this key to the restaurant. It is shown once:',key,'\nThey post waits at /host on this server.');return 0
def main(args):
    global store
    if '--check' in args:return report()
    if '--add-host' in args:return add_host((args+[''])[args.index('--add-host')+1])
    port=int(os.environ.get('PORT','8765'));lan='--lan' in args
    allowed.update(h.strip().lower() for h in os.environ.get('NOWAIT_HOSTS','').split(',') if h.strip())
    ip=lan_address() if lan else ''
    if ip:allowed.add(f'{ip}:{port}')
    store=Store()
    try:server=ThreadingHTTPServer((os.environ.get('NOWAIT_BIND') or ('0.0.0.0' if lan else '127.0.0.1'),port),Handler)
    except OSError:return print(f'Port {port} is busy. If NoWait Eats is already running, open http://127.0.0.1:{port}/')
    store.start()
    print(f'NoWait Eats is running at http://127.0.0.1:{port}/  Keep this window open. Press Ctrl+C to stop.')
    if ip:print(f'On a phone using the same Wi-Fi, open http://{ip}:{port}/  Near me needs HTTPS, so choose an area instead.')
    if not os.environ.get('PORT') and '--no-browser' not in args:webbrowser.open(f'http://127.0.0.1:{port}/')
    try:server.serve_forever()
    except KeyboardInterrupt:print('\nStopped.')
if __name__=='__main__':sys.exit(main(sys.argv[1:]))
