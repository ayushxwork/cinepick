'use strict';
const $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal');
const read=key=>storedList(key).filter(Number.isSafeInteger)
const write=(key,v)=>{try{localStorage.setItem('cinepick:'+key,JSON.stringify(v))}catch{}};
let saved=new Set(read('saved',[])), watched=new Set(read('watched',[])), favorites=new Set(read('favorites',[]));
let page='genres', filters={q:'',genre:'All',tag:'',lang:'All',runtime:'Any',sort:'quality',hide:true}, quizStep=0, answers={}, quizExpanded=false, favQ='', watchTab='saved', toastTimer;
const movie=id=>MOVIES.find(m=>m.id===Number(id));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
spark:'<path d="M12 2 9.8 8.7 3 11l6.8 2.3L12 20l2.2-6.7L21 11l-6.8-2.3L12 2Z"/><path d="M5 2v5M2.5 4.5h5M20 17v5m-2.5-2.5h5"/>',
heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
layers:'<path d="m12 2 10 6-10 6L2 8l10-6Zm-10 10 10 6 10-6M2 16l10 6 10-6"/>',
shuffle:'<path d="M3 6h3c3 0 5 4 8 8s4 4 7 4M3 18h3c3 0 5-4 8-8s4-4 7-4"/><path d="m18 3 3 3-3 3m0 6 3 3-3 3"/>',
book:'<path d="M6 4h12v16l-6-4-6 4z"/>',
check:'<path d="m5 12 4 4L19 6"/>',
search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
film:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4m-4 8h4M17 8h4m-4 8h4"/>',
dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r=".8"/><circle cx="16" cy="16" r=".8"/><circle cx="12" cy="12" r=".8"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const icon=(name)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||icons.spark)+'</svg>';
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),2000)}
function toggleSet(set,key,id){id=Number(id);remember(movie(id));const add=!set.has(id);if(add)set.add(id);else set.delete(id);write(key,[...set]);return add}
function updateCount(){$('#watch-count').textContent=saved.size}
function intro(title,desc,label=''){return '<div class="page-intro">'+(label?'<span class="eyebrow">'+esc(label)+'</span>':'')+'<h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div>'}
function sectionHead(title,desc,button,pageName){return '<div class="section-head"><div><h2>'+esc(title)+'</h2>'+(desc?'<p>'+esc(desc)+'</p>':'')+'</div>'+(button?'<button class="text-button" data-page="'+pageName+'">'+esc(button)+'</button>':'')+'</div>'}
function cover(m,detail=false){return '<button class="cover" style="--light:'+m.light+';--dark:'+m.dark+'" data-action="detail" data-id="'+m.id+'" aria-label="View '+esc(m.title)+'"><div class="art art-'+m.art+'"></div>'+poster(m)+'<span class="score" title="'+('Cinemeta IMDb rating × 10')+'">'+m.quality+'</span><span class="cover-type">'+esc(m.title)+'<small>'+m.year+' • '+esc(m.genre.toUpperCase())+'</small></span></button>'}
function card(m,note=''){return '<article class="movie-card">'+cover(m)+'<button class="save-icon '+(saved.has(m.id)?'selected':'')+'" aria-label="'+(saved.has(m.id)?'Remove from watchlist':'Save to watchlist')+'" aria-pressed="'+saved.has(m.id)+'" data-action="save" data-id="'+m.id+'">'+icon(saved.has(m.id)?'check':'book')+'</button><div class="movie-meta"><div><button class="movie-title" data-action="detail" data-id="'+m.id+'">'+esc(m.title)+'</button><p class="metadata">'+m.year+' · '+esc(m.genre)+' · '+(m.runtime?m.runtime+'m':'Runtime unavailable')+(watched.has(m.id)?' · Watched':'')+'</p>'+(note?'<p class="match-note">'+esc(note)+'</p>':'')+'</div></div></article>'}
function grid(ms,notes={},start=1){return '<div class="movie-grid ranked" style="counter-reset:position '+(start-1)+'">'+ms.map(m=>card(m,notes[m.id]||'')).join('')+'</div>'}
const collections=['Indian cinema','Japan & Korea','World favourites']
function belongs(m,g){
 if(g===collections[0])return m.country==='India'
 if(g===collections[1])return ['Japan','South Korea'].includes(m.country)
 if(g===collections[2])return m.language!=='English'&&!!m.country&&!['United States','United Kingdom','Canada','Australia','India'].includes(m.country)
 return filmGenres(m).includes(g)
}
function audience(m){
 const rating=imdbScore(m)
 return m.lb ? (rating ? .55*rating+.45*m.lb*20 : m.lb*20) : rating
}
// A place on the popular list reflects attention, not approval.
let popularNow=new Set(),liveRatings=new Map()
function applyFeed(rows){
 liveRatings=new Map(rows)
 popularNow=new Set(rows.filter(([,score])=>score>=70).map(([id])=>id))
}
function imdbScore(m){return liveRatings.get(m.imdb)??m.quality}
async function refreshPopularity(){
 const key='cinepick:popular-v2'
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  if(Array.isArray(saved?.rows)&&Date.now()-saved.time<6*3600000){
   applyFeed(saved.rows)
   return
  }
 }catch{}
 try{
  const {metas}=await catalog('catalog/movie/top/skip=0')
  const rows=metas.filter(x=>x.type==='movie'&&/^tt\d+$/.test(x.id)&&Number(x.imdbRating)>0&&Number(x.imdbRating)<=10&&Date.parse(x.released)<=Date.now()).map(x=>[x.id,Math.round(Number(x.imdbRating)*10)])
  if(!rows.length)return
  applyFeed(rows)
  localStorage.setItem(key,JSON.stringify({time:Date.now(),rows}))
 }catch{ /* Bundled ratings and popularity still work offline. */ }
}
function mainstream(m){
 const threshold=m.country==='India'?1.8:5
 return !!(m.featured||popularNow.has(m.imdb)||m.pop>=threshold)
}
function guide({genre='',seeds=[],hidden=false}={}){
 const liked=[...favorites].map(movie).filter(Boolean).concat(seeds.filter(Boolean))
 const animated=genre==='Animation'||liked.some(m=>belongs(m,'Animation'))
 const nicheLikes=liked.filter(m=>!mainstream(m))
 return m=>{
  if(searchOnly.has(m.imdb)||m.runtime<60||!m.year||(m.year>=new Date().getFullYear()&&!popularNow.has(m.imdb))||imdbScore(m)<65||audience(m)<70)return false
  if(belongs(m,'Animation')&&(!animated||audience(m)<74))return false
  if(hidden)return true
  if(liveRatings.has(m.imdb)&&imdbScore(m)<70)return false
  if(mainstream(m))return true
  return nicheLikes.some(f=>affinity(m,f)>=65)
 }
}
function quizGuide(){
 return guide({genre:answers.genre,seeds:[...quizPicks].map(movie),hidden:deepCut()})
}
function spread(list){
 const selected=[],later=[],used=new Set()
 for(const m of list){
  const key=m.title.toLowerCase().split(/:| part | chapter | [0-9]+$/)[0]
  if(selected.length<3&&!used.has(key)){selected.push(m);used.add(key)}
  else later.push(m)
 }
 return selected.concat(later)
}

function reach(m){
 if(popularNow.has(m.imdb))return 100
 return Math.max(m.featured?86:0,Math.min(93,Math.log1p(Math.max(0,m.pop||0))*22))
}
// Keep more intense titles searchable without featuring them by default.
const searchOnly=new Set(['tt0290673','tt1029234','tt0856288','tt0337573','tt0073650','tt0870984','tt4016934','tt1588170','tt0119237','tt0144201'])
function discovery(m){
 return .72*audience(m)+.28*reach(m)+(m.featured?5:0)
}
function affinity(a,b){
 const ga=filmGenres(a),gb=filmGenres(b)
 const genres=overlap(ga,gb)/Math.sqrt(ga.length*gb.length)
 const sameLanguage=a.language!=='Language unavailable'&&a.language===b.language
 return Math.min(100,75*genres+(sameLanguage?15:0)+(a.country&&a.country===b.country?10:0)+Math.min(12,overlap(a.tags,b.tags)*3))
}
function matchScore(m,forQuiz=true){
 const niche=forQuiz&&deepCut()
 const signals=[[audience(m),40],[niche?100-reach(m):reach(m),niche?22:forQuiz?(answers.discovery==="Favourites"||answers.experience==="Just starting"?22:answers.experience==="Some familiarity"?9:0):15]]
 const loved=[...(forQuiz&&quizPicks.size?quizPicks:favorites)].map(movie).filter(Boolean)
 if(loved.length){
  const best=loved.map(f=>affinity(m,f)).sort((a,b)=>b-a).slice(0,3)
  signals.push([best[0]*.7+.3*best.reduce((a,b)=>a+b,0)/best.length,35])
 }
 const penalty=Math.max(0,...[...dislikes].map(movie).filter(Boolean).map(f=>affinity(m,f)))*.14
 return Math.max(0,Math.round(signals.reduce((s,[n,w])=>s+n*w,0)/signals.reduce((s,[,w])=>s+w,0)-penalty))
}
function quizReason(m,forQuiz=true){
 const best=ranked([...(forQuiz&&quizPicks.size?quizPicks:favorites)].map(movie).filter(Boolean),x=>affinity(m,x))[0]
 const shared=best&&filmGenres(m).filter(g=>belongs(best,g))
 const why=shared?.length?'Shares '+shared.slice(0,2).join(' and ')+' with '+best.title+'. ':''
 return why+[imdbScore(m)?'IMDb '+(imdbScore(m)/10).toFixed(1)+'/10':'',m.lb?'Letterboxd '+m.lb+'/5':'',m.country].filter(Boolean).join(' · ')
}

