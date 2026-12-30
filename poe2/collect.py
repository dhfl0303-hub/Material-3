import json, urllib.request as http, urllib.error, urllib.parse, datetime, time, math, pathlib, re
root=pathlib.Path(__file__).parent
out=root/'market.json'
now=datetime.datetime.now(datetime.timezone.utc)
stamp=now.isoformat()
def fetch(path,etag=None):
    headers={'User-Agent':'Material3Atlas/1.0 (+https://github.com/dhfl0303-hub/Material-3)'}
    if etag: headers['If-None-Match']=etag
    with http.urlopen(http.Request('https://poe.ninja/poe2/api/'+path,headers=headers),timeout=30) as r:
        return json.load(r),r.headers.get('ETag')
league=next(l for l in fetch('data/index-state')[0]['economyLeagues'] if l['indexed'] and not l['hardcore'] and not l['isPrivate'] and l['name'] not in ('Standard','Early Access'))
old=json.loads(out.read_bytes()) if out.exists() else {}
if old.get('league')!=league['name']:old={}
buckets=old.get('buckets',{})
errors={}
history=root/'history.json'
hist=json.loads(history.read_bytes()) if history.exists() and old else {}
hour=int(now.timestamp()/3600)
hist={k:v for k,v in hist.items() if int(k)>=hour-24}
def key(x):return str([x.get('base'),x['id'],x.get('variant'),x.get('corrupted')])
def parse(d):
    c=d['core']
    rate=1 if c['primary']=='divine' else c['rates']['divine']
    meta={i['id']:i for i in d.get('items',[])}
    rows=[]
    for x in d['lines']:
        i=meta.get(x['id'],x)
        p=(x.get('primaryValue') or 0)*rate
        if not math.isfinite(p) or p<=0:continue
        mods=[re.sub(r'\[(?:[^\]|]+\|)?([^\]]+)\]',r'\1',m['text']) for field in ('requirementModifiers','grantedSkillModifiers','implicitModifiers','explicitModifiers') for m in x.get(field,[])]
        spark=x.get('sparkline') or x.get('sparkLine') or {}
        series=spark.get('data') or []
        day=None
        if len(series)==7 and None not in series[-2:] and series[-2]>-100:
            day=round((series[-1]-series[-2])*100/(100+series[-2]),2)
        row=dict(day=day,week=spark.get('totalChange'),series=series,id=x['id'],name=i['name'],image=i.get('image') or i.get('icon'),base=x.get('baseType'),level=x.get('levelRequired'),variant=x.get('variant'),corrupted=x.get('corrupted'),listings=x.get('listingCount'),volume=x.get('volumePrimaryValue'),mods=mods,price=p,slot=x.get('category'),slug=i.get('detailsId'))
        rows.append({k:v for k,v in row.items() if v is not None and v!=[]})
    if not rows:raise ValueError('empty')
    return dict(items=rows,core=c,fetchedAt=stamp)
for cat in 'Currency Fragments Abyss UncutGems LineageSupportGems Essences SoulCores Idols Runes Ritual Expedition Delirium Breach Verisium Forgemarks UniqueWeapons UniqueArmours UniqueAccessories UniqueFlasks UniqueCharms UniqueJewels UniqueSanctumRelics UniqueTablets PrecursorTablets'.split():
    path='stash/current/item' if cat.startswith(('Unique','Precursor')) else 'exchange/current'
    time.sleep(1)
    try:
        d,tag=fetch('economy/'+path+'/overview?'+urllib.parse.urlencode(dict(league=league['name'],type=cat)),buckets.get(cat,{}).get('etag') if old.get('schema')==3 else None)
        buckets[cat]=dict(parse(d),etag=tag)
    except urllib.error.HTTPError as e:
        if e.code!=304:
            errors[cat]=e.code
            if e.code==429:raise
            continue
    except Exception as e:
        errors[cat]=str(e)
        continue
    b=buckets[cat]
    b['checkedAt']=stamp
    prev=hist.get(str(hour-24),{}).get(cat,{})
    for x in b['items']:
        x.pop('change',None)
        if key(x) in prev:x['change']=round((x['price']/prev[key(x)]-1)*100,2)
    hist.setdefault(str(hour),{})[cat]={key(x):x['price'] for x in b['items']}
    print(cat,len(b['items']),flush=True)
print(errors)
if 'Currency' in errors or len(errors)>12:raise SystemExit(1)
for f,obj in [(history,hist),(out,dict(schema=3,league=league['name'],url=league['url'],buckets=buckets,failures=errors,checkedAt=stamp))]:
    f.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')),encoding='utf8')
