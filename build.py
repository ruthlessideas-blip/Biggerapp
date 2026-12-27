"""Build NoWait-Eats.html (one offline file, also served by Live.py), site/ (static files that are safe to host)
and link/index.html (the edition for a private claude.ai page, where location, sharing and live checks are unavailable)."""
import base64,hashlib,json,re,shutil
from pathlib import Path
root=Path(__file__).resolve().parent
read=lambda f:(root/f).read_text(encoding='utf-8')
uri=lambda f,kind:f'data:image/{kind};base64,'+base64.b64encode((root/f).read_bytes()).decode()
images=sorted({r['image'] for r in json.loads(read('data/restaurants.json'))})
page=read('index.html')
def swap(old,new):
    global page
    assert page.count(old)==1,old
    page=page.replace(old,new)
swap('<link rel="stylesheet" href="styles.css">','<style>'+read('styles.css').replace('burger.svg',uri('burger.svg','svg+xml'))+'</style>')
swap('<link rel="icon" href="icon-192.png"><link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-192.png">','<link rel="icon" href="'+uri('icon-192.png','png')+'">')
swap('<script src="data.js"></script>','<script>'+read('data.js')+'const photos='+json.dumps({i:uri(f'{i}.jpg','jpeg') for i in images})+'</script>')
for f in ('core.js','app.js'):
    code=read(f);assert '</script' not in code.lower()
    swap(f'<script src="{f}"></script>','<script>'+code+'</script>')
swap('<script src="register.js"></script>','')
(root/'NoWait-Eats.html').write_text(page,encoding='utf-8')
ABOUT='A Portland restaurant finder. Search by mood, food, budget and time, filter for cute, cozy or date night, and see scheduled hours, listed prices and why each place fits. Save favorites or pass the phone for a group vote. Also called NoWait Eats.'
def once(text,old,new):
    assert text.count(old)==1,old
    return text.replace(old,new)
linked=once(once(page,'const linkEdition=false','const linkEdition=true'),'</title>','</title>\n<meta name="claude:search" content="'+ABOUT+'">')
(root/'link').mkdir(exist_ok=True);(root/'link/index.html').write_text(linked,encoding='utf-8')
# The offline cache name follows the content, so every changed build replaces the old one.
assets=['index.html','styles.css','core.js','app.js','data.js','register.js','manifest.webmanifest','burger.svg','icon-192.png','icon-512.png',*[f'{i}.jpg' for i in images]]
version=hashlib.sha256(b''.join((root/f).read_bytes() for f in assets)).hexdigest()[:12]
worker=re.sub(r"(?m)^const version=.*$",f"const version='nowait-portland-{version}'",read('sw.js'))
worker=re.sub(r"(?m)^const assets=.*$",'const assets='+json.dumps(assets),worker)
(root/'sw.js').write_text(worker,encoding='utf-8')
site=root/'site'
if site.exists():shutil.rmtree(site)
site.mkdir()
for f in [*assets,'sw.js']:shutil.copy(root/f,site/f)
print('Built NoWait-Eats.html',round((root/'NoWait-Eats.html').stat().st_size/1e6,1),'MB and site/ with',len(assets)+1,'files, version',version)
