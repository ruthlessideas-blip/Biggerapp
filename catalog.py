import json,csv,re,base64
urls=["https://www.pizzicato.com/locations","https://www.burgerville.com/locations/","https://www.killerburger.com/locations/","https://www.porquenotacos.com/","https://www.sizzlepie.com/locations","https://www.voodoodoughnut.com/locations/","https://www.originalhotcakehouse.com/","https://www.theoriginalpancakehouse.com/","https://www.pdxsliders.com/","https://www.lardosandwiches.com/","https://www.screendoorrestaurant.com/","https://www.mothersbistro.com/","https://www.desipdx.com/","https://www.marukinramen.com/","https://www.afuri.us/","https://www.bamboosushi.com/locations","https://www.pipsoriginal.com/","https://www.grassafed.com/","https://www.lucLackitchen.com/","https://www.pineStatebiscuits.com/","https://developers.google.com/maps/documentation/places/web-service/data-fields","https://support.google.com/business/answer/6263531?hl=en","https://developers.google.com/actions-center/verticals/reservations/waitlists/overview","https://www.besttime.app/","https://www.saltandstraw.com/pages/locations","https://www.jojopdx.com/","https://www.rosecitytaqueria.com/","https://www.muchasgraciasmexicanfood.com/locations/","https://www.sharis.com/","https://www.donutland.com/","https://pinestatebiscuits.com/locations/","https://www.lardosandwiches.com/locations","https://bamboosushi.com/location/portland-ne/details","https://bamboosushi.com/location/portland-nw/details","https://bamboosushi.com/location/portland-se/details","https://bamboosushi.com/location/portland-sw/details","https://www.grassapdx.com/locations","https://www.hottcakehouse.com/","https://www.dennys.com/locations/or/portland","https://locations.dennys.com/OR/PORTLAND/","https://www.burgerville.com/location/hawthorne/","https://www.killerburger.com/locations/oregon/","https://www.portlandcitygrill.com/","https://www.tastytacospdx.com/","https://www.pdxmonthly.com/eat-and-drink/portland-late-night-food","https://www.rigobertos.com/","https://www.myfathersplacepdx.com/","https://www.theportlandbottle.shop/","https://www.hubers.com/","https://www.pizzajerkpdx.com/","https://www.elephantsdeli.com/locations/","https://www.afuri.us/reservations","https://www.killerburger.com/locations/oregon/portland/","https://www.myfathersplacepdx.com/location","https://www.harlowpdx.com/","https://www.bollywoodtheaterpdx.com/","https://www.nongs.com/","https://khaomangai.com/pages/locations","https://www.losgorditospdx.com/","https://www.tacospdx.com/","https://www.laughingplanet.com/locations/","https://www.littlebigburger.com/locations/","https://www.eemspdx.com/","https://www.kannrestaurant.com/","https://www.luclackitchen.com/","https://www.burgerstevens.com/","https://www.tuskpdx.com/","https://www.hattoyama.com/","https://www.sizzlepie.com/locations/","https://www.mirakutei.com/","https://www.pastinipastaria.com/locations/","https://www.pambiche.com/","https://www.tinyscoffee.com/","https://www.pineandstate.com/","https://www.pizzacat.com/"]
rows=[]
def add(i,name,cuisine,img,schedule,entries,tip='',book='',order=''):
 for entry in entries.split('|'):
  addr,tel=entry.split('/')
  area=re.search(r' (NW|NE|SW|SE|N|E) ',addr)[1]
  if area=='E':area='SE'
  rows.append(dict(name=name,cuisine=cuisine,image=img,address=addr,area=area,phone=tel,hours=schedule,tip=tip,source=urls[i],reserve=book,pickup=order))
