"""Source of truth for the verified Portland restaurants. Run it to regenerate data/restaurants.json, data.js and Portland.csv.

Everything here was read from the restaurant's own website on SNAPSHOT unless a comment says otherwise.
hours   Sunday first. x is closed, commas split shifts, numbers above 24 run past midnight. One value means every day.
count   Portland-area and other branches listed on the restaurant's own site. None means many, or a franchise.
diet    v vegan options, g gluten-free options, as listed on the restaurant's menu. Not an allergy claim.
extra   more words from the restaurant's own site that a search should find. Not shown on cards.
vibes   key: (evidence, kind). kind 'site' is a phrase from the restaurant's site; 'read' is our own interpretation.
menus   (meal, from hour, to hour, url, price style, [(dish, price, text to find on the page)]). Prices are mains.
        style: after 'label $17', before '$ 18 label', far 'label ...description... 12', None not machine-read.
"""
import csv,json,re
from pathlib import Path
root=Path(__file__).resolve().parent
SNAPSHOT='2026-12-26T20:35:00-08:00'
# Street-segment positions from the US Census Geocoder (Public_AR_Current), read on SNAPSHOT.
where={
'949 SW Oak St':(45.52271,-122.68055),'923 SE 7th Ave':(45.51631,-122.65876),'2038 NE Alberta St':(45.55901,-122.64444),
'3810 SE Division St':(45.50472,-122.62402),'3704 SW Bond Ave':(45.49634,-122.67079),'1131 NW Couch St':(45.52372,-122.68249),
'2337 E Burnside St':(45.52293,-122.6421),'1205 SW Washington St':(45.52197,-122.6835),'1506 NW 23rd Ave':(45.53345,-122.69866),
'1375 SE Hawthorne Blvd':(45.51226,-122.65224),'22 SW 3rd Avenue':(45.52249,-122.67327),'1501 NE Davis St':(45.52438,-122.65092),
'2039 NE Alberta St':(45.55913,-122.64444),'523 SE Grand Ave':(45.51917,-122.66081),'425 NE Hassalo St':(45.53085,-122.66138),
'11950 N Center Ave':(45.60962,-122.68154),'10428 SE Stark St':(45.51899,-122.55702),'1212 SE Hawthorne Blvd':(45.51215,-122.65351),
'2811 NE Glisan St':(45.52652,-122.637),'548 SE Ash St':(45.52145,-122.66022),'2448 E Burnside St':(45.52281,-122.64087),
'1412 SE 12th Ave':(45.51279,-122.65359),'121 SW 3rd Ave':(45.52211,-122.67354),'411 SW 3rd Ave':(45.52016,-122.67459),
'1717 NW 23rd Ave':(45.53493,-122.69888),'2204 NE Alberta St':(45.55901,-122.64277),'1100 SE Division St #100':(45.5048,-122.65388),
'125 NE Schuyler St':(45.53585,-122.66439),'7151 NE Prescott St':(45.5555,-122.58966),'4110 SE Woodstock Blvd':(45.47913,-122.62042),
'3320 SE Belmont St':(45.5164,-122.63061),'4405 SW Vermont St':(45.47628,-122.72213),'1914 NE 42nd Ave':(45.53665,-122.61984),
'909 NW 21st Ave':(45.52926,-122.69462),'3715 SE Division St':(45.50484,-122.62536),'505 NW 23rd Ave':(45.52631,-122.69856)}