const categories='Action Adventure Animation Biography Comedy Crime Documentary Drama Family Fantasy History Horror Music Musical Mystery Romance Sci-fi Sport Thriller War Western'.split(' ')
let chart=null
function catalogScore(m){
 return .9*m.quality+10*Math.min(1,Math.log1p(Math.max(0,m.pop||0))/Math.log(101))
}
function ranked(pool,points=catalogScore){
 return pool.map(m=>({m,n:points(m)})).sort((a,b)=>b.n-a.n||b.m.quality-a.m.quality||a.m.id-b.m.id).map(x=>x.m)
}
function chartFilms(name,theme=false){
 if(!theme&&collections.includes(name))return ranked(MOVIES.filter(m=>!searchOnly.has(m.imdb)&&belongs(m,name)&&m.quality),discovery).slice(0,100)
 if(!theme)return ranked(MOVIES.filter(m=>!searchOnly.has(m.imdb)&&m.quality&&filmGenres(m).includes(name))).slice(0,100)
 const direct=ranked(MOVIES.filter(m=>m.tags.includes(name)))
 const weights=new Map()
 for(const seed of direct)for(const g of filmGenres(seed))weights.set(g,(weights.get(g)||0)+1)
 const more=ranked(MOVIES.filter(m=>!searchOnly.has(m.imdb)&&m.quality&&!direct.includes(m)&&filmGenres(m).some(g=>weights.has(g))),m=>{
  const affinity=filmGenres(m).reduce((s,g)=>s+(weights.get(g)||0),0)/direct.length
  return catalogScore(m)+12*affinity
 })
 return direct.concat(more).slice(0,100)
}
function charts(){
 if(chart){
  const {name,theme}=chart,ms=chartFilms(name,theme)
  const notes=Object.fromEntries(ms.map(m=>[m.id,theme?(m.tags.includes(name)?'Theme match':'Related · '+filmGenres(m).join(' / ')):filmGenres(m).join(' / ')]))
  return '<button class="text-button" data-page="genres">← All lists</button>'+intro(name,theme?'Tagged films first, followed by related picks based on shared genres and ratings.':collections.includes(name)?'Audience ratings and popular favourites.': 'Ranked by IMDb rating (90%) and popularity (10%) via Cinemeta. Scores on posters show IMDb ratings out of 100.','Top '+ms.length)+grid(ms,notes)
 }
 const used=new Set()
 return '<section class="section">'+sectionHead('Top 100 collections','Explore popular and highly rated films from '+MOVIES.length.toLocaleString()+' films.')+'<div class="genre-grid">'+[...collections,...categories].map(g=>{
  const list=chartFilms(g),m=list.find(x=>!used.has(x.id))||list[0]
  used.add(m.id)
  return '<button class="genre-tile" data-chart="'+g+'" style="--shade:'+m.dark+'">'+poster(m)+'<span class="stamp">Top '+list.length+'</span><span class="caption"><b>'+g+'</b><small>'+esc(m.title)+'</small></span></button>'
 }).join('')+'</div></section>'+sectionHead('Explore by theme','Each list includes tagged movies and related recommendations.')+'<div class="genre-grid">'+NANO.map(genreTile).join('')+'</div>'
}

