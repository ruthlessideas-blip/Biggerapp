"""python3 tests/test_live.py   Live reader rules with made-up pages. No internet."""
import http.client,json,sys,tempfile,threading,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import Live
from Live import Page,merge
rec=lambda name,part='':next(r for r in Live.records if r['name']==name and part in r['address'])
TINY=rec('Tiny’s Coffee');SRC=TINY['source']
FOOD=' vegan breakfast sandwich your choice of bread with vegan egg 12 lox bagel bagel with cream cheese, lox 12 breakfast burrito egg, bacon, salsa 12 turkey club sourdough with turkey 13 '
class Reader(unittest.TestCase):
    def test_hours(self):
        self.assertEqual(Live.schedule(TINY,'open everyday 7am - 8:15pm 1412'),'7-20.25')
        for bad in('open tuesday 7am - 9pm 1412','open everyday 17am - 9pm 1412','',"open everyday 1412"):
            with self.assertRaises((ValueError,IndexError)):Live.schedule(TINY,bad)
        self.assertEqual(Live.schedule(rec('Voodoo Doughnut','22 SW'),'22 sw 3rd avenue mon-sun: 6 am - 3 am'),'6-27')
        self.assertEqual(Live.schedule(rec('Sizzle Pie'),'(503) 234-7437 11am - midnight every day'),'11-24')
        with self.assertRaises(Live.Closure):Live.schedule(rec('Grassa','1205'),'1205 sw washington st. temporarily closed')
        # A closure at one branch says nothing about another.
        self.assertEqual(Live.schedule(rec('Grassa','1506'),'1205 sw washington st. temporarily closed '+'x'*200+' 1506 nw 23rd ave. open daily, 11am-10pm'),'11-22')
        self.assertEqual(Live.schedule(rec('Denny’s','425'),'denny’s - 425 ne hassalo st open 24 hours 425 ne'),'0-24')
        with self.assertRaises(ValueError):Live.schedule(rec('Denny’s','425'),'denny’s - 425 ne hassalo st 6am - 11pm')
    def test_hours_of_the_added_places(self):
        for name,text in {
            'Behind the Museum Café':'visit us hours monday: tuesday - sunday: 11 a.m. ~ 3 p.m. 11 a.m. ~ 5 p.m. location',
            'Either/Or':'open daily: 8am - 2pm cocktail bar & dinner : 4pm - 10pm (thu-sat) 4003',
            'Sweedeedee':'open : mon-thurs 10-3, fri-sun 9-3 first come','Gabbiano’s':'5411 ne 30th ave portland, or 97211 monday - sunday 4 to 9:30 pm follow',
            'Mucca Osteria':'monday-friday: 5-10pm (last seating 9:30) saturday: 4-10pm (last seating 9:30) sunday: 4-9:30pm (last',
            'Luce':'open everyday 4 - 10 pm outdoor','Alma':'hours thursday - sunday 4:30pm - 9pm contact',
            'Noble Rot':'hours fri, sat 5:00 pm - 10:00 pm tue, wed, thur 5:00 pm - 9:00 pm find us'}.items():
            r=rec(name);self.assertEqual(Live.schedule(r,text),r['hours'],name)
        with self.assertRaises(ValueError):Live.schedule(rec('Sweedeedee'),'open : mon-thurs, fri-sun first come')
        for r in Live.records:self.assertTrue(r['name'] in Live.recipes or r['name']=='Denny’s',r['name'])
    def test_prices(self):
        got=Live.prices(TINY['menus'][0],FOOD);self.assertEqual((got['Lox bagel'],got['Turkey club']),(12,13));self.assertNotIn('Avocado toast',got)
        with self.assertRaises(ValueError):Live.prices(TINY['menus'][0],'our new menu is coming soon')
    def test_cut_off_pages_are_not_read(self):
        self.assertTrue(Live.whole(b'abc',None));self.assertTrue(Live.whole(b'abc','3'));self.assertFalse(Live.whole(b'ab','3'));self.assertFalse(Live.whole(b'x'*(Live.LIMIT+1),None))
    def test_prices_stored_as_data(self):
        raw=r'x \"price\":\"21\",\"title\":\"Beef Kafta*\"} {"price":"29","title":"steelhead trout"} {"price":"23","title":"Hawaij Spiced Chicken Thigh"}'
        self.assertEqual(Live.prices(rec('Tusk')['menus'][0],Live.embedded(raw)),{'Beef kafta':21,'Steelhead trout':29,'Hawaij-spiced chicken thigh':23})
    def test_notice(self):
        self.assertIn('closed christmas day',Live.notice('Hello. closed christmas day, new year’s day. find us'));self.assertEqual(Live.notice('our holiday bonus card offer is back'),'')
    def test_change_then_timeout_then_unreadable(self):
        f=dict(value='7-17',ok=100)
        f=merge(f,'ok','7-20.25',200);self.assertEqual((f['value'],f['was'],f['ok']),('7-20.25','7-17',200))
        f=merge(f,'offline',None,300);self.assertEqual((f['value'],f['ok'],f['checked'],f['doubt']),('7-20.25',200,300,''))
        f=merge(f,'review',None,400,'changed');self.assertEqual((f['value'],f['ok'],f['doubt']),('7-20.25',200,'changed'))
        f=merge(f,'offline',None,500);self.assertEqual(f['doubt'],'changed','an outage must not clear a doubt')
        f=merge(f,'ok','8-17',600);self.assertEqual((f['doubt'],f['value']),('','8-17'))
    def test_refresh_sequence(self):
        page=lambda text:lambda u:Page('ok',text) if u==SRC else Page('offline','')
        a=Live.refresh({},page('open everyday 7am - 8:15pm 1412'+FOOD),1);b=Live.refresh(a,lambda u:Page('offline',''),2);c=Live.refresh(b,page('welcome to our new site'),3)
        h=[x['rows'][TINY['id']]['hours'] for x in(a,b,c)]
        self.assertEqual([x['value'] for x in h],['7-20.25']*3);self.assertEqual([x['state'] for x in h],['ok','offline','review']);self.assertEqual([x['ok'] for x in h],[1]*3);self.assertTrue(h[2]['doubt'])
    def test_menu_fails_while_hours_succeed(self):
        row=Live.refresh({},lambda u:Page('ok','open everyday 7am - 5pm 1412 menu coming soon') if u==SRC else Page('offline',''),5)['rows'][TINY['id']]
        self.assertEqual((row['hours']['state'],row['hours']['doubt']),('ok',''));self.assertEqual(row['menus'][SRC]['state'],'review');self.assertEqual(row['menus'][SRC]['value']['Lox bagel'],12)
    def test_pages_from_one_site_are_read_one_at_a_time(self):
        active=set();lock=threading.Lock()
        def get(u):
            host=u.split('/')[2].replace('www.','')
            with lock:self.assertNotIn(host,active);active.add(host)
            with lock:active.discard(host)
            return Page('ok','')
        self.assertEqual(len(Live.fetch_all(['https://a.com/1','https://www.a.com/2','https://b.com/'],get)),3)
    def test_state_survives_restart(self):
        with tempfile.TemporaryDirectory() as d:
            s=Live.Store(Path(d),lambda u:Page('ok','open everyday 7am - 8:15pm 1412') if u==SRC else Page('offline',''));s.run()
            again=Live.Store(Path(d));self.assertEqual(again.facts['rows'][TINY['id']]['hours']['value'],'7-20.25');self.assertFalse(again.due())
            (Path(d)/'facts.json').write_text('{broken');self.assertEqual(Live.Store(Path(d)).facts['rows'],{})