M='https://www.mothersbistro.com/menu/'
brands={
'Sizzle Pie':dict(cuisine='Pizza',image=7,source='https://www.sizzlepie.com/locations',count=1,why='Meat, vegetarian and vegan pizza, open to midnight downtown.',diet='vg',extra='vegetarian vegan gluten free crust salads knots'),
'AFURI Izakaya':dict(cuisine='Japanese',image=6,source='https://www.afuri.us/reservations',count=None,why='Citrus-bright yuzu ramen and Japanese small plates.',tip='Reservations and a waitlist run through Toast.',diet='vg',extra='noodles izakaya',
 menus=[('',0,30,'https://www.afuri.us/menu','before',[('Yuzu Shio ramen',18,'yuzu shio'),('Yuzu Shoyu ramen',18,'yuzu shoyu'),('Tonkotsu Shio ramen',19,'tonkotsu shio'),('Tantanmen',20,'tantanmen'),('Shio ramen',15,'shio ramen'),('Shoyu ramen',15,'shoyu ramen'),('Chicken katsu curry',17,'chicken katsu curry'),('Karaage don',15,'karaage don'),('Gyu-don',16,'gyu-don')])]),
# /locations/ sits behind a browser check for automated readers. The homepage publishes the same hours openly.
'Little Big Burger':dict(cuisine='Burgers',image=5,source='https://www.littlebigburger.com/',count=7,why='Small brioche burgers with truffle fries.',tip='Choose the correct branch before ordering.',diet='g',pickup='https://www.littlebigburger.com/',extra='fastfood quick service',
 menus=[('',0,30,'https://littlebigburger.com/menu/',None,[('Cheeseburger',None,''),('Chipotle chicken burger',None,''),('Beyond Burger',None,''),('Truffle fries',None,'')])]),
'Screen Door':dict(cuisine='Southern',image=15,source='https://www.screendoorrestaurant.com/',count=2,why='Southern fried chicken, with separate brunch and dinner shifts.',tip='Limited reservations and an in-person waitlist.',lighter='The restaurant suggests Tuesday to Thursday for lighter crowds.',extra='brunch breakfast dinner comfort food'),
'Grassa':dict(cuisine='Italian',image=0,source='https://www.grassapdx.com/locations',count=7,why='Handmade pasta, most plates under $20.',extra='noodles meatballs salads cocktails',
 vibes={'lively':('“stoner-rock on the turntable” and an “epic eagle motif on the wall”','site'),'casual':('“artisan comfort food slung in a no-frills fashion”','site')},pickup='https://grassa.order.online/business/grassa-137774',
 menus=[('',0,30,'https://www.grassapdx.com/menu',None,[('Spaghetti aglio olio',12,''),('Wild mushroom alfredo',18,''),('Black truffle pappardelle',14,''),('Carbonara',15,''),('Butternut squash agnolotti',17,''),('Fusilli alla vodka',16,''),('Rigatoni with pork ragu',15,''),('Pork belly mac & cheese',18,''),('Chicken parmesan',20,'')])]),
'Voodoo Doughnut':dict(cuisine='Bakery',image=14,source='https://www.voodoodoughnut.com/locations/',count=None,why='Doughnuts from early morning until late.',diet='v',extra='donut doughnuts dessert sweets',pickup='https://www.voodoodoughnut.com/locations/',
 menus=[('',0,30,'https://www.voodoodoughnut.com/menu/',None,[('Bacon maple bar',None,''),('Voodoo doll',None,''),('Portland cream',None,''),('Churro cheesecake',None,''),('Apple fritter',None,''),('Glazed old fashioned',None,'')])]),
'Bollywood Theater':dict(cuisine='Indian',image=16,source='https://www.bollywoodtheaterpdx.com/',count=1,why='Indian street food with pickup on Alberta.',pickup='https://order.toasttab.com/online/bollywood-theater-2039-ne-alberta-st'),
'My Father’s Place':dict(cuisine='Diner',image=10,source='https://www.myfathersplacepdx.com/location',count=1,why='Spacious booths and old-school diner food well past midnight.',tip='Bar and comfort food. Call for late-night kitchen hours and age restrictions. Its site says family-owned and operated.',menuURL='https://www.myfathersplacepdx.com/foodanddrink',
 extra='bar breakfast comfort food drinks cocktails',
 vibes={'cozy':('“spacious and comfortable booths”','site'),'historic':('“authentic old-school Portland comfort food and drinks since 1978”','site'),'lively':('“some of the best people-watching in Portland”','site'),'patio':('“patio dining”','site')}),
'Denny’s':dict(cuisine='Diner',image=11,source='https://locations.dennys.com/OR/PORTLAND/',count=None,why='All-day breakfast at any hour.',pickup='https://locations.dennys.com/OR/PORTLAND/'),
'Lardo':dict(cuisine='Sandwiches',image=9,source='https://www.lardosandwiches.com/locations',count=2,why='Big sandwiches on locally baked bread.',extra='deli fries burger beer cocktails brussels sprouts tomato soup',
 vibes={'casual':('“a uniquely smash-mouth deli experience” that began as a food cart','read')},pickup='https://lardo.order.online/business/lardo-136833',
 # Prices are in a PDF dated December 15, 2026, linked from the menu page.
 menus=[('',0,30,'https://www.lardosandwiches.com/menu',None,[('Pork meatball banh mi',16,''),('Korean pork shoulder',16,''),('Italian tuna melt',16,''),('Griddled mortadella',15,''),('Smokey Cubano',16,''),('Bronx Bomber',18,''),('Pho’rench dip',18,''),('Porchetta',18,''),('Nashville hot fried chicken',16,''),('Rhinestone breakfast burrito',15,'')])]),
'Pambiche':dict(cuisine='Cuban',image=1,source='https://www.pambiche.com/',count=1,why='Cuban coffee, pastries and lunch bowls with walk-in seating.',tip='No reservations: first come, first served. Lunch bowls Wednesday to Friday, 11 AM to 6 PM.',pickup='https://www.pambiche.com/',menuURL='https://www.pambiche.com/menus',extra='cubano sandwiches empanadas bakery pastry dessert cocktails coffee caribbean comfort food',
 vibes={'lively':('“feel the rumba, son and cha-cha-cha”','site'),'historic':('“a funky turn of the century Victorian landmark”','site'),'patio':('“sip on a mojito in our landmark patio”','site'),'cozy':('“Cuban comfort food straight out of abuela’s kitchen”','site')}),
'Kann':dict(cuisine='Haitian',image=13,source='https://www.kannrestaurant.com/',count=1,why='Haitian cooking with hearth dishes and plantain brioche.',tip='The phone line is for reservations.',extra='caribbean cocktails seafood steak dessert live-fire',
 vibes={'date':('A reservations-first “live-fire restaurant” from a James Beard Award-winning chef','read')},reserve='https://resy.com/cities/pdx/kann',
 menus=[('Dinner',15,30,'https://www.kannrestaurant.com/menu',None,[('Warm plantain brioche',None,''),('Griyo, twice-cooked pork',None,''),('Duck leg confit',None,''),('Black cod in coconut broth',None,''),('Cauliflower jerk',None,'')])]),
'Tusk':dict(cuisine='Mediterranean',image=3,source='https://www.tuskpdx.com/',count=1,why='Seasonal Mediterranean plates, with a golden hour Sunday to Thursday.',tip='Dine-in checks add a 20% service charge.',reserve='https://resy.com/cities/portland-or/venues/tusk',pickup='https://order.toasttab.com/online/tusk',menuURL='https://www.tuskpdx.com/menus',diet='v',extra='middle eastern hummus vegetarian cocktails happy hour',
 menus=[('Dinner',15,30,'https://www.tuskpdx.com/menus','after',[('Beef kafta',21,'beef kafta'),('Steelhead trout',29,'steelhead trout'),('Hawaij-spiced chicken thigh',23,'hawaij spiced chicken thigh'),('Kabocha squash',22,'kabocha squash')])],
 vibes={'date':('“modern elegance and warm ambiance”','site'),'lively':('“vibrant atmosphere”','site'),'patio':('“covered patio”','site')}),
'Tiny’s Coffee':dict(cuisine='Coffee',image=12,source='https://www.tinyscoffee.com/',count=1,why='Local art rotates monthly beside a community shelf of tiny objects.',diet='vg',
 vibes={'cute':('“a gallery of ‘tiny’ things built by the community” and new local art each month','site'),'cozy':('“comfy cafe” with “cozy vibes”','site'),'artsy':('“a new local artist’s work on our walls” each month','site'),'work':('“working space, outlets + wi-fi”','site'),'patio':('“outdoor patio”','site')},
 menus=[('',0,30,'https://www.tinyscoffee.com/','far',[('Vegan breakfast sandwich',12,'vegan breakfast sandwich'),('Lox bagel',12,'lox bagel'),('Breakfast burrito',12,'breakfast burrito'),('Breakfast sandwich',11,'breakfast sandwich with egg'),('Turkey club',12,'turkey club'),('Avocado toast',10,'avocado toast'),('Grilled cheese',10,'grilled cheese')])]),
'Mother’s Bistro':dict(cuisine='American',image=10,source='https://www.mothersbistro.com/',count=1,why='Scratch-made comfort food, from matzoh ball soup to pot roast.',tip='An allergen guide is on the restaurant website.',extra='brunch comfort food cocktails bar deli dessert',diet='vg',reserve='https://www.mothersbistro.com/',pickup='https://www.mothersbistro.com/',
 vibes={'cozy':('“sumptuous fabric-upholstered booths” that “make you feel warm and comfortable”','site'),'date':('“sparkling chandeliers and velvet upholstery” in the bar','read')},
 menus=[('Breakfast',7,14,M+'breakfast/','after',[('Buttermilk pancakes',14,'buttermilk pancakes'),('Greek frittata',20,'greek frittata'),('Three little pig scramble',19,'three little pig scramble'),('Migas',20,'migas'),('Tofu hash',19,'tofu hash')]),
  ('Lunch',7,14,M+'lunch/','after',[('Ham & Swiss panini',17,'ham & swiss panini'),('Grilled portabella sandwich',18,'grilled marinated portabella'),('Chicken Cobb salad',19,'grilled chicken breast cobb salad'),('Corned beef Reuben',19,'corned beef reuben'),('Mom’s meatloaf sandwich',16,'mom’s meatloaf'),('Classic mac & cheese',16,'classic macaroni & cheese')]),
  ('Dinner',14,30,M+'dinner/','after',[('Five-hour pot roast',29,'five-hour braised pot roast'),('Fried chicken',28,'chicken fried chicken'),('Meatloaf & gravy',28,'mom’s meatloaf & gravy'),('Chicken & dumplings',25,'chicken & dumplings'),('Burger',18,'grilled natural beef burger'),('Tofu or chicken stir-fry',21,'chicken or vegan tofu stir-fry'),('Classic mac & cheese',16,'classic macaroni & cheese')])]),
'Huber’s Cafe':dict(cuisine='American',image=1,source='https://www.hubers.com/',count=1,why='Portland’s oldest restaurant, built around turkey dinners and gravy.',tip='Closed Christmas, New Year’s Day, Memorial Day and Labor Day.',reserve='https://www.yelp.com/reservations/hubers-cafe-portland-4',diet='g',extra='drinks cocktails bar',closed=['christmas','newyear','memorial','labor'],
 vibes={'historic':('“established in 1879 … Portland’s oldest restaurant”','site'),'cozy':('“majestic decor that’s reminiscent of another time” with a comfort-food menu','read'),'date':('“majestic decor that’s reminiscent of another time”','site')},
 menus=[('',0,30,'https://www.hubers.com/menu/','after',[('Hot turkey sandwich',17,'hot turkey sandwich'),('The Club House',18,'the club house'),('California Club',19,'california club'),('Reuben',18,'reuben sandwich'),('Hamburger & fries',17,'hamburger'),('Roast turkey dinner',23,'roast young tom turkey'),('Turkey pot pie',21,'turkey pot pie'),('Turkey enchiladas',19,'turkey enchiladas'),('Chicken piccata',24,'chicken piccata'),('Cod fish & chips',23,'cod fish & chips')])]),
'Pine State Biscuits':dict(cuisine='Breakfast',image=10,source='https://pinestatebiscuits.com/locations/',count=6,why='Fried chicken biscuits and mushroom gravy.',extra='southern brunch comfort food',pickup='https://pinestatebiscuits.com/locations/',
 menus=[('',0,30,'https://pinestatebiscuits.com/menu/',None,[('The McIsley chicken biscuit',None,''),('Biscuit with mushroom gravy',None,''),('The Moneyball',None,''),('Bacon, egg & cheddar biscuit',None,'')])]),
'Pine State Food Truck':dict(cuisine='Breakfast',image=10,source='https://pinestatebiscuits.com/locations/',count=6,why='Biscuit sandwiches from an Airstream.',extra='southern brunch food cart',tip='Airstream food truck. Friday to Sunday only.'),
'Laughing Planet':dict(cuisine='Bowls',image=3,source='https://www.laughingplanet.com/locations/',count=10,why='Bowls and burritos with easy vegan and gluten-free choices.',pickup='https://www.laughingplanet.com/locations/',diet='vg',
 extra='vegetarian salads soups smoothies fastfood quick service',
 vibes={'cute':('“a fun, quirky ambiance”','site'),'casual':('“a relaxed and casual environment”','site'),'lively':('“a lively, friendly world”','site')},
 menus=[('',0,30,'https://www.laughingplanet.com/menu/','after',[('Comfort bowl',14.75,'comfort bowl'),('Harvest bowl',15.5,'harvest bowl'),('Thai bowl',15.5,'thai bowl'),('Korean BBQ bowl',16.5,'korean bbq bowl'),('Bubba burrito',12,'bubba burrito'),('Bean & cheese burrito',8.5,'bean & cheese'),('Zappatista salad',12,'zappatista salad')])]),
'Harlow':dict(cuisine='Bowls',image=3,source='https://www.harlowpdx.com/',count=2,why='Vegetable-forward bowls and juices, all gluten-free.',tip='Winter hours. Check again when the season changes.',season=[11,12,1,2,3],diet='vg',extra='vegetarian juice smoothies healthy salads',
 vibes={'patio':('“Outdoor seating available”','site'),'casual':('“We invite you to join us, eat, drink, hang out & revitalize”','read')}),
}
H='https://www.harlowpdx.com/'
harlow=[('Mighty bowl',11.5,'mighty bowl'),('Urban bowl',15.5,'urban bowl'),('Betty bowl',16,'betty bowl'),('Hawthorne mac',15.25,'hawthorne mac'),('Outlaw scramble',17.5,'outlaw scramble'),('Kale Caesar',15.5,'kale caesar salad')]
rows=[]
def add(name,hours,*branches,**extra):
    for address,phone,*own in branches:
        b=dict(brands[name],**extra,**(own[0] if own else {}))
        lat,lon=where[address]
        area=re.search(r' (NW|NE|SW|SE|N|E) ',address)[1].replace('E','SE') if ' E ' in address else re.search(r' (NW|NE|SW|SE|N) ',address)[1]
        key=re.sub(r'[^a-z0-9]+','-',(name.replace('’','')+' '+address).lower()).strip('-')
        rows.append(dict(id=key,name=name,address=address,area=area,lat=lat,lon=lon,phone=phone,hours=hours,checked=SNAPSHOT,
            **{k:b.get(k,d) for k,d in dict(cuisine='',image=0,why='',tip='',source='',reserve='',pickup='',menuURL='',lighter='',diet='',extra='',count=None,season=[],closed=[],vibes={}).items()},
            menus=[dict(meal=m,start=a,end=z,url=u,style=s,items=[dict(name=n,price=p,find=f) for n,p,f in items]) for m,a,z,u,s,items in b.get('menus',[])]))
