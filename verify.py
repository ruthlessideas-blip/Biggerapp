from Live import *
import urllib.request
import json
payload=json.loads(Path('scratch/current.json').read_text())
assert all(payload['rows'][r['address']]['hours']==r['hours'] for r in records)
assert sum(len(v.get('prices',[])) for v in payload['rows'].values())==12
assert all('hours' not in r for r in refresh(lambda u:'')['rows'].values())
for r in records:
 if r['name']=='Tiny’s Coffee':
  assert schedule(r,'open everyday 7am - 8:15pm 1412')=='7-20.25'
  try:schedule(r,'open tuesday 7am - 9pm 1412')
  except (ValueError,IndexError):pass
  else:raise AssertionError()
print('Verified 36 schedules, 12 prices, new hours, unrecognized and offline fixtures')
