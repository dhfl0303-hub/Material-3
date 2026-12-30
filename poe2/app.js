'use strict';
const $=id=>document.getElementById(id), C=window.POE2_CATALOG, CFG={};
const bossMap=new Map(C.bosses.map(b=>[b.id,b]));
const norm=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=s=>{try{const u=new URL(s,location.href);return u.protocol==='https:'?u.href:''}catch{return ''}};
const sourceLinks=(url,label)=>safeUrl(url)?`<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
const formatPrice=v=>v==null?'시세 미확인':(v>=100?v.toLocaleString('ko-KR',{maximumFractionDigits:1}):v>=1?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):v.toLocaleString('ko-KR',{maximumFractionDigits:5}))+' 딥';
const dateStr=s=>{if(!s)return '연동 전';const d=new Date(s);return Number.isNaN(+d)?String(s):new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(d)};
const catNames={Currency:'화폐',Fragments:'입장 재료',Abyss:'심연 재료',UncutGems:'미가공 젬',LineageSupportGems:'혈통젬',Essences:'에센스',SoulCores:'영혼 핵',Idols:'우상',Runes:'룬',Ritual:'징조',Expedition:'탐험 재료',Delirium:'환영 재료',Breach:'기폭제',Verisium:'제작재료',Forgemarks:'제작재료',UniqueWeapons:'무기',UniqueArmours:'방어구',UniqueAccessories:'장신구',UniqueFlasks:'플라스크',UniqueCharms:'호신부',UniqueJewels:'주얼',UniqueSanctumRelics:'유물',UniqueTablets:'서판',PrecursorTablets:'서판'};
const db=atlasDB.data, byName=new Map(C.items.map(x=>[norm(x.en),x]))
const fields=['query','bossFilter','kindFilter','slot','content','trade','min','max','range','sort','period']
const val=id=>$(id).value, fmt=n=>n==null?'시세 미확인':n.toLocaleString('ko-KR',{maximumSignificantDigits:5})+' div'
let market,mode='home',list=[],limit=60,cards=false,busy=false,divine='',failed=false
const code=s=>norm(s).replace(/[^a-z0-9]/g,'')
const bosses=x=>x.bosses.map(id=>bossMap.get(id)).filter(Boolean)
const title=x=>x.category==='UncutGems'&&x.en.includes('(Level ')?x.ko+' · Lv.'+x.en.split('(Level ')[1].replace(')',''):x.ko||x.en
const money=x=>x.price==null?'시세 미확인':'<img class="orb" alt="" src="'+esc(divine)+'">'+fmt(x.price)
const change=x=>x[val('period')]
function delta(x){
 const n=change(x)
 return n==null?'<small>—</small>':'<strong class="'+(n>0?'up':n<0?'down':'')+'">'+(n>0?'+':'')+n.toFixed(1)+'%</strong>'
}
function filters(id,label,values){
 const before=val(id)
 $(id).innerHTML='<option value="">'+label+'</option>'+[...new Set(values.filter(Boolean))].sort().map(v=>'<option>'+esc(v)+'</option>').join('')
 $(id).value=before
 if($(id).selectedIndex<0)$(id).selectedIndex=0
}
function combine(){
 list=[]
 const seen=new Set()
 function add(row,category,b){
  const en=row.name,k=code(en),known=byName.get(norm(en))||{},season=season10.entries[k],d=(season10.added[k]?.mods.length?season10.added[k]:db[k])||season10.added[k]||db[code(en.split(' (Level ')[0])]||{}
  seen.add(k)
  const linked=C.bosses.filter(z=>d.drop&&z.name.split(/\s+|,|\//).some(n=>n.length>=2&&!['시간의','몰락의','기원','하나인','우리','군주','선택받은','여왕','연무','속의','재의','중재자','신성의','그릇'].includes(n)&&d.drop.includes(n))).map(z=>z.id)
  const x={...known,...row,en,ko:d.ko||known.ko||en,category,season,kind:catNames[category]||known.kind||season?.kind,slot:d.slot||row.slot||'',d,
   icon:row.image,image:d.image||row.image||known.image,bosses:[...new Set([...(known.bosses||[]),...linked])],id:list.length,
   time:b?.checkedAt,old:!!market?.failures[category],thin:row.volume<10||row.listings<10}
  x.where=bosses(x).map(z=>z.where)
  x.sourceText=d.drop||bosses(x).map(z=>z.name).join(' · ')||known.condition||'획득처 미확인'
  x.search=norm([...(season?.updates||[]).flatMap(u=>[u.old,u.before,u.after]),x.ko,en,x.base,d.base,x.slot,x.kind,x.sourceText,x.summary,x.condition,...x.where,...bosses(x).flatMap(z=>[z.name,z.en]),...d.mods||[],...row.mods||[],...(row.mods||[]).map(k=>jewelEffects[k]?.name||beltEffects[k]?.name||""),...(row.mods||[]).map(translateMod),baseKo(x),...atlasDB.vaal[d.slot]?.mods||[]].join(' '))
  list.push(x)
 }
 for(const [cat,b] of Object.entries(market?.buckets||{}))for(const row of b.items)add(row,cat,b)
 for(const x of C.items)if(!seen.has(code(x.en)))add({name:x.en})
 for(const [k,d] of Object.entries(db))if(!seen.has(k)&&d.en&&['lin','db'].includes(d.f)){
  const cat=d.f==='lin'?'LineageSupportGems':d.slot==='주얼'?'UniqueJewels':/반지|목걸이|허리띠/.test(d.slot)?'UniqueAccessories':/장갑|장화|갑옷|투구|방패|버클러|타지|집중구|화살통/.test(d.slot)?'UniqueArmours':/플라스크/.test(d.slot)?'UniqueFlasks':d.slot==='호신부'?'UniqueCharms':d.slot==='유물'?'UniqueSanctumRelics':d.slot==='서판'?'UniqueTablets':'UniqueWeapons'
  add({name:d.en},cat)
 }
 for(const [k,d] of Object.entries(season10.added))if(!seen.has(k))add({name:d.en})
 indexForms()
 filters('kindFilter','모든 종류',list.map(x=>x.kind))
 filters('slot','장비 부위',list.map(x=>x.slot))
 filters('content','콘텐츠',C.bosses.map(z=>z.where))
 $('total').textContent=new Set(list.map(x=>norm(x.en))).size.toLocaleString()
 $('highCount').textContent=new Set(list.filter(x=>x.price>=5).map(x=>norm(x.en))).size
 $('bossCount').textContent=C.bosses.length
}
function eligible(x){
 switch(mode){
 case 'season':return seasonMatch(x)
 case 'boss':return x.bosses.length&&!x.quest
 case 'high':return x.price>=5
 case 'quest':return x.quest
 case 'lineage':return x.kind==='혈통젬'
 case 'jewel':return x.kind==='주얼'
 case 'gear':return x.category?.startsWith('Unique')||/^(무기|방어구|장신구|플라스크|호신부|주얼|고유 아이템)$/.test(x.kind)
 case 'currency':return /화폐|입장|유물|서판|탐험|환영/.test(x.kind)
 case 'craft':return /룬|우상|영혼 핵|제작|에센스|징조|기폭제|심연/.test(x.kind)
 case 'unknown':return x.sourceText.includes('미확인')
 default:return true
 }
}
function graph(x){
 const a=x.series
 if(!a||a.length<2||a.includes(null))return ''
 const lo=Math.min(...a),span=Math.max(...a)-lo||1
 return '<svg viewBox="0 0 82 28" width="82" height="28" aria-label="7일 추이"><polyline fill="none" stroke="'+(x.week<0?'#ed8683':'#77d5a9')+'" stroke-width="1.8" points="'+a.map((y,i)=>(2+i*78/(a.length-1))+','+(25-22*(y-lo)/span)).join(' ')+'"/></svg>'
}
function art(x){return '<span class="art">'+(x.image?'<img loading="lazy" referrerpolicy="no-referrer" src="'+esc(x.image)+'" alt="">':'—')+'</span>'}
function spec(x){return [x.base?baseKo(x):'',({Normal:'일반',Magic:'마법',Rare:'희귀'})[x.variant]||x.variant,x.corrupted?'타락':x.corrupted===false?'비타락':''].filter(Boolean).join(' · ')}
const forms=new Map()
const family=x=>JSON.stringify([x.category,x.en])
function formName(x){
 const type=({Normal:'일반',Magic:'마법',Rare:'희귀'})[x.variant]||x.variant
 const base=x.category==='UniqueJewels'?baseKo(x):x.base?.startsWith('Runemastered ')?'룬숙련':x.base?.startsWith('Runeforged ')?'룬벼림':type?'':'일반'
 return [base,type,x.corrupted?'타락':''].filter(Boolean).join(' · ')
}
function indexForms(){
 forms.clear()
 for(const x of list){
  const k=family(x)
  if(!forms.has(k))forms.set(k,[])
  forms.get(k).push(x)
 }
 const rank=x=>x.corrupted?4:x.base?.startsWith('Runemastered ')?2:x.base?.startsWith('Runeforged ')?1:0
 for(const group of forms.values())group.sort((a,b)=>rank(a)-rank(b)||desc(a,b))
}
function distinct(rows){
 const seen=new Set()
 return rows.filter(x=>{const k=family(x);if(seen.has(k))return false;seen.add(k);return true})
}
function quotePrice(x){
 const rate=market?.buckets.Currency.core.rates.exalted
 if(x.price==null||x.price>=1||!rate)return fmt(x.price)
 return '≈ '+(x.price*rate).toLocaleString('ko-KR',{maximumSignificantDigits:3})+' 엑잘'
}
function priceLines(x,compact){
 const a=forms.get(family(x))
 if(a.length===1)return '<b>'+money(x)+'</b>'+delta(x)+(x.thin?'<small class="warn">표본 주의</small>':'')
 return a.map(y=>'<span class="formLine'+(y===x?' primary':'')+'"><span>'+esc(formName(y))+(y.thin?' ⚠':'')+'</span><b>'+esc(quotePrice(y))+'</b>'+(compact&&y!==x?'':delta(y))+'</span>').join('')
}
function compareForms(x,variants){
 if(variants.length<2)return ''
 const common=new Set((variants[0].mods||[]).filter(m=>variants.every(v=>v.mods?.includes(m))))
 return '<section class="compareForms"><h3>형태별 시세와 옵션 차이</h3><small>형태를 선택하면 아래 상세 정보와 거래소 검색이 바뀝니다. 수치는 매물의 집계 범위입니다.</small><div class="formGrid">'+variants.map(y=>{
 const req=[],diff=[]
 for(const s of y.mods||[]){
  const tr=esc(translateMod(s)||s)
  if(/^(Level|Str|Int|Dex):/.test(s))req.push(tr)
  else if(!common.has(s))diff.push(tr)
 }
 return '<section><button data-i="'+y.id+'" aria-pressed="'+(x===y)+'">'+esc(formName(y))+'<b>'+esc(quotePrice(y))+'</b></button><small>'+esc(spec(y))+'</small><small>'+fmt(y.price)+(y.listings!=null?' · 매물 '+y.listings+'건':'')+(y.thin?' · 표본 주의':'')+'</small>'+(req.length?'<p>'+req.join(' · ')+'</p>':'')+(diff.length?diff.map(t=>'<div class="mod">'+t+'</div>').join(''):'<small>'+(y.mods?.length?'추가 차이 없음':'옵션 미확인')+'</small>')+'</section>'
 }).join('')+'</div></section>'
}

function row(x,compact=false){
 const label=forms.get(family(x)).length>1?(x.category==="UniqueJewels"?"":x.d.base||""):spec(x)
 return '<button class="item" data-i="'+x.id+'">'+art(x)+'<span class="item-main"><span class="item-title">'+esc(title(x))+'</span><small>'+esc(compact?[x.kind,label].filter(Boolean).join(' · '):[x.kind,x.ko!==x.en?x.en:'',label].filter(Boolean).join(' · '))+'</small>'+(compact?'':'<small>'+esc(mode==='season'&&x.sourceText==='획득처 미확인'?(x.d.mods?.at(-1)||x.sourceText).slice(0,85):x.sourceText)+'</small>')+patchHint(x)+'</span>'+(compact?'':graph(x))+'<span class="quote">'+priceLines(x,compact)+(x.old?'<small>이전 집계</small>':'')+'</span></button>'
}
const costs={divinity:['Origin Core'],bodach:['Head of the King'],ash:['Ancient Crisis Fragment','Faded Crisis Fragment','Weathered Crisis Fragment'],king:['An Audience with the King'],sim:['Simulacrum'],aberration:['The Triskelion Reforged'],kulemak:["Kulemak's Invitation"],sevira:['First','Second','Third'].map(s=>"Sevira's "+s+" Signet"),raven:["Raven's Reflection"],xesht:['Breachstone']}
function farm(rows){
 return C.bosses.map(z=>{
 const prizes=rows.filter(x=>x.bosses.includes(z.id)&&!x.quest).sort(desc)
 const keys=(costs[z.id]||[]).map(n=>list.find(x=>x.en===n))
 const cost=keys.length&&keys.every(x=>x?.price)?keys.reduce((a,x)=>a+x.price,0):null
 return {z,prizes,cost,keys}
 }).filter(a=>a.prizes.length).sort((a,b)=>desc(a.prizes[0],b.prizes[0])).map(({z,prizes,cost,keys})=>'<section class="bossinfo"><b>'+esc(z.name)+'</b> · '+esc(z.where)+'<br>'+esc(z.entry)+' · 재료 합계 '+fmt(cost)+'<small>'+keys.map(x=>x?esc(x.ko)+' '+fmt(x.price):'미확인').join(' + ')+'</small>'+prizes.slice(0,3).map(x=>row(x,true)).join('')+'<button data-b="'+z.id+'">보상 '+prizes.length+'건 보기</button></section>').join('')
}
const desc=(a,b)=>(b.price??-1)-(a.price??-1)
const sections=['무기','방어구','액세서리','주얼','젬','플라스크·호신부','제작 재료','기타']
let part='',sub=''
function sectionOf(x){
 if(/화살통|목걸이|반지|허리띠/.test(x.slot)||/장신구|목걸이 베이스/.test(x.kind))return '액세서리'
 if(/주얼/.test(x.kind))return '주얼'
 if(/젬/.test(x.kind))return '젬'
 if(/플라스크|호신부/.test(x.kind))return '플라스크·호신부'
 if(/룬|우상|영혼 핵|제작|에센스|징조|기폭제|심연/.test(x.kind))return '제작 재료'
 if(x.kind==='무기'||x.kind==='방어구')return x.kind
 return '기타'
}
function partsPanel(rows){
 const bar=$('parts')
 bar.hidden=!['season','gear'].includes(mode)
 if(bar.hidden)return null
 const groups=sections.map(label=>[label,rows.filter(x=>sectionOf(x)===label)])
 const button=(label,count)=>'<button data-part="'+label+'" aria-pressed="'+(part===label)+'">'+(label||'전체')+' <b>'+count+'</b></button>'
 bar.innerHTML=button('',rows.length)+groups.filter(([label,a])=>a.length||part===label).map(([label,a])=>button(label,a.length)).join('')
 let selected=part?rows.filter(x=>sectionOf(x)===part):rows
 const slots=[...new Set(selected.map(x=>x.slot||x.kind))].filter(Boolean).sort()
 if(part&&slots.length>1){
  bar.innerHTML+='<div class="subs">'+slots.map(s=>'<button aria-pressed="'+(sub===s)+'" data-sub="'+esc(s)+'">'+esc(s)+'</button>').join('')+'</div>'
 }
 if(sub&&slots.includes(sub))selected=selected.filter(x=>(x.slot||x.kind)===sub)
 else sub=''
 return {groups,selected}
}
function groupedItems(groups){
 return groups.filter(([,a])=>a.length).map(([label,a])=>'<section class="partBlock"><header><h3>'+label+' <small>'+a.length+'건</small></h3>'+(a.length>6?'<button data-part="'+label+'">'+label+' 전체 보기 ›</button>':'')+'</header><div class="items '+(cards?'cards':'')+'">'+a.slice(0,6).map(x=>row(x)).join('')+'</div></section>').join('')
}


function render(){
 seasonPanel()
 const q=norm(val('query')),lo=+val('min'),hi=val('max'),[from,to]=val('range').split('~').map(Number),sort=val('sort')
 let rows=list.filter(x=>eligible(x)&&(!q||x.search.includes(q))&&(!val('bossFilter')||x.bosses.includes(val('bossFilter')))&&(!val('kindFilter')||x.kind===val('kindFilter'))&&(!val('slot')||x.slot===val('slot'))&&(!val('content')||x.where.includes(val('content')))&&(!lo||x.price>=lo)&&(!hi||x.price!=null&&x.price<=+hi)&&(!from||x.price>=from&&(!to||x.price<to))&&(!val('trade')||(val('trade')==='yes')===(x.price!=null)))
 rows.sort((a,b)=>sort==='name'?title(a).localeCompare(title(b),'ko'):sort==='asc'?(a.price??Infinity)-(b.price??Infinity):sort==='rise'?(change(b)??-Infinity)-(change(a)??-Infinity):sort==='fall'?(change(a)??Infinity)-(change(b)??Infinity):desc(a,b))
 const matched=rows
 rows=distinct(rows)
 const parts=partsPanel(rows),grouped=parts&&!part
 if(parts)rows=parts.selected
 $('sectionTitle').textContent=document.querySelector('nav .active').textContent
 $('resultCount').textContent=rows.length.toLocaleString()+'종 · 이름별'
 const z=bossMap.get(val('bossFilter'))
 $('bossInfo').innerHTML=z?'<div class="bossinfo">'+esc(z.name+' · '+z.where+' · '+z.entry)+' '+sourceLinks(z.source,'출처')+'</div>':''
 const moves=mode==='moves',home=mode==='home',compare=mode==='farm'
 $('notice').textContent=compare?'입장 재료 각 1개 기준 · 추가 난이도 비용 제외 · 상위 보상 3종 표시 · 확률 미확인으로 기대 순이익 미산출':(moves||home?'등락 순위는 거래 규모 10 div 이상 또는 매물 10건 이상만 포함합니다. ':'')+({day:'어제 대비는 poe.ninja 추이의 마지막 두 지점 기준입니다.',week:'7일 변동은 poe.ninja 제공값입니다.',change:'같은 시간대에 수집한 전날 자료가 있어야 표시됩니다.'}[val('period')])+' 가격은 베이스·타락별 집계이며 거래소 최저가와 다를 수 있습니다.'
 const board=(label,arr)=>'<section><h3>'+label+'</h3>'+(arr.slice(0,moves?limit:10).map(x=>row(x,true)).join('')||'<p>비교 자료 없음</p>')+'</section>'
 const movers=distinct(matched.filter(x=>!x.old&&(x.volume>=10||x.listings>=10)).sort((a,b)=>Math.abs(change(b)??0)-Math.abs(change(a)??0)))
 $('boards').className=moves?'two':''
 $('boards').innerHTML=compare?farm(rows):home||moves?(home?board('최고가 TOP 10',distinct(matched.filter(x=>x.price).sort(desc))):'')+board('▲ 급등'+(home?' TOP 10':''),movers.filter(x=>change(x)>0).sort((a,b)=>change(b)-change(a)))+board('▼ 급락'+(home?' TOP 10':''),movers.filter(x=>change(x)<0).sort((a,b)=>change(a)-change(b))):''
 if(grouped)$('notice').textContent='부위별로 최대 6건씩 표시합니다. 분류를 선택하면 해당 항목을 모두 볼 수 있습니다. 수량은 이름별 집계입니다.'
 $('notice').textContent+=' 같은 이름은 한 번만 표시합니다. 필터에 맞는 형태 중 정렬 기준이 되는 가격을 금색으로 표시하며, 다른 형태의 시세도 함께 보여줍니다.'
 $('items').className=grouped?'partList':'items '+(cards?'cards':'')
 $('items').innerHTML=grouped?groupedItems(parts.groups):moves||compare?'':rows.slice(0,limit).map(x=>row(x)).join('')
 if(!$('boards').innerHTML&&!$('items').innerHTML)$('items').innerHTML='<div class="empty">검색 조건에 맞는 항목이 없습니다.</div>'
 $('moreWrap').hidden=!!grouped||compare||(moves?Math.max(...[1,-1].map(n=>movers.filter(x=>n*change(x)>0).length)):rows.length)<=limit
}


function detail(x){
 const d=x.d,v=atlasDB.vaal[d.slot],mods=a=>(a||[]).map(m=>'<div class="mod">'+esc(m)+'</div>').join('')
 const local=(d.mods||[]).map(localMod).filter(Boolean)
 const translated=(x.mods||[]).map(m=>translateMod(m)||'새 옵션 · 아래 원문에서 확인')
 const guide=effectGuide(x,local,translated,mods)
 const raw=[x.base,...(x.mods||[])].filter(Boolean)
 const meta=(d.mods||[]).filter(m=>!localMod(m))
 const variants=forms.get(family(x))
 const link=d.db||x.db||'https://poe2db.tw/kr/'+encodeURIComponent(x.en.replaceAll("'","").replaceAll(' ','_'))
 const league=market?.league||'Conquerors of Wraeclast'
 const trade={query:{status:{option:'online'},...(x.category?.startsWith('Unique')?{name:x.en,...(x.base?{type:x.base}:{})}:{type:x.en}),...(x.corrupted!=null?{filters:{misc_filters:{filters:{corrupted:{option:String(x.corrupted)}}}}}:{})},sort:{price:'asc'}}
 $('detailBody').innerHTML='<div class="detail-head">'+art(x)+'<div><h2>'+esc(title(x))+'</h2>'+esc(x.en)+'<small>'+esc(spec(x)||x.kind)+'</small><div class="price">'+money(x)+' '+delta(x)+'</div></div></div>'+
 '<small>'+esc(x.time?dateStr(x.time)+' KST':'시세 미확인')+' · '+(x.listings!=null?'매물 '+x.listings+'건':x.volume!=null?'거래 규모 '+fmt(x.volume):'거래 규모 미확인')+(x.thin?' · 표본 적음, 가격 왜곡 주의':'')+(failed||x.old?' · 마지막 정상 자료':'')+'</small>'+
 seasonSource(x)+patchComparison(x)+compareForms(x,variants)+'<section class="detail-section"><h3>획득처 · 활용</h3>'+esc(x.sourceText)+'<p>'+esc(x.summary||'')+'</p>'+bosses(x).map(z=>'<p>'+esc(z.name+' · '+z.where+' · '+z.entry)+'</p>').join('')+
 (x.steps?(x.en==="Runeseeker's Call"?'<div class="detail-head">'+art({image:'https://cdn.poe2db.tw/image/Art/2DItems/QuestItems/GrandManaRuneEmpty.webp'})+'고갈된 마나 룬 → 룬 탐구자의 소명</div>':'')+'<ol>'+x.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>':'')+(x.source?sourceLinks(x.source,'획득 참고'):'')+'</section>'+
 '<section class="detail-section"><h3>기본 옵션 · '+esc(d.base||baseKo(x)||x.kind)+'</h3>'+(guide?.basic||mods(local)||(!x.mods?.length?'옵션 미확인':''))+
 (x.mods?.length?'<h3>선택한 장비의 거래 집계 옵션</h3><p class="muted">여러 매물에서 관측한 범위입니다. 무작위 옵션이 모두 한 아이템에 붙는다는 뜻은 아닙니다. 일부 명칭은 자체 번역입니다.</p>'+(guide?.trade||mods(translated)):'')+(raw.length?'<details><summary>영어 원문 보기</summary>'+mods(raw)+'</details>':'')+(meta.length?'<details><summary>게임 내부 속성 원문</summary>'+mods(meta)+'</details>':'')+sourceLinks(link,'POE2DB 원문')+'</section>'+
 '<section class="detail-section"><h3>바알 오브 · 타락 인챈트</h3>'+(v?'<p>'+esc(d.slot)+' 유형 후보 '+v.mods.length+'종 · Lv.는 요구 아이템 레벨입니다. 개별 고유 아이템의 예외와 적용 가능 여부는 별도 확인하세요.</p>'+mods(v.mods.map(cleanKo))+sourceLinks(v.url,'동일 부위 기준표'):'해당 유형의 타락 인챈트 자료 미확인')+'</section>'+
 '<section class="detail-section"><h3>거래소 확인</h3>'+
 '<p>개별 수치와 타락 인챈트별 프리미엄은 집계되지 않습니다. 거래소에서 동일 옵션 매물을 비교하세요.</p><div class="links">'+sourceLinks('https://poe.ninja/poe2/economy/'+(market?.url||'conquerorsofwraeclast'),'poe.ninja')+sourceLinks('https://www.pathofexile.com/trade2/search/poe2/'+encodeURIComponent(league)+'?q='+encodeURIComponent(JSON.stringify(trade)),'공식 거래소 검색')+'</div></section>'
 if(!$('detail').open)$('detail').showModal()
 $('detail').scrollTop=0
 attachGuide(guide)
}
function reset(){
 part=sub=''
 seasonGroup=seasonGroups[0]
 for(const id of fields)if($(id).tagName==='SELECT')$(id).selectedIndex=0;else $(id).value=''
 limit=60
}
$('bossFilter').insertAdjacentHTML('beforeend',C.bosses.map(z=>'<option value="'+z.id+'">'+esc(z.name)+'</option>').join(''))
document.addEventListener('click',e=>{
 const t=e.target.closest('button')
 if(e.target===$('detail')||t?.id==='close')return $('detail').close()
 if(!t)return
 if(t.dataset.part!=null){
  part=t.dataset.part;sub='';limit=60
  $('slot').value='';$('kindFilter').value=''
  render()
  if(!$('parts').closest('[hidden]')&&$('parts').getBoundingClientRect().top<0)$('parts').scrollIntoView()
  return
 }
 if(t.dataset.sub!=null){
  sub=sub===t.dataset.sub?'':t.dataset.sub;limit=60;render();return
 }
 if(t.dataset.group!=null){part=sub='';seasonGroup=seasonGroups[Number(t.dataset.group)];$('kindFilter').value='';$('slot').value='';limit=60;render();return}
 if(t.dataset.i!=null)return detail(list[+t.dataset.i])
 if(t.dataset.mode||t.dataset.b){
 mode=t.dataset.mode||'boss'
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode))
 reset()
 if(t.dataset.b){$('bossFilter').value=t.dataset.b;$('sectionTitle').scrollIntoView()}
 }else if(t.id==='more')limit+=60
 else if(t.id==='view'){cards=!cards;t.textContent=cards?'목록 보기':'카드 보기';if(['moves','farm'].includes(mode))return document.querySelector('[data-mode=all]').click()}
 else if(t.id==='clear')reset()
 else if(t.id==='refresh')return refresh()
 else return
 render()
})
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'){
 const el=e.target,i=el.closest('[data-i]')?.dataset.i
 if(i&&list[i]?.icon&&!el.dataset.tried){el.dataset.tried=1;el.src=list[i].icon}
 else el.replaceWith('—')
}},true)
fields.forEach(id=>$(id).addEventListener('input',()=>{limit=60;render()}))
async function refresh(){
 if(busy)return
 busy=$('refresh').disabled=true
 $('status').textContent='시세 조회 중…'
 try{
 const urls=['./poe2/market.json']
 if(location.hostname==='dhfl0303-hub.github.io')urls.push('https://raw.githubusercontent.com/dhfl0303-hub/Material-3/main/poe2/market.json')
 const fetched=await Promise.all(urls.map(async url=>{
 try{
 const r=await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout(13000)})
 if(!r.ok)return
 const m=await r.json()
 if(m.schema===3&&m.league&&!/Standard|Hardcore|^HC |Early Access/i.test(m.league)&&m.buckets.Currency.core.primary==='divine'&&Object.values(m.buckets).every(b=>Array.isArray(b.items)&&b.items.length))return m
 }catch{}
 }))
 let best=fetched.filter(Boolean).sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt))[0]
 failed=!best||!!(market&&best.checkedAt<market.checkedAt)
 if(!best&&!market)try{best=JSON.parse(localStorage.getItem('atlas-v3'))}catch{}
 if(best&&(!market||best.checkedAt>=market.checkedAt)){
 market=best
 try{localStorage.setItem('atlas-v3',JSON.stringify(best))}catch{}
 }
 if(market){
 const c=market.buckets.Currency.core
 divine=c.items.find(i=>i.id==='divine')?.image||''
 const count=Object.keys(market.buckets).length
 failed=failed||Date.now()-Date.parse(market.checkedAt)>10800000
 const partial=Object.keys(market.failures).length
 $('updated').textContent=dateStr(market.checkedAt)
 $('status').classList.toggle('ok',!failed&&!partial)
 $('status').textContent=market.league+' · API '+count+'/24 · '+(failed?'갱신 실패 또는 지연 · 마지막 정상 자료':partial?'이전 자료 또는 누락 '+partial+'개 분류':'수집 정상')+' · 1 div = '+c.rates.exalted+' ex · 5분마다 확인'
 document.querySelector('.season').textContent=market.league+(market.url==='conquerorsofwraeclast'?' · 1.0':'')
 }else $('status').textContent='API 자료를 불러오지 못했습니다 · 시세 미확인'
 combine();render()
 }finally{busy=$('refresh').disabled=false}
}
refresh()
setInterval(refresh,300000)

if(location.hash==='#season-1-0')document.querySelector('[data-mode=season]').click()