function genreTile([tag,description],index){
 const films=MOVIES.filter(m=>m.tags.includes(tag))
 const featured=films.find(m=>m.id===[5,35,31,29,6,9,28,4,30,20,3,13,10,33,32,1,2,7,17,24][index])||films[0]
 return `<button class="genre-tile" data-theme="${esc(tag)}" style="--shade:${featured.dark}">
 ${poster(featured)}<span class="stamp">100 picks</span>
 <span class="caption"><b>${esc(tag)}</b><small>${esc(description)}</small></span></button>`
}
function quick(iconName,title,desc,action,pageName){return '<button class="quick-card" '+(pageName?'data-page="'+pageName+'"':'data-action="'+action+'"')+'><span class="quick-icon">'+icon(iconName)+'</span><span><b>'+title+'</b><small>'+desc+'</small></span></button>'}
function overlap(a,b){return a.filter(x=>b.includes(x)).length}
function similarity(m,other){return (overlap(m.tags,other.tags)*12+overlap(m.moods,other.moods)*7+(m.genre.toLowerCase()===other.genre.toLowerCase()?12:connections(m,other).some(t=>[m.genre,other.genre].includes(t))?9:0)+(m.pace===other.pace&&m.pace!=="Pace unknown"?6:0))}
function myMatch(m){let f=[...favorites].map(movie).filter(Boolean);return f.length?f.reduce((s,x)=>s+similarity(m,x),0)/f.length:0}
function rankedTaste(){return ranked(MOVIES.filter(guide()).filter(m=>!searchOnly.has(m.imdb)&&!favorites.has(m.id)&&!dislikes.has(m.id)&&!watched.has(m.id)),m=>matchScore(m,false))}
function tasteReason(m){let f=[...favorites].map(movie).filter(Boolean),matches=[...new Set(f.flatMap(x=>connections(m,x)))];return matches.length?'Shared: '+matches.slice(0,2).join(' · '):'Highly ranked in the catalog'}
let seed=3
function connections(a,b){
 const common=(x,y)=>x.filter(t=>y.some(u=>u.toLowerCase()===t.toLowerCase()))
 return [...new Set([...common([...a.tags,a.genre],[...b.tags,b.genre]),...common(a.moods,b.moods),...(a.pace===b.pace&&a.pace!=='Pace unknown'?[a.pace]:[])])]
}
function nearby(m){
 return ranked(MOVIES.filter(guide({seeds:[m]})).filter(x=>x.id!==m.id&&!dislikes.has(x.id)&&!watched.has(x.id)),x=>similarity(x,m)+catalogScore(x)*.25)
}
function home(){
 const m=movie(seed),list=nearby(m).slice(0,100)
 const notes=Object.fromEntries(list.map(x=>[x.id,connections(x,m).slice(0,2).join(' · ')]))
 return `<div class="folio"><span>Cinepick / A film journal</span><span>Vol. 01 &nbsp; ✳ &nbsp; Double features</span></div>
 <section class="lead"><div><h1>More like <i>${esc(m.title)}</i></h1>
 <p>Pick a film and follow its themes, mood and rhythm.</p>
 <div class="chooser"><label for="seed">Change film</label><button id="seed" class="pick-control" aria-haspopup="dialog"><span>${esc(m.title)} (${m.year})</span></button></div>
 <div class="pick-links"><button class="text-button" data-page="explore">Find a title online →</button></div></div>
 <figure><img src="frame.svg" alt="Frame, a black cat in red glasses holding a clapperboard"><figcaption>Frame, resident film critic</figcaption></figure></section>
 <div class="rule"><h2>Companion films</h2><span>In order of similarity</span></div>
 ${list.length?grid(list,notes):'<p>No shared themes yet. Try another film or add more using search.</p>'}
 <div class="extras"><button data-page="taste">Your taste profile →</button></div>`
}
function portrait(f){
 if(!f.length)return ''
 const count=new Map()
 for(const m of f)for(const t of new Set([m.genre,...m.tags,...m.moods]))count.set(t,(count.get(t)||0)+1)
 return '<div class="portrait"><h2>Recurring themes</h2>'+[...count].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([t,n])=>'<span>'+esc(t)+' <b>× '+n+'</b></span>').join('')+'</div>'
}
const genres=['All',...categories];
const optionList=(arr,v)=>arr.map(a=>'<option value="'+esc(a[0]??a)+'" '+((a[0]??a)===v?'selected':'')+'>'+esc(a[1]??a)+'</option>').join('');
const opts=(values,v)=>values.map(a=>'<option '+(a===v?'selected':'')+' value="'+esc(a)+'">'+esc(a)+'</option>').join('');
function queryMatches(m,q){
let cleaned=q.toLowerCase().trim();if(!cleaned)return true;
let hay=[m.title,m.genre,m.language,m.pace,m.year,m.description,...m.tags,...m.moods].join(' ').toLowerCase();
if(hay.includes(cleaned))return true;
const map={'happy':'happy|comforted','funny':'comedy|witty','feel-good':'happy|comforted','feel good':'happy|comforted','mystery':'mystery|whodunit|secrets','mind bending':'mind-blown|puzzle box|unusual reality','mind-bending':'mind-blown|puzzle box|unusual reality','slow burn':'slow burn','fast paced':'fast paced','scifi':'sci-fi','sci fi':'sci-fi','thriller':'on the edge|mystery','space':'space exploration','cozy':'cozy|comforted','anime':'japanese|animation','bollywood':'hindi','hidden gems':'hidden gem','underrated':'hidden gem','time travel':'time puzzles','sad':'thoughtful','family':'family|kindness','emotional':'human connection|thoughtful','short':'short','90 minutes':'short','under 90':'short'};
let languages=['english','hindi','japanese'].filter(l=>new RegExp('\\b'+l+'\\b').test(cleaned));if(languages.length&&!languages.includes(m.language.toLowerCase()))return false;
let wanted=Object.entries(map).filter(([k])=>cleaned.includes(k));
if(wanted.length){return wanted.every(([,v])=>v.split('|').some(w=>w==='short'?m.runtime<=90:hay.includes(w)))}
let stop=new Set(['find','me','something','with','about','movie','movies','film','films','a','an','the','and','or','for','to','watch','i','want','like','please','tonight']);
let words=cleaned.replace(/[^\p{L}\p{N}-]/gu,' ').split(/\s+/).filter(w=>w.length>1&&!stop.has(w));
return words.length===0||words.every(w=>hay.includes(w));
}
function matchesFilters(m){return (!filters.hide||!watched.has(m.id))&&(filters.genre==='All'||filmGenres(m).includes(filters.genre))&&(!filters.tag||m.tags.includes(filters.tag))&&(filters.lang==='All'||m.language===filters.lang)&&(filters.runtime==='Any'||m.runtime>0&&(filters.runtime==='90'?m.runtime<=90:filters.runtime==='120'?m.runtime<=120:m.runtime<=180))&&(matches.has(m.id)||queryMatches(m,filters.q))}
function resultMovies(){let ms=MOVIES.filter(matchesFilters);return ms.sort((a,b)=>filters.sort==='year'?b.year-a.year:filters.sort==='runtime'?a.runtime-b.runtime:filters.sort==='taste'?(myMatch(b)+b.quality*.2)-(myMatch(a)+a.quality*.2):b.quality-a.quality)}
function explore(){return intro(filters.tag||'Search films',filters.tag?'Films from this theme.':'Search '+MOVIES.length.toLocaleString()+' loaded films and the wider Cinemeta catalog.')+
'<div class="filterbar"><input class="field search-field" id="movie-search" type="search" placeholder="Search titles or vibes…" aria-label="Search titles or vibes" value="'+esc(filters.q)+'"><select class="select" aria-label="Language" data-filter="lang">'+opts(['All','English','Hindi','Tamil','Telugu','Malayalam','Kannada','Bengali','Marathi','Japanese','Korean','Spanish','French'],filters.lang)+'</select><select class="select" aria-label="Maximum runtime" data-filter="runtime">'+optionList([['Any','Any runtime'],['90','90 min or less'],['120','2 hours or less'],['180','3 hours or less']],filters.runtime)+'</select><select class="select" aria-label="Sort" data-filter="sort">'+optionList([['quality','Highest quality'],['year','Newest first'],['runtime','Shortest first'],['taste','Personal match']],filters.sort)+'</select></div>'+
'<div class="chips" id="genre-chips">'+genres.map(g=>'<button class="chip '+(filters.genre===g?'selected':'')+'" data-action="filter-genre" data-genre="'+esc(g)+'">'+esc(g)+'</button>').join('')+(filters.tag?'<button data-action="clear-tag" class="chip selected">'+esc(filters.tag)+' ×</button>':'')+'</div>'+
'<div class="count-row"><span id="results-count"></span><label><input id="hide-watched" type="checkbox" '+(filters.hide?'checked':'')+'> Hide watched</label></div><div id="online" role="status"></div><div id="explore-results"></div>'}
function reactToSearch(state){
 const frame=$('.screening .critic')
 if(!frame)return
 frame.dataset.state=state
 cueFrame(...({searching:['curious','Checking the archives…'],found:['happy','Roll the film!'],empty:['puzzled','Try a shorter title?']})[state]||frameCue())
 frame.style.setProperty('--gaze',Math.min(0,-19+filters.q.length*1.4)+'px')
 $('.finder').classList.toggle('searching',state==='searching')
}
function updateExplore(){
 const ms=resultMovies(),q=filters.q.trim().toLowerCase()
 if(q&&filters.sort==='quality'){
  const priority=m=>m.title.toLowerCase()===q?3:matches.has(m.id)?2:m.title.toLowerCase().includes(q)?1:0
  ms.sort((a,b)=>priority(b)-priority(a))
 }
 reactToSearch(!q?'idle':ms.length?'found':'empty')
 $('#results-count').textContent='Showing '+Math.min(limit,ms.length)+' of '+ms.length.toLocaleString()+' matches'
 const more=ms.length>limit?'<button class="secondary" id="load-more">Load more movies</button>':!q&&!filters.tag&&!end?'<button class="secondary" id="fetch-more">Browse more from Cinemeta</button>':''
 $('#explore-results').innerHTML=(ms.length?grid(ms.slice(0,limit)):empty('No exact matches','Try removing a filter or using a simpler vibe.','Reset filters','reset-filters'))+'<div class="catalog-status">'+more+'</div>'
}
function empty(title,desc,cta,action,pg){return '<div class="empty">'+icon('film')+'<h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><button class="primary" '+(pg?'data-page="'+pg+'"':'data-action="'+action+'"')+'>'+esc(cta)+'</button></div>'}
function nano(){return (chart?'':`<section class="marquee"><div><span class="eyebrow">Cinepick &nbsp; / &nbsp; The night edition</span><h1>Films by <i>genre</i></h1><button class="primary" data-page="quiz">Take the movie quiz →</button></div><img src="frame.svg" alt="Frame, the film critic"></section>`)+charts()}
function favoritesHTML(){let ms=MOVIES.filter(m=>!favQ||m.title.toLowerCase().includes(favQ.toLowerCase())).sort((a,b)=>Number(favorites.has(b.id))-Number(favorites.has(a.id))||b.quality-a.quality).slice(0,12);return ms.length?ms.map(m=>'<button class="fav-item '+(favorites.has(m.id)?'selected':'')+'" data-action="favorite" data-id="'+m.id+'" aria-pressed="'+favorites.has(m.id)+'"><span class="mini-art" style="--light:'+m.light+';--dark:'+m.dark+'">'+poster(m)+'</span><span><b>'+esc(m.title)+'</b><small>'+m.year+' · '+esc(m.language)+'</small></span><span class="indicator">'+(favorites.has(m.id)?'✓':'+')+'</span></button>').join(''):'<p class="subtle">No films found. Try another title.</p>'}
function taste(){
const f=[...favorites].map(movie).filter(Boolean),rs=rankedTaste().slice(0,100),notes={};rs.forEach(m=>notes[m.id]=matchScore(m,false)+'% match · '+quizReason(m,false));
return intro('My taste profile','Only films you like shape this profile. Your likes stay in this browser.')+portrait(f)+'<div class="profile-panel"><div class="section-head"><div><h3>Choose your favourites</h3><p>Select a few films you enjoyed to get recommendations that better match your taste.</p></div><span class="lime">'+favorites.size+' selected</span></div><div class="favorites-row">'+f.map(m=>'<span class="favorite-pill">'+esc(m.title)+' <button aria-label="Remove '+esc(m.title)+' from favourites" data-action="favorite" data-id="'+m.id+'">×</button></span>').join('')+'</div><input class="field" id="fav-search" type="search" placeholder="Search for a favourite movie…" value="'+esc(favQ)+'" aria-label="Search favourite movies"><div id="fav-results" class="fav-grid">'+favoritesHTML()+'</div></div>'+
(f.length?'<section class="section">'+sectionHead('Recommended for you','Based on your taste, audience ratings and popularity.')+grid(rs,notes)+'</section>':empty('Your taste is a blank slate','Add a favourite above to get personalised picks.','Search films','','explore'))
}
const duo=['','']
const extraGenres=['Comedy,Sci-fi','Drama,Thriller','Drama,Mystery','Drama,Adventure','Action,Thriller','Comedy,Crime','Comedy,Drama','Adventure,Family','History','Adventure,Comedy','Drama,Family','Family','Adventure,Crime','Thriller,Action','Action,Sci-fi','Comedy,Family','Action,Comedy','Sci-fi,Adventure','Drama','Family','Musical','Drama','Sport','Sport','Sport','Family','Comedy','Fantasy,Adventure','Family,Fantasy','Fantasy,Adventure','Romance,Fantasy','Biography','Adventure,Fantasy','Animation,Mystery','Fantasy,Adventure','Fantasy,Family','Comedy','Comedy,Sci-fi','Family,Fantasy','Sport']
function filmGenres(m){return m.genreCache??=[...new Set([m.genre,...(m.categories||[]),...(extraGenres[m.id-1]?.split(',')||[]),...(m.imdb&&m.id>40?m.tags:[])].map(x=>x.replace(/^sci-fi$/i,'Sci-fi')))]}
function mixOptions(useGenres=true){
 if(!useGenres)return [...MOVIES].sort((a,b)=>a.title.localeCompare(b.title)).map(m=>({key:m.id,title:m.title,sub:m.year+' · '+m.genre,m}))
 return [...new Set(MOVIES.flatMap(filmGenres))].sort().map((title,i)=>{
 const ms=MOVIES.filter(m=>filmGenres(m).includes(title))
 return {key:title,title,sub:ms.length+' film'+(ms.length===1?'':'s'),m:ms[i%ms.length]}
 })
}
function mixArt(x){return '<span class="mini-art" style="--light:'+x.m.light+';--dark:'+x.m.dark+'">'+poster(x.m)+'</span>'}
function blendPage(){
 const values=duo, options=mixOptions(),unit='genre'
 const slot=i=>{
 const x=options.find(o=>o.key===values[i])
 return `<button class="mix-slot" data-slot="${i}" aria-haspopup="dialog">${x?mixArt(x):'<span class="mix-plus">+</span>'}<span><small>${unit} 0${i+1}</small><strong>${x?esc(x.title):'Choose a '+unit}</strong>${x?esc(x.sub):''}</span><i>⌄</i></button>`
 }
 let html=intro('Merge genres.','Choose two genres to find films that belong to both.')+`<div class="mix-board">${slot(0)}<em>×</em>${slot(1)}</div>`
 if(!values.every(Boolean))return html
 const notes={}
 let ms=MOVIES.filter(m=>!watched.has(m.id)&&!dislikes.has(m.id))
 ms=ms.filter(guide({genre:duo.includes('Animation')?'Animation':''})).filter(m=>duo.every(g=>filmGenres(m).includes(g))).sort((a,b)=>catalogScore(b)-catalogScore(a)).slice(0,100)
 ms.forEach(m=>notes[m.id]=duo.join(' + '))
 return html+'<section class="section mix-results">'+sectionHead(ms.length?duo.join(' × '):'No unwatched matches',ms.length?'':'Change either selection to try another pairing.')+grid(ms,notes)+'</section>'
}
function openMix(i,mode='genre',filter=null){
 const single=mode==='single',merging=mode==='genre'
 const optionsFor=()=>filter?[...filter.options].map(o=>({key:o.value,title:o.text})):mixOptions(merging).filter(o=>single||o.key!==values[1-i])
 const dlg=document.createElement('dialog'),values=filter?[filter.value]:single?[seed]:duo,options=optionsFor()
 dlg.className='mix-dialog'
 dlg.setAttribute('aria-labelledby','mix-title')
 dlg.innerHTML=`<button class="modal-close" aria-label="Close">×</button><h2 id="mix-title">Choose a ${merging?'genre':'film'}</h2><input type="search" aria-label="Search choices" class="field" placeholder="Search ${merging?'genres':'films'}…"><div class="mix-list"></div>`
 if(filter){
 dlg.classList.add('filter-dialog')
 dlg.querySelector('h2').textContent=filter.getAttribute('aria-label')
 dlg.querySelector('input').hidden=true
 }
 document.body.append(dlg)
 const input=dlg.querySelector('input'),list=dlg.lastElementChild
 input.oninput=()=>{
 list.innerHTML=options.map((o,n)=>{
 if(!o.title.toLowerCase().includes(input.value.trim().toLowerCase()))return ''
 const count=merging&&values[1-i]?MOVIES.filter(guide({genre:[o.key,values[1-i]].includes('Animation')?'Animation':''})).filter(m=>!watched.has(m.id)&&!dislikes.has(m.id)&&[o.key,values[1-i]].every(g=>filmGenres(m).includes(g))).length:null
 return `<button data-choice="${n}" aria-pressed="${values[i]===o.key}" ${count===0?'disabled':''}>${filter?'':mixArt(o)}<span>${esc(o.title)}<small>${count===null?esc(o.sub):count+' with '+esc(values[1-i])}</small></span><i>${values[i]===o.key?'✓':'↗'}</i></button>`
 }).join('')||'<p>No matches. Try another search.</p>'
 list.scrollTop=0
 }
 input.oninput()
 let lookupTimer
 input.addEventListener("input",()=>{
  clearTimeout(lookupTimer)
  const q=input.value.trim()
  if(filter||merging||q.length<2)return
  lookupTimer=setTimeout(async()=>{
   try{
    const {metas}=await catalog("catalog/movie/top/search="+encodeURIComponent(q))
    if(!dlg.open||input.value.trim()!==q)return
    integrate(metas)
    options.splice(0,options.length,...optionsFor())
    input.oninput()
   }catch{}
  },400)
 })
 dlg.onclick=e=>{
 const b=e.target.closest('button')
 if(b?.dataset.choice!=null){values[i]=options[b.dataset.choice].key;dlg.close()
 if(filter){filter.value=values[i];filter.dispatchEvent(new Event('change',{bubbles:true}));filter.nextElementSibling.querySelector('span').textContent=filter.selectedOptions[0].text;return}
 if(single){seed=values[i];render(false);$('#seed').focus({preventScroll:true});return}
 render(false);window.scrollTo({top:0,behavior:'instant'});document.querySelector('[data-slot="'+(values[1-i]?i:1-i)+'"]').focus({preventScroll:true})}
 else if(b||e.target===dlg)dlg.close()
 }
 dlg.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const items=[...(filter?[]:[input]),...list.querySelectorAll('button:enabled')];items[Math.max(0,items.indexOf(e.target)+(e.key==='ArrowDown'?1:-1))]?.focus()}if(e.key==='Enter'&&e.target===input){e.preventDefault();list.querySelector('button:enabled')?.click()}}
 dlg.onclose=()=>dlg.remove()
 dlg.showModal();if(filter)list.querySelector('[aria-pressed=true]').focus();else input.focus()
}
function watchlist(){let ms=MOVIES.filter(m=>(watchTab==='saved'?saved:watched).has(m.id));return intro('Your collection.','Save films for another night and mark watched movies to keep your recommendations fresh.')+'<div class="chips"><button class="chip '+(watchTab==='saved'?'selected':'')+'" data-action="watch-tab" data-tab="saved">Watchlist ('+saved.size+')</button><button class="chip '+(watchTab==='watched'?'selected':'')+'" data-action="watch-tab" data-tab="watched">Watched ('+watched.size+')</button></div>'+(ms.length?grid(ms):empty(watchTab==='saved'?'Nothing saved yet':'No watched films yet',watchTab==='saved'?'Bookmark any film to keep it here.':'Open a film and mark it watched.','Search films','','explore'))}
const quizPicks=new Set()
const questions=[]
const labels={Any:'Any'};
const dislikes=new Set(read('dislikes',[]))
const genreExamples={'Indian cinema':19,'Japan & Korea':28,'World favourites':3,Action:17,Comedy:8,Drama:9,'Sci-fi':4,Mystery:6,Animation:15,Adventure:7}
for(const g of [...collections,'Romance','Horror','Thriller'])genreExamples[g]=chartFilms(g)[0].id
questions.unshift({key:'genre',q:'Where should we start?',d:'Choose one collection or genre. Skip for a mix of everything.',o:()=>Object.entries(genreExamples).map(([g,id])=>[g,poster(movie(id)),movie(id).title])},{key:'taste',o:[]})
function inGenre(m){return !answers.genre||answers.genre==='Any'||belongs(m,answers.genre)}
questions.splice(2,0,
 {key:'experience',q:'How much of this genre have you watched?',d:'I’ll use this to balance popular picks and hidden gems. You can override it on the next screen.',o:[['Just starting','○','Start with the essentials'],['Some familiarity','◐','Mix familiar and less obvious picks'],['Seen most classics','●','Dig deeper for lesser-known films']]},
 {key:'discovery',q:'How far off the beaten path?',d:'Choose how much popularity matters tonight.',o:[['Surprise me','✦','A highly rated film with less attention'],['Favourites','♥','Lean into well-known crowd favourites'],['Any','◐','Use my familiarity answer']]})
