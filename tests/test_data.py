"""python3 tests/test_data.py   Checks the shipped data and prints how far map hours can be trusted."""
import json,re,sys,unittest
from pathlib import Path
root=Path(__file__).resolve().parents[1];sys.path[:0]=[str(root),str(root/'tools')]
import places
rows=json.loads((root/'data/restaurants.json').read_text(encoding='utf-8'));wide=json.loads((root/'data/places.json').read_text(encoding='utf-8'))
SPAN=re.compile(r'^(0-24|x|[\d.]+-[\d.]+(,[\d.]+-[\d.]+)*)$')
# OpenStreetMap hours for the same branches, read 2026-12-26 PT.
OSM={'2038 NE Alberta St':'11:00-21:00','3704 SW Bond Ave':'Mo-Su 11:00-21:00','1131 NW Couch St':'Mo-Su 09:00-14:30, We-Mo 17:00-21:00','2337 E Burnside St':'Mo-Fr 08:00-14:00,17:30-22:00; Sa 09:00-14:30,17:30-22:00; Su 09:00-14:30,17:30-21:00','1205 SW Washington St':'11:00-22:00','1375 SE Hawthorne Blvd':'11:00-22:00','22 SW 3rd Avenue':'24/7','1501 NE Davis St':'Mo-Th 06:00-23:00; Fr-Su 06:00-24:00','2039 NE Alberta St':'We-Mo 16:00-21:00','523 SE Grand Ave':'Sa-Th 07:00-22:00; Fr 07:00-21:00','425 NE Hassalo St':'00:00-01:00,06:00-24:00','11950 N Center Ave':'24/7','10428 SE Stark St':'24/7','1212 SE Hawthorne Blvd':'Su-Th 11:00-23:00; Sa-Su 11:00-24:00','2811 NE Glisan St':'Mo-Th 11:00-22:00; Fr 11:00-24:00; Sa 09:00-24:00; Su 09:00-22:00','548 SE Ash St':'Tu-Th,Su 16:00-22:00; Fr-Sa 14:00-23:00','1717 NW 23rd Ave':'Mo-Su 08:00-14:00','2204 NE Alberta St':'Mo-Su 08:00-14:00','1100 SE Division St #100':'Mo-We 07:00-15:00; Th-Su 07:00-23:00','125 NE Schuyler St':'Mo-Su 08:00-14:00','4110 SE Woodstock Blvd':'11:00-21:00','4405 SW Vermont St':'Mo-Sa 11:00-21:00; Su 11:00-20:00','1914 NE 42nd Ave':'10:30-20:00','3715 SE Division St':'09:00-20:00','505 NW 23rd Ave':'Mo-Su 09:00-20:00'}
class Data(unittest.TestCase):
    def test_records(self):
        self.assertEqual(len(rows),55);self.assertEqual(len({r['id'] for r in rows}),55)
        for r in rows:
            week=r['hours'].split();self.assertIn(len(week),(1,7));self.assertTrue(all(SPAN.match(x) for x in week),r['hours'])
            self.assertTrue(45.43<r['lat']<45.66 and -122.84<r['lon']<-122.47,r['name']);self.assertRegex(r['phone'],r'^(\d{10})?$')
            for u in (r['source'],r['reserve'],r['pickup'],*[m['url'] for m in r['menus']]):self.assertTrue(u=='' or u.startswith('https://'),u)
            for text,kind in r['vibes'].values():self.assertIn(kind,('site','read'));self.assertTrue(text)
            for m in r['menus']:self.assertEqual(len({i['name'] for i in m['items']}),len(m['items']))
    def test_baseline_schedules_kept(self):
        old=json.loads((root/'tests/fixtures/baseline-2026-12-26.json').read_text())['rows']
        now={r['address']:r['hours'] for r in rows};self.assertEqual({k:now.get(k) for k in old},{k:v['hours'] for k,v in old.items()})
    def test_directory(self):
        p=wide['places'];self.assertGreater(len(p),2000);self.assertGreater(sum('hood' in r for r in p),.95*len(p));self.assertFalse([r['name'] for r in p if r['seen']<'2023' and not(r.get('phone') or r.get('site') or r.get('hours'))])
        near={};[near.setdefault((places.norm(r['name']),r['address']),[]).append(r['id']) for r in p if r.get('address')];self.assertFalse([v for v in near.values() if len(v)>1])
        self.assertEqual(len({r['id'] for r in p}),len(p));self.assertIn('OpenStreetMap',wide['license'])
        for r in p:
            self.assertTrue(r['name']);self.assertTrue(45.42<r['lat']<45.66 and -122.84<r['lon']<-122.46,r)
            if 'hours' in r:self.assertTrue(len(r['hours'].split()) in(1,7) and all(SPAN.match(x) for x in r['hours'].split()),r)
            for k in('site','menu'):self.assertRegex(r.get(k,'https://x'),r'^https?://[^\s"<>]+$')
    def test_script_safe(self):self.assertNotIn('<',(root/'data.js').read_text(encoding='utf-8'))
    def test_hours_reader(self):
        h=places.hours
        self.assertEqual(h('24/7'),'0-24');self.assertEqual(h('Mo-Su 11:00-02:00'),'11-26')
        self.assertEqual(h('Tu-Th 16:00-20:00; Fr-Sa 11:30-21:00; Su 11:30-19:00'),'11.5-19 x 16-20 16-20 16-20 11.5-21 11.5-21')
        self.assertEqual(h('Su-Th 11:00-23:00, Fr-Sa 11:00-24:00'),'11-23 11-23 11-23 11-23 11-23 11-24 11-24')
        self.assertEqual(h('Mo-Fr 11:00-14:30,17:00-21:00'),'x '+' '.join(['11-14.5,17-21']*5)+' x')
        for bad in('Mo-Fr 11:30+','sunrise-sunset','Mo-Su 07:00-14:30; Dec 25 off','Mo 9am-5pm','off','PH off',''):self.assertEqual(h(bad),'',bad)
    def test_map_hours_are_not_reliable(self):
        ours={r['address']:r['hours'] for r in rows};full=lambda x:' '.join((x.split()*7)[:7])
        same=sum(full(places.hours(v))==full(ours[k]) for k,v in OSM.items() if places.hours(v))
        print(f'\nMap hours match the restaurant’s own site for {same} of {len(OSM)} branches we could compare.')
        self.assertLess(same/len(OSM),.8,'If this ever fails, reconsider how strongly map hours are caveated')
if __name__=='__main__':unittest.main()