add(4,'Sizzle Pie','Pizza',7,'11-24','949 SW Oak St/5032347437','Meat, vegetarian and vegan pizza.','', 'https://order.sizzlepie.com/order/sizzle-pie-west-949-sw-oak-st?diningOption=takeout')
add(51,'AFURI Izakaya','Japanese',6,'11.5-21 17-21 17-21 17-21 17-21 17-22 11.5-22','923 SE 7th Ave/9713862945','Ramen, sushi and charcoal grilling. Check the restaurant site for waitlist options.','https://tables.toasttab.com/afuri-izakaya-portland-923-se-7th-ave/findTime')
add(61,'Little Big Burger','Burgers',5,'11-22','2038 NE Alberta St/|3810 SE Division St/|3704 SW Bond Ave/','Choose the correct branch before ordering.',order=urls[61])
add(10,'Screen Door','Southern',15,'8.5-14,16.5-21','1131 NW Couch St/5035420882|2337 E Burnside St/5035420880','The restaurant suggests Tuesday through Thursday for lighter crowds. Limited reservations and an in-person waitlist.',urls[10])
for r,branch,code in zip(rows[-2:],['pearl-district','eastside'],[1210135,277804]):r['reserve']=f'https://www.opentable.com/r/screen-door-{branch}-reservations-portland?restref={code}&lang=en-US'
add(36,'Grassa','Italian',0,'11-22','1205 SW Washington St/5032411133|1506 NW 23rd Ave/9713862196|1375 SE Hawthorne Blvd/9714073090','Handcrafted pasta.',order='https://grassa.order.online/business/grassa-137774')
add(5,'Voodoo Doughnut','Bakery',14,'6-27','22 SW 3rd Avenue/5032414707','Old Town serves past midnight.',order=urls[5])
add(5,'Voodoo Doughnut','Bakery',14,'6-24 6-23 6-23 6-23 6-23 6-24 6-24','1501 NE Davis St/5032352666',order=urls[5])
add(55,'Bollywood Theater','Indian',16,'11-21','2039 NE Alberta St/9712004711','Indian street food.',order='https://order.toasttab.com/online/bollywood-theater-2039-ne-alberta-st')
add(53,"My Father’s Place",'Diner',10,'7-26.5','523 SE Grand Ave/5032355494','Bar and comfort food. Call for late-night kitchen hours and age restrictions.')
add(39,"Denny’s",'Diner',11,'0-24','425 NE Hassalo St/5032363727|11950 N Center Ave/5032850735|10428 SE Stark St/5032548460','All-day breakfast.',order=urls[39])
add(31,'Lardo','Sandwiches',9,'11-22','1212 SE Hawthorne Blvd/5032347786',order='https://lardo.order.online/business/lardo-136833')
add(71,'Pambiche','Cuban',1,'11-22 x x 11-22 11-22 11-22 11-22','2811 NE Glisan St/5032330511','First come, first served. Cuban lunch bowls Wednesday through Friday, 11 AM to 6 PM.',order=urls[71])
add(63,'Kann','Haitian',13,'16-21.5 x x 16-21.5 16-21.5 16-21.5 16-21.5','548 SE Ash St/9714892202','Phone number is for reservations.','https://resy.com/cities/pdx/kann')
add(66,'Tusk','Mediterranean',3,'17-21 17-21 17-21 17-21 17-21 17-22 17-22','2448 E Burnside St/5038948082','The restaurant lists a 20% service charge for dine-in.','https://resy.com/cities/portland-or/venues/tusk','https://order.toasttab.com/online/tusk')
add(72,'Tiny’s Coffee','Coffee',12,'7-17','1412 SE 12th Ave/5032395859')
add(11,'Mother’s Bistro','American',10,'9-14 x 17-21 9-14,17-21 9-14,17-21 9-14,17-22 9-14,17-22','121 SW 3rd Ave/5034641122','Check the allergen guide on the restaurant website.',urls[11],urls[11])
add(48,'Huber’s Cafe','American',1,'16-22 11.5-22 11.5-22 11.5-22 11.5-22 11.5-23 11.5-23','411 SW 3rd Ave/5032285686','Closed Christmas, New Year’s Day, Memorial Day and Labor Day.','https://www.yelp.com/reservations/hubers-cafe-portland-4')
add(30,'Pine State Biscuits','Breakfast',10,'8-14','1717 NW 23rd Ave/9714073621|2204 NE Alberta St/5034776605|1100 SE Division St #100/5032363346|125 NE Schuyler St/9712549623',order=urls[30])
add(30,'Pine State Food Truck','Breakfast',10,'8-14 x x x x 8-14 8-14','7151 NE Prescott St/','Airstream food truck. Friday through Sunday only.')
add(60,'Laughing Planet','Bowls',3,'10.5-20','4110 SE Woodstock Blvd/5037882921|3320 SE Belmont St/5032356472|4405 SW Vermont St/5032444254','Bowls and burritos.',order=urls[60])
add(60,'Laughing Planet','Bowls',3,'10.5-20 10.5-20 10.5-21 10.5-21 10.5-21 10.5-21 10.5-21','1914 NE 42nd Ave/5032812326|909 NW 21st Ave/5034451319','Bowls and burritos.',order=urls[60])
for addr,slug in [('3715 SE Division St/9712550138','harlow3715-se-division-st'),('505 NW 23rd Ave/5034778203','harlow-505-nw-23rd-ave')]:
 add(54,'Harlow','Bowls',3,'9-19',addr,'Winter hours. Check seasonal changes and vegan options before visiting.',order='https://order.toasttab.com/online/'+slug)
print(len(rows),len(set(r['name'] for r in rows)))
with open('Portland.csv','w') as f:
 w=csv.DictWriter(f,fieldnames=rows[0]);w.writeheader();w.writerows(rows)
open('data.js','w').write('const data='+json.dumps(rows,ensure_ascii=False)+';')
def time(t):
 h=float(t)
 return f'{int(h)%12 or 12}:{ "30" if h%1 else "00"} {"AM" if h%24<12 else "PM"}'
def fmt(v):
 if v=='x':return 'Closed'
 if v=='0-24':return '24 hours'
 return ' / '.join(' to '.join(map(time,p.split('-')))+(' next day' if float(p.split('-')[1])>=24 else '') for p in v.split(','))
with open('Portland.csv','w',encoding='utf-8-sig') as f:
 w=csv.writer(f)
 w.writerow('Name,Cuisine,Street,City,State,Phone,Sunday,Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Notes,Source,Reservation,Pickup'.split(','))
 for r in rows:
  hours=r['hours'].split()
  w.writerow([r['name'],r['cuisine'],r['address'],'Portland','OR',r['phone'],*[fmt(x) for x in (hours*7)[:7]],r['tip'],r['source'],r['reserve'],r['pickup']])