questions.push(
 {key:'era',q:'Which era are you drawn to?',d:'I’ll give these films a little extra weight.',o:[['Before 1990','◷','Older classics'],['1990–2009','◈','The turn of the millennium'],['2010 onward','✧','Contemporary cinema']]},
 {key:'runtime',q:'How much time do you have?',d:'I’ll keep the film within your time limit.',o:[['90','◴','90 minutes or less'],['120','◷','Up to two hours'],['180','◶','Up to three hours'],['Any','∞','No time limit']]})
Object.assign(labels,{90:'90 min or less',120:'Up to 2 hours',180:'Up to 3 hours'})
let batch=[],offered=new Set()
function freshBatch(){
 const pool=MOVIES.filter(quizGuide()).filter(m=>inGenre(m)&&!searchOnly.has(m.imdb)&&m.year>0&&m.year<=new Date().getFullYear()&&m.quality>=65&&m.runtime>=60)
 let left=pool.filter(m=>!offered.has(m.id))
 if(left.length<8){offered.clear();left=pool.filter(m=>!batch.includes(m))}
 if(!left.length)left=pool
 batch=[]
 const used=new Set()
 for(let i=0;i<8&&left.length;i++){
  const score=m=>{
   const features=[m.country||m.language,Math.floor(m.year/10),...filmGenres(m)]
   const novelty=features.reduce((s,k,j)=>s+(used.has(k)?0:j<2?17:7),0)
   return novelty+audience(m)*.6+reach(m)*.30+Math.random()*8
  }
  const anchor=i===0?left.find(m=>m.id===genreExamples[answers.genre]):
    i===1?ranked(left.filter(m=>m.year<new Date().getFullYear()),discovery)[0]:null
  const m=anchor||ranked(left,score)[0]
  batch.push(m);offered.add(m.id)
  ;[m.country||m.language,Math.floor(m.year/10),...filmGenres(m)].forEach(k=>used.add(k))
  left=left.filter(x=>x.id!==m.id&&x.title.split(':')[0]!==m.title.split(':')[0])
 }
}
function deepCut(){
 return answers.discovery==='Surprise me'||(answers.discovery==='Any'&&answers.experience==='Seen most classics')
}
let tasteQuery=''
function tasteList(){
 const q=tasteQuery.trim().toLowerCase()
 const items=!q?batch:ranked(MOVIES.filter(m=>m.title.toLowerCase().includes(q)),m=>discovery(m)+(q&&m.title.toLowerCase()===q?150:0))
 return items.slice(0,10).map(m=>`<button class="taste-row sample" data-action="sample" data-id="${m.id}" aria-pressed="${quizPicks.has(m.id)}"><span class="mini-art">${poster(m)}</span><span>${esc(m.title)} <small>${m.year}</small></span><b aria-hidden="true">${quizPicks.has(m.id)?'✓':'+'}</b></button>`).join('')||'<p>No matches. Try another title.</p>'
}
function tasteCount(){return quizPicks.size+' of 5 selected'}
function selection(){
 return [...quizPicks].map(id=>`<button class="chip" data-action="sample" data-id="${id}" aria-label="Remove ${esc(movie(id).title)}">${esc(movie(id).title)} ×</button>`).join('')
}
function tasteQuestion(){
 return `<div class="quiz-shell"><div class="quiz-top"><button class="text-button" data-page="genres">Close quiz</button>Question 2 of ${questions.length}</div><div class="progress"><span style="width:${200/questions.length}%"></span></div><div class="quiz-pane"><h1>Pick 4–5 films</h1><p>Choose films you want more like tonight. These picks only guide this quiz. You can continue with fewer or skip.</p>${skipButton("taste")}<input type="search" class="field" id="taste-search" aria-label="Search films" placeholder="Search all films…" value="${esc(tasteQuery)}"><button class="text-button" data-action="fresh">Show different films ↻</button><div id="selections">${selection()}</div><div class="taste-list">${tasteList()}</div><div class="quiz-bottom"><button class="text-button" data-action="quiz-back">Back</button><span id="taste-count" aria-live="polite">${tasteCount()}</span><button class="primary" data-action="answer" data-value="Any" id="sample-next">${quizPicks.size?"Continue":"Skip"} →</button></div></div></div>`
}
function skipButton(key){
 const label=key==='era'?'Skip this question · Any era':'Skip this question'
 return `<button class="quiz-skip" data-action="answer" data-value="Any" data-skip="yes">${label} →</button>`
}
function eraOf(m){return m.year<1990?'Before 1990':m.year<2010?'1990–2009':'2010 onward'}
function eraScreen(){
 const current=Array.isArray(answers.era)?answers.era:[]
 const options=questions[quizStep].o
 return `<div class="quiz-shell"><div class="quiz-top"><button class="text-button" data-page="genres">Close quiz</button>Question ${quizStep+1} of ${questions.length}</div>
 <div class="progress"><span style="width:${100*(quizStep+1)/questions.length}%"></span></div>
 <div class="quiz-pane"><h1>Which eras do you like?</h1><p>Pick any that appeal to you. Skip to keep all eras open.</p>
 <div class="quiz-options">${options.map(([v,ic,d])=>`<button class="option era-choice ${current.includes(v)?'active':''}" data-era="${v}" aria-pressed="${current.includes(v)}"><span class="option-icon">${ic}</span><span><strong>${v}</strong><small>${d}</small></span></button>`).join('')}
 <button class="option" data-action="answer" data-value="Frame"><span class="option-icon">✦</span><span><strong>Leave it to me</strong><small>Frame picks an era from your best matches</small></span></button></div>
 <div class="quiz-bottom"><button class="text-button" data-action="quiz-back">Back</button><button class="text-button" data-action="answer" data-value="Any">Skip this question</button><button class="primary" data-action="answer" data-value="selected" ${current.length?'':'disabled'}>Continue →</button></div></div></div>`
}
function byEra(pool){
 if(quizExpanded||!answers.era||answers.era==='Any')return pool
 if(answers.era==='Frame'){
  const best=ranked(pool,m=>matchScore(m))[0]
  return best?pool.filter(m=>eraOf(m)===eraOf(best)):[]
 }
 return pool.filter(m=>answers.era.includes(eraOf(m)))
}
function quiz(){if(questions[quizStep]?.key==='era')return eraScreen();if(quizStep===1)return tasteQuestion();if(quizStep>=questions.length)return quizResults();let q=questions[quizStep],o=typeof q.o==='function'?q.o():q.o;return '<div class="quiz-shell"><div class="quiz-top"><button class="text-button" data-page="genres">Close quiz</button><span>Question '+(quizStep+1)+' of '+questions.length+'</span></div><div class="progress" aria-label="Quiz progress"><span style="width:'+((quizStep+1)/questions.length*100)+'%"></span></div><div class="quiz-pane"><span class="eyebrow">Pick a film · Movie quiz</span><h1>'+(q.key==='experience'&&answers.genre==='Any'?'How many well-known films have you seen?':q.q)+'</h1><p>'+q.d+'</p>'+skipButton(q.key)+'<div class="quiz-options">'+o.map(([v,ic,d])=>'<button class="option '+(answers[q.key]===v?'active':'')+'" data-action="answer" data-value="'+esc(v)+'"><span class="option-icon">'+ic+'</span><span><strong>'+esc(labels[v]||v)+'</strong><small>'+esc(d)+'</small></span></button>').join('')+'</div><div class="quiz-bottom"><button class="text-button" data-action="quiz-back" '+(quizStep===0?'disabled':'')+'>Back</button><button class="quiz-skip" data-action="answer" data-value="Any">Skip this question →</button></div></div></div>'}
function quizResults(){
 const pool=MOVIES.filter(quizGuide()).filter(m=>!searchOnly.has(m.imdb)&&m.year>0&&m.year<=new Date().getFullYear()&&(quizExpanded||inGenre(m))&&!favorites.has(m.id)&&!dislikes.has(m.id)&&!watched.has(m.id)&&m.quality>0&&m.runtime>=60)
 const eligible=byEra(pool.filter(m=>!quizPicks.has(m.id)&&m.quality>=65&&(!answers.runtime||answers.runtime==='Any'||m.runtime<=Number(answers.runtime))))
 const quiet=eligible.filter(m=>m.pop>0&&!m.featured&&audience(m)>=70).sort((a,b)=>a.pop-b.pop)
 const niche=deepCut()&&quiet.length>0
 const shortlist=niche?quiet.slice(0,Math.ceil(quiet.length*.4)):eligible
 const ms=spread(ranked(shortlist,m=>matchScore(m)+audience(m)/1000)).slice(0,100)
let top=ms[0];let picked=Object.entries(answers).filter(([k,v])=>!quizExpanded?v!=='Any':v!=='Any'&&k!=='genre').map(([k,v])=>k==='era'?(v==='Frame'&&top?'Frame chose '+eraOf(top):Array.isArray(v)?v.join(' / '):v):labels[v]||v);
return '<div class="quiz-shell">'+intro('Tonight’s picks.',niche?'Less popular picks with audience ratings of at least 7/10. Match scores are estimates.':deepCut()?'No qualifying hidden gems. Showing other matches.':'Ranked by your answers and audience ratings. Match scores are estimates.','Quiz complete')+'<div class="chips">'+picked.map(x=>'<span class="chip">'+esc(x)+'</span>').join('')+'</div>'+
(!top?empty('No unseen matches left','Try all collections or retake the quiz with a longer time limit.','Broaden criteria','broaden-quiz'):'<div class="result-top">'+cover(top)+'<div><span class="result-label">'+matchScore(top)+'% match</span><h2>'+esc(top.title)+'</h2><div class="metadata">'+top.year+' · ' +esc(top.language==='Language unavailable'?top.country||top.genre:top.language)+' · '+top.runtime+' min</div><p>'+esc(top.description)+'</p><p class="lime" style="font-size:14px">'+esc(quizReason(top))+'</p><div class="actions" style="margin-top:14px"><button class="secondary" data-action="watched" data-id="'+top.id+'">Seen it · Next pick</button><button class="primary" data-action="detail" data-id="'+top.id+'">View movie</button><button class="secondary" data-action="save" data-id="'+top.id+'">'+icon(saved.has(top.id)?'check':'book')+(saved.has(top.id)?'Saved':'Save')+'</button></div></div></div>'+
(ms.length>1?'<h3 style="margin-bottom:13px">Two more to consider</h3><div class="result-runners">'+ms.slice(1,3).map(m=>'<div class="runner">'+cover(m)+'<div><h3>'+esc(m.title)+'</h3><p>'+m.runtime+' min · ' +esc(m.language==='Language unavailable'?m.country||m.genre:m.language)+'</p><p>'+matchScore(m)+'% match · '+esc(quizReason(m))+'</p><button class="text-button" data-action="detail" data-id="'+m.id+'">View details</button></div></div>').join('')+'</div>':'')+(ms.length>3?'<details><summary>See '+(ms.length-3)+' more picks</summary>'+grid(ms.slice(3),Object.fromEntries(ms.slice(3).map(m=>[m.id,matchScore(m)+'% match'])),4)+'</details>':'')+(quizExpanded?'<p class="note">All collections included.</p>':''))+'<div class="actions"><button class="secondary" data-action="start-quiz">Take quiz again</button><button class="text-button" data-page="explore">Search films</button></div></div>'}
function detail(id){let m=movie(id);if(!m)return;
let similar=nearby(m).slice(0,4);
modal.innerHTML='<button class="modal-close" data-action="close-modal" aria-label="Close">×</button><div class="detail-layout">'+cover(m)+'<div><div class="mini-label">'+esc(m.genre)+' / '+esc(m.language)+'</div><h2>'+esc(m.title)+'</h2><div class="metadata">'+m.year+' · '+(m.runtime?m.runtime+' minutes':'Runtime unavailable')+' · '+esc(m.pace)+'</div><p>'+esc(m.description)+'</p><div class="detail-score"><strong>'+m.quality+'/100</strong><span>'+('Cinemeta · IMDb rating × 10')+'</span></div><div class="chips">'+m.tags.map(t=>'<button class="chip" data-action="tag" data-tag="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div><div class="detail-buttons"><button class="primary" data-action="similar" data-id="'+m.id+'">More like this</button><button class="primary" data-action="save" data-id="'+m.id+'">'+icon(saved.has(m.id)?'check':'book')+(saved.has(m.id)?'Saved':'Watchlist')+'</button><button class="secondary" data-action="favorite-detail" data-id="'+m.id+'">'+icon('heart')+(favorites.has(m.id)?'Liked ♥':'Like film')+'</button><button class="secondary" data-action="watched" data-id="'+m.id+'">'+icon('check')+(watched.has(m.id)?'Watched':'Mark watched')+'</button></div><p class="note">Check local age classifications and content guidance before viewing. Original artwork is illustrative.</p></div></div><div class="modal-section"><h3 style="margin-bottom:16px">More with a similar feel</h3>'+grid(similar)+'</div>';
if(!modal.open)modal.showModal();modal.dataset.detail=String(id)}
function nav(p,scroll=true){if(!['home','explore','genres','taste','blend','watchlist','quiz','quick'].includes(p))p='home';page=p;if(modal.open)modal.close();render(scroll);}
const quickModes=[
 ['Slow burn','A gradual build with room to breathe','◔','Blade Runner|Blade Runner 2049|The Holdovers|The Godfather|Pride & Prejudice|Little Women|Dune|The Batman|The Sixth Sense|Good Will Hunting|The Shawshank Redemption|Past Lives|Perfect Days|The Remains of the Day|The Straight Story|The Fabelmans|Contact|The Elephant Man|The Boy and the Heron|The Quiet Girl|Minari|The Farewell|The Lunchbox|The Wind Rises|The Green Knight|The Tree of Life|Lost in Translation|The Truman Show'],
 ['Fast-paced','Action, momentum and quick turns','ϟ','The Avengers|Guardians of the Galaxy|The Matrix|Spider-Man: Into the Spider-Verse|Spider-Man: Across the Spider-Verse|Top Gun: Maverick|Back to the Future|Thor: Ragnarok|The Dark Knight|Raiders of the Lost Ark|The Bourne Ultimatum|Mission: Impossible - Fallout|The Lego Movie|The Mitchells vs. the Machines|How to Train Your Dragon|Edge of Tomorrow|The Adventures of Tintin|The Incredibles|Star Wars|The Empire Strikes Back|Spider-Man: No Way Home|X-Men: Days of Future Past|Captain America: The Winter Soldier|Avengers: Infinity War|The Princess Bride|The Iron Giant'],
 ['Engaging','Gripping stories at a steady pace','◑','12 Angry Men|The Prestige|The Social Network|Whiplash|The Imitation Game|The Martian|The Usual Suspects|The Lord of the Rings: The Fellowship of the Ring|Forrest Gump|Rocky|Klaus|Home Alone|The Grand Budapest Hotel|Moneyball|Catch Me If You Can|The Pursuit of Happyness|The King’s Speech|The Intouchables|Life of Pi|Inside Out|Soul|Coco|Ratatouille|The Lion King|The Help|A Beautiful Mind|The Theory of Everything|The Secret Life of Walter Mitty']
]
let quickMode=-1,quickIds=[]
function drawQuick(i){
 const pace=['Slow burn','Fast paced','Balanced'][i]
 const titles=new Set(quickModes[i][3].split('|'))
 const pool=MOVIES.filter(guide()).filter(m=>m.quality>=70&&m.runtime>=60&&!watched.has(m.id)&&!favorites.has(m.id)&&!dislikes.has(m.id)&&(m.pace===pace||(m.pace==='Pace unknown'&&titles.has(m.title)&&m.year<=2025)))
 const previous=new Set(quickIds)
 const samples=pool.map(m=>({m,key:(previous.has(m.id)?2:0)+Math.random()})).sort((a,b)=>a.key-b.key)
 quickMode=i;quickIds=[]
 const seen=new Set()
 for(const {m} of samples){
  if(seen.has(m.title))continue
  seen.add(m.title);quickIds.push(m.id)
  if(quickIds.length===4)break
 }
}
function quickPage(){
 if(quickMode<0)return '<div class="quiz-shell quick"><div class="quiz-pane"><span class="eyebrow">Pick for me</span><h1>What pace feels right?</h1><p>One question. Four films to choose from.</p><div class="quiz-options">'+quickModes.map(([title,desc,symbol],i)=>`<button class="option" data-quick="${i}"><span class="option-icon">${symbol}</span><span><strong>${title}</strong><small>${desc}</small></span></button>`).join('')+'</div></div></div>'
 const ms=quickIds.map(movie).filter(m=>m&&!watched.has(m.id)&&!dislikes.has(m.id)&&!favorites.has(m.id))
 return '<section class="quick">'+sectionHead(quickModes[quickMode][0]+' picks',ms.length?'A random selection from our curated films.':'Try another pace for more films.')+`<div class="actions"><button class="primary" data-quick="${quickMode}">Shuffle picks ↻</button><button class="secondary" data-quick="-1">Change pace</button></div>`+grid(ms)+'</section>'
}

function about(){modal.dataset.detail='';modal.innerHTML='<button class="modal-close" data-action="close-modal" aria-label="Close">×</button><h2>About Cinepick</h2><p class="subtle" style="margin:16px 0">Popular on Cinemeta means a film appeared in its top feed and had an IMDb rating of at least 7. This check is cached for six hours. Quiz scores combine taste, mood, popularity and audience ratings. Letterboxd averages come from a partial historical dataset matched by film title and year. Films without a match use IMDb alone. The catalog includes a Cinemeta snapshot and expands as you browse. Genre lists weight IMDb ratings at 90% and log-scaled TMDB popularity at 10% (capped at 100, missing popularity counts as zero). Explore, pairing, quiz and favourite searches send your title query to Cinemeta. Added films use Cinemeta’s IMDb rating scaled to 100, with zero for missing data. Genre tags help match these titles. Mood and pace are curated only for starter films. Posters load from MetaHub.</p><p class="subtle">Your library, favourites and watchlist stay in this browser. Clearing site data removes your changes.</p>';if(!modal.open)modal.showModal()}
function pickMenu(){
 return `<div class="pick-menu" aria-label="Pick a film">
 <button data-page="quick" aria-pressed="${page==='quick'}">Pick for me</button>
 <button data-page="quiz" aria-pressed="${page==='quiz'}">Movie quiz</button>
 <button data-page="home" aria-pressed="${page==='home'}">Similar films</button>
 <button data-page="blend" data-merge="yes" aria-pressed="${page==='blend'}">Merge genres</button></div>`
}
const critic=`<svg class="critic" role="img" aria-label="Frame, CinePick’s film critic" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 264" fill="#201f1c">
<defs><pattern id="dots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#c33320"/></pattern></defs>
<circle cx="183" cy="131" r="117" fill="url(#dots)"/>
<g class="tail"><path d="M132 227Q20 235 48 148Q58 117 38 109C4 99 21 180 12 140Q-2 71 44 84Q90 96 76 157Q65 207 131 195" /></g>
<path d="M98 235Q88 184 135 147Q85 130 102 83L109 13L160 54Q183 46 209 53L251 15L253 88Q271 145 211 160Q248 193 229 236Z"/>
<g fill="#faf1db"><ellipse cx="149" cy="103" rx="29" ry="28"/><ellipse cx="222" cy="99" rx="29" ry="28"/></g>
<g fill="none" stroke="#dc4026" stroke-width="9"><circle cx="149" cy="103" r="32"/><circle cx="222" cy="99" r="32"/><path d="M181 100L191 100M117 98L94 91"/></g>
<g class="look"><g class="blink"><ellipse cx="160" cy="102" rx="9" ry="18"/><ellipse cx="233" cy="98" rx="9" ry="18"/></g></g>
<path d="M179 128l13 -1 -6 7Z" fill="#faf1db"/>
<path class="smile-eyes" d="M135 106q14 -22 28 0M208 102q14 -22 28 0" stroke="#201f1c" fill="none" stroke-width="7" stroke-linecap="round"/>
<path class="brows" d="M128 63l26 -9M210 53l22 6" stroke="#faf1db" stroke-width="5" stroke-linecap="round"/>
<ellipse class="mouth" cx="186" cy="143" rx="10" ry="9" fill="#ff9178"/>
<path class="whisker" d="M186 133q-9 13 -18 2m18 -2q9 11 18 -1" fill="none" stroke="#faf1db" stroke-width="2"/>
<path d="M119 117L69 109M119 125L71 132M246 120L288 109M249 127L289 133" stroke="#201f1c" stroke-width="3"/>
<path fill="#c33320" d="M127 159q55 23 92 -3l5 13q-39 28 -101 3Z"/>
<g transform="rotate(-15 246 207)" stroke="#201f1c" stroke-width="4">
<path fill="#faf1db" d="M189 180h115v69H189z"/><path d="M189 181h114v17H189z"/>
<g class="slate"><path d="M189 157h115v16H189z"/><path stroke="#faf1db" stroke-width="10" stroke-dasharray="13 16" d="M195 165h105"/></g><path stroke="#faf1db" stroke-width="10" stroke-dasharray="13 16" d="M195 189h105"/>
<path d="M201 215h91M201 231h91M255 215v30"/></g>
<ellipse cx="188" cy="221" rx="23" ry="16"/><ellipse cx="306" cy="194" rx="14" ry="19"/>
<g class="stars"><path d="M72 28v37M54 46h36M302 53v32M286 69h32" stroke="#c33320" stroke-width="4"/></g>
<path d="M25 241q70 -12 158 -3l29 8Z"/>
</svg>`
const greeting="Hi, I’m Frame! Grab the popcorn. Let’s find your next favourite film!"
function frameCue(){
 if(page==='quiz'){
  if(quizStep>=questions.length)return ['happy','The verdict is in!']
  if(!quizStep)return ['curious','What kind of film tonight?']
  if(quizStep===1)return ['curious','Pick 4–5 films to guide me.']
  if(quizStep===2)return ['curious','Classics or deeper cuts?']
  return ['curious',['Take your time.','I’m taking notes.','Time for a plot twist?'][quizStep%3]]
 }
 return ({
  genres:chart?['curious','What catches your eye?']:['happy','I saved you a seat!'],
  explore:['curious','What are we looking for?'],
  watchlist:['happy',saved.size?'Your own film festival!':'Save a film for later.'],
  taste:['curious','Tell me about your favourites.'],
  home:['happy','Let’s find a double feature.']
 })[page]||['happy','Ready to roll?']
}
function cueFrame(mood,line){
 const box=$('.frame-host')
 if(!box||box.classList.contains('speaking'))return
 box.dataset.mood=mood
 box.querySelector('.line').textContent=line
}
const spoken={
 genre:'What kind of movie are you in the mood for?',
 taste:'Pick two or three films you loved. You can skip the rest.',
 sample:'Pick four or five films you loved, or skip this step.',
 experience:'How familiar are you with this genre?',
 discovery:'A crowd favourite, or a hidden gem?',
 mood:'How do you want to feel tonight?',
 era:'Which movie era do you prefer? You can choose more than one, skip this question, or leave it to me!',
 runtime:'How much time do you have for a movie?',
 results:'Your picks are ready. Let’s roll!'
}
let muted=false,lastStage='',currentVoice
try{muted=localStorage.getItem('cinepick:muted')==='true'}catch{}
function mountFrame(){
 const quiz=page==='quiz'
 const key=quiz?(questions[quizStep]?.key||'results'):''
 const stage=key==='taste'&&typeof quizPicks!=='undefined'?'sample':key
 const changed=stage!==lastStage
 lastStage=stage
 if(currentVoice&&(changed||!quiz))currentVoice.pause()
 const host=document.createElement('div')
 host.className='frame-host'+(quiz?' guide-host':'')
 host.innerHTML='<button class="frame-play">'+critic+'<span class="sound-tag"></span></button><span class="line" aria-live="polite"></span>'+(quiz?'<button class="frame-mute text-button"></button>':'')
 const present=app.querySelector('.critic')
 if(!quiz&&present)present.replaceWith(host)
 else (app.querySelector('.quiz-shell')||app).prepend(host)
 const line=stage?spoken[stage]:frameCue()[1]
 cueFrame(stage?(stage==='results'?'happy':'curious'):frameCue()[0],line)
 const btn=host.querySelector('.frame-play'),toggle=host.querySelector('.frame-mute')
 const clip=!changed&&quiz&&currentVoice?currentVoice:new Audio(stage?'voice/'+stage+'.mp3':'frame.wav')
 currentVoice=clip
 clip.preload='none'
 function sync(playing){
  host.classList.toggle('speaking',playing)
  btn.setAttribute('aria-label',playing?'Stop Frame':'Hear Frame')
  btn.querySelector('.sound-tag').textContent=playing?'■ Stop':'▶ Hear Frame'
  if(toggle){toggle.textContent=muted?'Unmute':'Mute';toggle.setAttribute('aria-label',toggle.textContent+' Frame')}
 }
 function play(){
  if(!quiz)cueFrame('happy',greeting)
  clip.currentTime=0
  sync(true)
  clip.play().catch(()=>sync(false))
 }
 function setMute(value){
  muted=value
  try{localStorage.setItem('cinepick:muted',String(muted))}catch{}
  if(muted){clip.pause();sync(false)}else play()
 }
 clip.onended=()=>{sync(false);if(!quiz)cueFrame(...frameCue())}
 clip.onerror=()=>sync(false)
 btn.onclick=()=>{
  if(host.classList.contains('speaking')){clip.pause();sync(false)}
  else if(quiz)setMute(false)
  else play()
 }
 if(toggle)toggle.onclick=()=>setMute(!muted)
 sync(!clip.paused)
 if(quiz&&changed&&!muted)play()
}

function measureHeader(){
 const header=document.querySelector('.header')
 if(header)document.documentElement.style.setProperty('--header-height',Math.ceil(header.getBoundingClientRect().height)+'px')
}
measureHeader()
window.addEventListener('resize',measureHeader)
function render(scroll=false){
const picking=['home','quiz','blend','quick'].includes(page)
const active=picking?'quiz':page==='explore'&&filters.tag?'genres':page
const views={quick:quickPage,home,explore,genres:nano,taste,blend:blendPage,watchlist,quiz};app.innerHTML=(picking?pickMenu():'')+views[page]();
app.querySelectorAll('img[src="frame.svg"]').forEach(img=>img.outerHTML=critic)
if(page==='explore'){
 const intro=app.querySelector('.page-intro')
 intro.classList.add('screening')
 intro.insertAdjacentHTML('beforeend',critic)
 const search=$('#movie-search')
 search.insertAdjacentHTML('beforebegin','<div class="finder"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg></div>')
 $('.finder').append(search)
}
mountFrame()
document.querySelectorAll('.nav').forEach(x=>{x.classList.toggle('active',x.dataset.page===active);if(x.dataset.page===active)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')});updateCount();if(page==='explore'){
 app.querySelectorAll('select[data-filter]').forEach(el=>{
 el.hidden=true
 el.insertAdjacentHTML('afterend',`<button class="pick-control" data-pick-filter="${el.dataset.filter}" aria-haspopup="dialog"><small>${esc(el.getAttribute('aria-label'))}</small><span>${esc(el.selectedOptions[0].text)}</span></button>`)
 })
 matches.clear();limit=100;updateExplore();online()}if(scroll)window.scrollTo({top:0,behavior:'instant'});}
function refreshCurrent(id){if(modal.open&&modal.dataset.detail){detail(Number(modal.dataset.detail));updateCount();return}render(false)}
function resetFilters(){filters={q:'',genre:'All',tag:'',lang:'All',runtime:'Any',sort:'quality',hide:true}}
document.addEventListener('click',e=>{
const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;const id=Number(d.id);
if(b.id==='seed')return openMix(0,'single')
if(d.pickFilter)return openMix(0,'filter',b.previousElementSibling)
if(d.slot!=null)return openMix(Number(d.slot),'genre')
if(d.era){
 const eras=new Set(Array.isArray(answers.era)?answers.era:[])
 if(eras.has(d.era))eras.delete(d.era);else eras.add(d.era)
 answers.era=[...eras]
 b.classList.toggle('active',eras.has(d.era))
 b.setAttribute('aria-pressed',String(eras.has(d.era)))
 $('.quiz-bottom .primary').disabled=!eras.size
 return
}
if(d.chart||d.theme){chart={name:d.chart||d.theme,theme:!!d.theme};nav('genres');return}
if(d.quick!=null){
 const i=Number(d.quick)
 if(i<0)quickMode=-1
 else drawQuick(i)
 render(true);return
}
if(d.page==='quick')quickMode=-1
if(d.page){chart=null;if(d.page==='quiz'&&page!=='quiz'){quizStep=0;quizPicks.clear();answers={};tasteQuery='';quizExpanded=false}if(d.page==='explore'&&page!=='explore')resetFilters();nav(d.page);return}
switch(d.action){
case 'search':resetFilters();nav('explore');$('#movie-search').focus();break;
case 'detail':detail(id);break;
case 'about':about();break;
case 'similar':seed=id;nav('home');break;
case 'close-modal':modal.close();break;
case 'save':{const add=toggleSet(saved,'saved',id);toast(add?'Added to your watchlist':'Removed from your watchlist');refreshCurrent(id);break}
case 'watched':{const add=toggleSet(watched,'watched',id);toast(add?'Marked as watched':'Marked as unwatched');refreshCurrent(id);break}
case 'favorite':case 'favorite-detail':{const add=toggleSet(favorites,'favorites',id);if(add&&dislikes.has(id))toggleSet(dislikes,'dislikes',id);toast(add?'Added to your taste profile':'Removed from your taste profile');refreshCurrent(id);break}
case 'tag':resetFilters();filters.tag=d.tag;nav('explore');break;
case 'clear-tag':filters.tag='';render(false);break;
case 'filter-genre':filters.genre=d.genre;render(false);break;
case 'reset-filters':resetFilters();render(false);break;
case 'fresh':tasteQuery='';freshBatch();render(false);break;
case 'sample':{
 if(quizPicks.has(id))quizPicks.delete(id)
 else if(quizPicks.size===5){toast('Remove a film to choose another.');break}
 else quizPicks.add(id)
 const row=$('.sample[data-id="'+id+'"]')
 if(row){row.setAttribute('aria-pressed',quizPicks.has(id));row.querySelector('b').textContent=quizPicks.has(id)?'✓':'+'}
 $('#selections').innerHTML=selection()
 $('#taste-count').textContent=tasteCount()
 $('#sample-next').textContent=quizPicks.size?'Continue →':'Skip →'
 break}
case 'start-quiz':tasteQuery='';quizStep=0;quizPicks.clear();answers={};quizExpanded=false;nav('quiz');break;
case 'answer':{let q=questions[quizStep];if(!q)return;if(q.key==='taste'&&d.skip)quizPicks.clear();if(q.key==='genre'&&answers.genre!==d.value){quizPicks.clear();tasteQuery='';answers.genre=d.value;batch=[];offered.clear();freshBatch()}if(q.key!=='era'||d.value!=='selected')answers[q.key]=d.value;quizStep++;render(true);break}
case 'quiz-back':quizStep=Math.max(0,quizStep-1);render(true);break;
case 'broaden-quiz':quizExpanded=true;render(true);break;
case 'watch-tab':watchTab=d.tab;render(false);break;
case 'surprise':{let ms=MOVIES.filter(guide()).filter(m=>!watched.has(m.id)&&!dislikes.has(m.id));if(!ms.length){toast('No more matches. Try another genre.');return}let top=ms.sort((a,b)=>b.quality-a.quality).slice(0,18);detail(top[Math.floor(Math.random()*top.length)].id);break}
}
});
document.addEventListener('input',e=>{if(e.target.id==='taste-search'){tasteQuery=e.target.value;$('.taste-list').innerHTML=tasteList();$('.taste-list').scrollTop=0}if(e.target.id==='movie-search'){filters.q=e.target.value;updateExplore()}if(e.target.id==='fav-search'){favQ=e.target.value;$('#fav-results').innerHTML=favoritesHTML()}});
document.addEventListener('change',e=>{if(e.target.id==='seed'){seed=Number(e.target.value);render(false);$('#seed').focus()}if(e.target.dataset.filter){filters[e.target.dataset.filter]=e.target.value;updateExplore()}if(e.target.id==='hide-watched'){filters.hide=e.target.checked;updateExplore()}});
modal.addEventListener('click',e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
modal.addEventListener('close',()=>{if(page==='explore')updateExplore();else if(page)render(false)});
refreshPopularity()
render();

// Crossfade stills behind the active row without moving its cards.
;(()=>{
 const cards='.genre-tile,.movie-grid > article,.fav-item,.taste-row,.result-runners > .runner,.quiz-options > .option'
 let active,layer,timer
 function clear(){
  clearTimeout(timer)
  const old=layer
  if(old){
   old.classList.remove('lit')
   setTimeout(()=>old.remove(),400)
  }
  active=layer=null
 }
 function light(card){
  if(card===active)return
  clear()
  const poster=card?.querySelector('img.poster')
  if(!poster)return
  active=card
  const grid=card.parentElement
  grid.classList.add('ambient-grid')
  const glow=document.createElement('div')
  layer=glow
  glow.className='row-light'
  glow.setAttribute('aria-hidden','true')
  glow.style.top=card.offsetTop+'px'
  glow.style.height=card.offsetHeight+'px'
  if(grid.matches('#app .genre-grid,#app .movie-grid,#app .result-runners')){
   glow.style.left=-grid.getBoundingClientRect().left+'px'
   glow.style.width=document.documentElement.clientWidth+'px'
  }
  glow.style.backgroundImage='url("'+poster.src+'")'
  grid.append(glow)
  requestAnimationFrame(()=>{if(layer===glow)glow.classList.add('lit')})
  // Brief passes use the cached poster.
  timer=setTimeout(()=>{
   if(!glow.isConnected||navigator.connection?.saveData)return
   const still=new Image()
   still.alt=''
   still.onload=()=>{if(layer===glow)still.classList.add('visible')}
   still.src=poster.src.replace('/poster/','/background/')
   glow.append(still)
  },220)
 }
 document.addEventListener('pointerover',e=>{
  if(e.pointerType!=='touch')light(e.target.closest(cards))
 })
 document.addEventListener('pointerout',e=>{if(!e.relatedTarget)clear()})
 document.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))light(e.target.closest(cards))})
 document.addEventListener('focusout',e=>{if(active?.contains(e.target))clear()})
 window.addEventListener('resize',clear)
 window.addEventListener('blur',clear)
})()