class Server(unittest.TestCase):
    def setUp(self):
        self.dir=tempfile.TemporaryDirectory();folder=Path(self.dir.name)
        Live.store=Live.Store(folder,lambda u:Page('offline',''));Live.store.tried=Live.time.time()
        Live.write_json(folder/'hosts.json',{Live.hashlib.sha256(b'secret').hexdigest():TINY['id']})
        self.http=Live.ThreadingHTTPServer(('127.0.0.1',0),Live.Handler);self.port=self.http.server_port;threading.Thread(target=self.http.serve_forever,daemon=True).start()
    def tearDown(self):self.http.shutdown();self.http.server_close();self.dir.cleanup()
    def ask(self,method,path,body=None,**headers):
        c=http.client.HTTPConnection('127.0.0.1',self.port,timeout=5);h={'X-NoWait':'1',**{k.replace('_','-'):v for k,v in headers.items()}}
        c.request(method,path,json.dumps(body) if body is not None else None,h);r=c.getresponse();return r,r.read()
    def test_page_and_headers(self):
        r,b=self.ask('GET','/');self.assertEqual(r.status,200);self.assertIn(b'const liveMode=true',b);self.assertIn("frame-ancestors 'none'",r.headers['Content-Security-Policy'])
        self.assertEqual(self.ask('GET','/',Host='evil.example')[0].status,403)
        for p in('/state/hosts.json','/Live.py','/../Live.py','/hosts.json'):self.assertEqual(self.ask('GET',p)[0].status,404)
        self.assertEqual(self.ask('GET','/api/facts',X_NoWait='')[0].status,404)
    def test_waits(self):
        good=dict(key='secret',lo=15,hi=20,party=2,minutes=20)
        self.assertEqual(self.ask('POST','/api/waits',{**good,'key':'nope'})[0].status,403)
        for bad in(dict(lo=30,hi=20),dict(hi=999),dict(minutes=600),dict(party=0),dict(lo='1'),dict(lo=True)):self.assertEqual(self.ask('POST','/api/waits',{**good,**bad})[0].status,400,bad)
        self.assertEqual(self.ask('POST','/api/waits',['x'])[0].status,400);self.assertEqual(self.ask('POST','/api/waits',{'key':'x'*3000})[0].status,413)
        self.assertEqual(self.ask('POST','/api/waits',good)[0].status,200)
        w=json.loads(self.ask('GET','/api/facts')[1])['waits'][TINY['id']];self.assertEqual((w['lo'],w['hi'],w['expires']-w['at']),(15,20,1200000))
        Live.store.waits[TINY['id']]['expires']=1;self.assertEqual(json.loads(self.ask('GET','/api/facts')[1])['waits'],{})
        self.assertEqual([self.ask('POST','/api/waits',good)[0].status for _ in range(10)][-1],429)
if __name__=='__main__':unittest.main()
