"""Build data/places.json: the wider Portland directory from OpenStreetMap.

Usage: python3 tools/places.py CITY.json METRO.json NSI.json HOODS.json
(run catalog.py before it when branches changed, and again after it)
CITY and METRO are Overpass API results (queries below). NSI is dist/json/nsi.json
from the npm package name-suggestion-index. No network access happens here.

CITY:  area["wikidata"="Q6106"]["admin_level"="8"]->.p;
       nwr(area.p)["amenity"~"^(restaurant|cafe|fast_food|ice_cream|pub|bar|food_court)$"]["name"];out center meta;
HOODS: area as in CITY;(relation(area.p)[boundary~"administrative|neighborhood|neighbourhood"][admin_level=10];
       relation(area.p)[place~"neighbourhood|suburb"];way(area.p)[place~"neighbourhood|suburb"];);out geom;
METRO: the same amenities in the box 45.43,-122.84,45.66,-122.47, out center tags;

Hours in OpenStreetMap are typed in by volunteers. tests/test_data.py compares them with
restaurants' own websites. They are wrong often enough that the app never treats them as confirmed.
"""
import collections,json,math,re,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
DAYS='Su Mo Tu We Th Fr Sa'.split()
norm=lambda s:re.sub(r'[^a-z0-9]','',s.lower().replace('’','').replace("'",'').replace('&','and'))

def day_set(s):
    out=set()
    for part in s.split(','):
        m=re.fullmatch(r'(Su|Mo|Tu|We|Th|Fr|Sa)(?:-(Su|Mo|Tu|We|Th|Fr|Sa))?',part.strip())
        if not m:raise ValueError(part)
        a=DAYS.index(m[1]);b=DAYS.index(m[2] or m[1])
        while True:
            out.add(a)
            if a==b:break
            a=(a+1)%7
    return out
def hours(raw):
    """Convert the common subset of opening_hours to the app's Sunday-first format. Anything else gives ''."""
    s=raw.strip()
    if s=='24/7':return '0-24'
    week=['x']*7
    try:
        s=re.sub(r'(?<=\d),\s+(?=(?:Su|Mo|Tu|We|Th|Fr|Sa)\b)',';',s)
        for rule in filter(None,(x.strip() for x in s.split(';'))):
            m=re.fullmatch(r'(?:((?:(?:Su|Mo|Tu|We|Th|Fr|Sa)[-,\s]*)+)\s+)?(off|closed|[\d:,\s-]+)',rule,re.I)
            if not m:return ''
            days=day_set(re.sub(r'\s','',m[1])) if m[1] else set(range(7))
            if m[2].lower() in('off','closed'):value='x'
            else:
                spans=[]
                for span in m[2].replace(' ','').split(','):
                    t=re.fullmatch(r'(\d\d?):(\d\d)-(\d\d?):(\d\d)',span)
                    if not t:return ''
                    a=int(t[1])+int(t[2])/60;b=int(t[3])+int(t[4])/60
                    if b<=a:b+=24
                    if not(0<=a<24 and 0<b-a<=24 and b<=32):return ''
                    spans.append((a,b))
                spans.sort()
                if any(x[1]>y[0] for x,y in zip(spans,spans[1:])):return ''
                value=','.join(f'{round(a,3):g}-{round(b,3):g}' for a,b in spans)
            for d in days:week[d]=value
    except ValueError:return ''
    if set(week)=={'x'}:return ''
    return week[0] if len(set(week))==1 else ' '.join(week)

CUISINE={'coffee_shop':'Coffee','coffee':'Coffee','burger':'Burgers','sandwich':'Sandwiches','deli':'Sandwiches','bagel':'Bakery','donut':'Bakery','bakery':'Bakery','pastry':'Bakery','sushi':'Japanese','ramen':'Japanese','teriyaki':'Japanese','japanese':'Japanese','tex-mex':'Mexican','tacos':'Mexican','barbecue':'Barbecue','ice_cream':'Dessert','frozen_yogurt':'Dessert','dessert':'Dessert','breakfast':'Breakfast','brunch':'Breakfast','pancake':'Breakfast','diner':'Diner','pasta':'Italian','bubble_tea':'Tea','tea':'Tea','greek':'Mediterranean','lebanese':'Mediterranean','middle_eastern':'Mediterranean','kebab':'Mediterranean','southern':'Southern','cajun':'Southern','fish_and_chips':'Seafood','poke':'Hawaiian','steak_house':'Steakhouse','juice':'Juice','smoothie':'Juice'}
def pretty(c):
    c=c.strip().lower()
    return CUISINE.get(c,c.replace('_',' ').title())