T='https://order.toasttab.com/online/'
add('Sizzle Pie','11-24',('949 SW Oak St','5032347437'),pickup='https://order.sizzlepie.com/order/sizzle-pie-west-949-sw-oak-st?diningOption=takeout')
add('AFURI Izakaya','11.5-21 17-21 17-21 17-21 17-21 17-22 11.5-22',('923 SE 7th Ave','9713862945'),reserve='https://tables.toasttab.com/afuri-izakaya-portland-923-se-7th-ave/findTime')
add('Little Big Burger','11-22',('2038 NE Alberta St',''),('3810 SE Division St',''),('3704 SW Bond Ave',''))
OT='https://www.opentable.com/r/screen-door-%s-reservations-portland?restref=%s&lang=en-US'
add('Screen Door','8.5-14,16.5-21',('1131 NW Couch St','5035420882',{'reserve':OT%('pearl-district',1210135)}),('2337 E Burnside St','5035420880',{'reserve':OT%('eastside',277804)}))
add('Grassa','11-22',('1205 SW Washington St','5032411133'),('1506 NW 23rd Ave','9713862196'),('1375 SE Hawthorne Blvd','9714073090'))
add('Voodoo Doughnut','6-27',('22 SW 3rd Avenue','5032414707'),tip='Old Town serves past midnight.')
add('Voodoo Doughnut','6-24 6-23 6-23 6-23 6-23 6-24 6-24',('1501 NE Davis St','5032352666'))
add('Bollywood Theater','11-21',('2039 NE Alberta St','9712004711'))
add('My Father’s Place','7-26.5',('523 SE Grand Ave','5032355494'))
add('Denny’s','0-24',('425 NE Hassalo St','5032363727'),('11950 N Center Ave','5032850735'),('10428 SE Stark St','5032548460'))
add('Lardo','11-22',('1212 SE Hawthorne Blvd','5032347786'))
add('Pambiche','11-22 x x 11-22 11-22 11-22 11-22',('2811 NE Glisan St','5032330511'))
add('Kann','16-21.5 x x 16-21.5 16-21.5 16-21.5 16-21.5',('548 SE Ash St','9714892202'))
add('Tusk','17-21 17-21 17-21 17-21 17-21 17-22 17-22',('2448 E Burnside St','5038948082'))
add('Tiny’s Coffee','7-17',('1412 SE 12th Ave','5032395859'))
add('Mother’s Bistro','9-14 x 17-21 9-14,17-21 9-14,17-21 9-14,17-22 9-14,17-22',('121 SW 3rd Ave','5034641122'))
add('Huber’s Cafe','16-22 11.5-22 11.5-22 11.5-22 11.5-22 11.5-23 11.5-23',('411 SW 3rd Ave','5032285686'))
add('Pine State Biscuits','8-14',('1717 NW 23rd Ave','9714073621'),('2204 NE Alberta St','5034776605'),('1100 SE Division St #100','5032363346'),('125 NE Schuyler St','9712549623'))
add('Pine State Food Truck','8-14 x x x x 8-14 8-14',('7151 NE Prescott St',''))
add('Laughing Planet','10.5-20',('4110 SE Woodstock Blvd','5037882921'),('3320 SE Belmont St','5032356472'),('4405 SW Vermont St','5032444254'))
add('Laughing Planet','10.5-20 10.5-20 10.5-21 10.5-21 10.5-21 10.5-21 10.5-21',('1914 NE 42nd Ave','5032812326'),('909 NW 21st Ave','5034451319'))
add('Harlow','9-19',('3715 SE Division St','9712550138',{'pickup':T+'harlow3715-se-division-st','menus':[('',0,30,H+'menu-1-1','after',[('Mighty bowl',11.75,'mighty bowl'),*harlow[1:]])]}),('505 NW 23rd Ave','5034778203',{'pickup':T+'harlow-505-nw-23rd-ave','menus':[('',0,30,H+'menu','after',harlow)]}))

