const ids='0120382 0482571 2543164 0816692 1375666 8946378 0359950 4468740 4846340 3659388 0970179 0132477 7846844 0945513 2245084 0382932 0317705 0129167 1187043 0986264 0367110 2181931 0871510 5074352 0453729 5005684 1907761 0245429 0096283 0097814 5311514 7533152 0092067 0983193 4302938 0113670 2452042 7979580 0876563 4341582'.split(' ')
MOVIES.forEach(m=>m.imdb='tt'+ids[m.id-1])
function storedList(key){
 try{
  const data=JSON.parse(localStorage.getItem('cinepick:'+key))
  return Array.isArray(data)?data:[]
 }catch{return []}
}
const imports=storedList('imports').filter(m=>m && /^tt[0-9]{7,10}$/.test(m.imdb) && m.id===10000000000+Number(m.imdb.slice(2)) && typeof m.title==='string' && typeof m.genre==='string' && typeof m.language==='string' && Array.isArray(m.tags) && m.tags.every(t=>typeof t==='string') && Array.isArray(m.moods))
MOVIES.push(...imports)
function poster(m){
 return '<img class="poster" loading="lazy" alt="" src="https://images.metahub.space/poster/medium/'+m.imdb+'/img">'
}
document.addEventListener('load',e=>{
 if(e.target.matches?.('.poster')) e.target.classList.add('ready')
},true)
async function catalog(path){
 const response=await fetch('https://v3-cinemeta.strem.io/'+path+'.json',{signal:AbortSignal.timeout(15000)})
 if(!response.ok)throw Error()
 return response.json()
}
const indexByImdb=new Map(MOVIES.map(m=>[m.imdb,m]))
function integrate(rows){
 const batch=[]
 for(const x of rows){
  if(!x || (x.type && x.type!=="movie"))continue
   if(!/^tt\d{7,10}$/.test(x.id)||!x.name)continue
  let m=indexByImdb.get(x.id)
  if(!m){
   const tags=Array.isArray(x.genres)?x.genres.map(String):[]
   m={imdb:x.id,id:10000000000+Number(x.id.slice(2)),title:String(x.name),year:parseInt(x.year)||0,runtime:parseInt(x.runtime)||0,language:String(x.language||'Language unavailable'),genre:tags[0]||'Other',tags,moods:[],pace:'Pace unknown',description:String(x.description||''),quality:Math.round(Number(x.imdbRating)*10)||0,light:'#576e65',dark:'#182023',art:'sky'}
   MOVIES.push(m)
   indexByImdb.set(x.id,m)
  }
  if(x.language)m.language=String(x.language)
  if(x.lb)m.lb=Number(x.lb)
  if(x.country)m.country=String(x.country).split(',')[0]
  if(x.featured)m.featured=true
  m.pop=Number(x.pop??x.popularities?.moviedb)||m.pop||0
  if(x.imdbRating)m.quality=Math.round(Number(x.imdbRating)*10)||0
  delete m.genreCache
  if(Array.isArray(x.genres))m.categories=x.genres.map(String)
  batch.push(m)
 }
 return batch
}
integrate(films)
const initialCount=MOVIES.length
function remember(m){
 if(!m||MOVIES.indexOf(m)<initialCount||imports.includes(m))return
 imports.push(m)
 try{localStorage.setItem('cinepick:imports',JSON.stringify(imports))}
 catch{imports.pop();toast('Browser storage is full. This movie may disappear after refresh.')}
}
let limit=50, nextOffset=1050, timer, request=0, end=false, matches=new Set()
async function online(more=false){
 clearTimeout(timer)
 const run=++request, box=$('#online'),q=filters.q.trim()
 matches.clear()
 if(!box)return
 if(!q&&!more){box.textContent='';return}
 reactToSearch('searching')
 box.textContent='Checking Cinemeta…'
 try{
  const query=q?'search='+encodeURIComponent(q):'skip='+nextOffset
  const {metas}=await catalog('catalog/movie/top/'+query)
  if(run!==request||!box.isConnected)return
  const batch=integrate(metas)
  if(q)matches=new Set(batch.map(m=>m.id))
  else{
   nextOffset+=metas.length
   end=metas.length<50
   limit+=50
  }
  box.textContent=''
  updateExplore()
 }catch{
  if(run===request)reactToSearch('idle')
  if(run===request)box.innerHTML='Showing loaded movies. Cinemeta is unavailable. <button class="chip" id="retry">Retry</button>'
 }
}
document.addEventListener('click',e=>{
 const id=e.target.closest('button')?.id
 if(id==='retry')online(true)
 if(id==='load-more'){limit+=50;updateExplore()}
 if(id==='fetch-more')online(true)
})
document.addEventListener('input',e=>{
 if(e.target.id!=='movie-search')return
 request++
 matches.clear()
 limit=50
 clearTimeout(timer)
 timer=setTimeout(()=>online(),400)
})

// Keep immediate local results while looking up additional titles.
let tasteTimer
document.addEventListener('input',({target})=>{
 if(!['taste-search','fav-search'].includes(target.id))return
 clearTimeout(tasteTimer)
 const q=target.value.trim()
 if(q.length<2)return
 tasteTimer=setTimeout(async()=>{
  try{
   const {metas}=await catalog('catalog/movie/top/search='+encodeURIComponent(q))
   if(!target.isConnected||target.value.trim()!==q)return
   integrate(metas)
   if(target.id==='taste-search')$('.taste-list').innerHTML=tasteList()
   else $('#fav-results').innerHTML=favoritesHTML()
  }catch{ /* Keep local matches when offline. */ }
 },400)
})