def phone(s):
    d=re.sub(r'\D','',s.split(';')[0])
    return d[-10:] if len(d)==10 or len(d)==11 and d[0]=='1' else ''
def site(s):
    s=s.split(';')[0].strip()
    if re.match(r'^[\w.-]+\.[a-z]{2,}(/|$)',s):s='https://'+s
    return s if re.fullmatch(r'https?://[^\s"<>]+',s) else ''

def outlines(file):
    """Neighborhood name and boundary segments, smallest area first."""
    out=[]
    for e in json.load(open(file))['elements']:
        lines=[e['geometry']] if e.get('geometry') else [m['geometry'] for m in e.get('members',[]) if m.get('geometry')]
        segs=[((a['lat'],a['lon']),(b['lat'],b['lon'])) for l in lines for a,b in zip(l,l[1:])]
        if segs and e['tags'].get('name'):
            la=[p[0] for s in segs for p in s];lo=[p[1] for s in segs for p in s]
            out.append((e['tags']['name'],segs,(min(la),max(la),min(lo),max(lo))))
    return sorted(out,key=lambda x:(x[2][1]-x[2][0])*(x[2][3]-x[2][2]))
def hood(at,shapes):
    y,x=at
    for name,segs,(a,b,c,d) in shapes:
        if a<=y<=b and c<=x<=d and sum((p[0]>y)!=(q[0]>y) and x<(q[1]-p[1])*(y-p[0])/(q[0]-p[0])+p[1] for p,q in segs)%2:return name
    return ''
def tidy(rows):
    """Merge double entries, and drop entries nobody could check: old, with no phone, website or hours."""
    kept=[];dropped=merged=0
    for r in sorted(rows,key=lambda r:(-len([k for k in('phone','site','hours','address') if r[k]]),-int(r['seen'].replace('-','')),r['id'])):
        if r['seen']<'2023' and not(r['phone'] or r['site'] or r['hours']):dropped+=1;continue
        twin=next((k for k in kept if norm(k['name'])==norm(r['name']) and (r['address'] and r['address']==k['address'] or math.hypot((k['lat']-r['lat'])*69,(k['lon']-r['lon'])*48.4)<.03)),None)
        if twin:
            merged+=1
            for k in('phone','site','menu','hours','address'):twin[k]=twin[k] or r[k]
        else:kept.append(r)
    return kept,merged,dropped