def clock(t):
    h=float(t);return f'{int(h)%12 or 12}:{round(h%1*60):02d} {"AM" if h%24<12 else "PM"}'
def words(v):
    if v=='x':return 'Closed'
    if v=='0-24':return '24 hours'
    return ' / '.join(' to '.join(map(clock,p.split('-')))+(' next day' if float(p.split('-')[1])>=24 else '') for p in v.split(','))
def write():
    assert len({r['id'] for r in rows})==len(rows)
    (root/'data').mkdir(exist_ok=True)
    places=root/'data/places.json'
    # Neighborhoods come from the map file. tools/places.py works them out from each position.
    hoods=json.loads(places.read_text(encoding='utf-8')).get('ours',{}) if places.exists() else {}
    for r in rows:r['hood']=hoods.get(r['id'],'')
    (root/'data/restaurants.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1),encoding='utf-8')
    wide=places.read_text(encoding='utf-8') if places.exists() else '{"places":[]}'
    # "<" is escaped so map data can never close the script element it is embedded in.
    (root/'data.js').write_text(('const data='+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\nconst directory='+wide+';\n').replace('<','\\u003c'),encoding='utf-8')
    with open(root/'Portland.csv','w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f)
        w.writerow('ID,Name,Cuisine,Street,City,State,Latitude,Longitude,Phone,Sunday,Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Listed mains,Notes,Source,Checked,Reservation,Pickup'.split(','))
        for r in rows:
            mains='; '.join(f"{m['meal']+': ' if m['meal'] else ''}"+', '.join(i['name']+(f" ${i['price']:g}" if i['price'] else '') for i in m['items']) for m in r['menus'])
            w.writerow([r['id'],r['name'],r['cuisine'],r['address'],'Portland','OR',r['lat'],r['lon'],r['phone'],*[words(x) for x in (r['hours'].split()*7)[:7]],mains,r['tip'],r['source'],SNAPSHOT[:10],r['reserve'],r['pickup']])
    print(len(rows),'branches,',len({r['name'] for r in rows}),'restaurants,',sum(1 for r in rows for m in r['menus'] for i in m['items'] if i['price']),'priced mains')
if __name__=='__main__':write()