def main(city_file,metro_file,nsi_file,hood_file):
    shapes=outlines(hood_file)
    city=json.load(open(city_file));metro=json.load(open(metro_file))['elements'];nsi=json.load(open(nsi_file))
    ours=json.loads((root/'data/restaurants.json').read_text(encoding='utf-8'))
    brands=set()
    for key,group in nsi['nsi'].items():
        if not re.match(r'brands/amenity/(restaurant|fast_food|cafe|ice_cream|pub|bar)$',key):continue
        for item in group['items']:
            where=item.get('locationSet',{}).get('include',[])
            if any(str(x).lower() in('001','us','021','003') or str(x).lower().startswith('us-') for x in where):brands.add(norm(item['displayName']));brands.add(norm(item['tags'].get('name','')))
    brands.discard('')
    copies=collections.Counter(norm(e['tags']['name']) for e in metro)
    xy=lambda e:(e.get('lat') or e['center']['lat'],e.get('lon') or e['center']['lon'])
    dist=lambda a,b:math.hypot((a[0]-b[0])*69,(a[1]-b[1])*48.4)
    rows=[];skipped=collections.Counter()
    for e in city['elements']:
        t=e['tags'];lat,lon=xy(e)
        if t['amenity'] in('bar','pub') and not(t.get('cuisine') or t.get('food')=='yes'):skipped['bar without food tags']+=1;continue
        if any(k in t for k in('disused','abandoned','disused:amenity')) or t.get('opening_hours','').lower() in('off','closed'):skipped['closed']+=1;continue
        if t.get('access') in('private','no'):skipped['private']+=1;continue
        n=norm(t['name']);number=t.get('addr:housenumber','')
        if any(n and norm(r['name']).startswith(n[:7]) and (number==r['address'].split()[0] or dist((lat,lon),(r['lat'],r['lon']))<.12) for r in ours):skipped['already verified']+=1;continue
        tags=[pretty(c) for c in t.get('cuisine','').split(';') if c.strip()]
        if not tags:tags=[{'cafe':'Coffee','ice_cream':'Dessert','bar':'Bar food','pub':'Pub food','food_court':'Food court'}.get(t['amenity'],'')]
        attrs=''.join(code for code,on in dict(
            o=t.get('outdoor_seating') not in(None,'no'),v=t.get('diet:vegan') in('yes','only'),
            g=t.get('diet:gluten_free') in('yes','only'),p=t.get('takeaway') in('yes','only'),
            w=t.get('wheelchair')=='yes',i=t.get('internet_access') in('wlan','yes'),
            c=t.get('street_vendor')=='yes',f=t['amenity']=='fast_food',
            e=t.get('diet:vegetarian') in('yes','only') or t.get('diet:vegan') in('yes','only'),h=t.get('diet:halal') in('yes','only'),k=t.get('diet:kosher') in('yes','only'),r=t.get('reservation') in('yes','recommended','required')).items() if on)
        chain=bool(t.get('brand:wikidata') or t.get('brand')) or n in brands or copies[n]>2
        rows.append(dict(id=e['type'][0]+str(e['id']),name=t['name'].strip(),
            cuisine=list(dict.fromkeys(filter(None,tags)))[:4],extra=t.get('cuisine','').replace(';',' ').replace('_',' '),
            address=' '.join(filter(None,[number,t.get('addr:street','')])) if t.get('addr:street') else '',
            lat=round(lat,5),lon=round(lon,5),phone=phone(t.get('phone') or t.get('contact:phone') or ''),
            site=site(t.get('website') or t.get('contact:website') or ''),menu=site(t.get('website:menu','')),
            hours=hours(t.get('opening_hours','')),attrs=attrs,chain=int(chain),
            seen=max(t.get('check_date','')[:7],t.get('check_date:opening_hours','')[:7],e['timestamp'][:7])))
    short={'Northwest':'NW','Northeast':'NE','Southwest':'SW','Southeast':'SE','North':'N','South':'SW'}
    known=[]
    for r in rows:
        m=re.search(r'\b(Northwest|Northeast|Southwest|Southeast|North|South|NW|NE|SW|SE|N|S)\b',r['address'])
        if m:
            r['area']={'S':'SW'}.get(short.get(m[1],m[1]),short.get(m[1],m[1]))
            known.append(r)
            for a,b in short.items():r['address']=re.sub(r'\b'+a+r'\b',b if a!='South' else 'S',r['address'],count=1) if re.search(r'^\S+ '+a+r'\b',r['address']) else r['address']
            for a,b in {'Street':'St','Avenue':'Ave','Boulevard':'Blvd','Road':'Rd','Drive':'Dr','Highway':'Hwy','Parkway':'Pkwy'}.items():r['address']=re.sub(r'\b'+a+'$',b,r['address'])
    for r in rows:
        if 'area' not in r:r['area']=min(known,key=lambda k:dist((k['lat'],k['lon']),(r['lat'],r['lon'])))['area']
    rows,merged,dropped=tidy(rows)
    for r in rows:r['hood']=hood((r['lat'],r['lon']),shapes)
    rows.sort(key=lambda r:(r['name'].lower(),r['id']))
    rows=[{k:v for k,v in r.items() if v not in('',[],0) or k in('name','cuisine')} for r in rows]
    out=dict(asOf=city['osm3s']['timestamp_osm_base'],license='© OpenStreetMap contributors, ODbL 1.0',chains='name-suggestion-index '+nsi['_meta']['version'],ours={r['id']:hood((r['lat'],r['lon']),shapes) for r in ours},places=rows)
    (root/'data/places.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    c=lambda k:sum(k in r for r in rows)
    print(len(rows),'places;',c('hours'),'with readable hours;',c('phone'),'phones;',c('site'),'websites;',c('chain'),'chains;',c('hood'),'with a neighborhood; merged',merged,'dropped',dropped,'skipped',dict(skipped))
if __name__=='__main__':main(*sys.argv[1:])
