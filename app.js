const grid=document.getElementById("community-grid");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function fmtUpdated(v){if(!v)return"Not updated yet";const d=new Date(v);return Number.isNaN(d.getTime())?"Not updated yet":"Updated "+d.toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZone:"UTC"})+" UTC"}
function card(c){const ok=c.status==="available";return '<article class="community-card"><div class="card-top"><div><h3 class="community-name">'+esc(c.name)+'</h3><div class="community-place">'+esc(c.place||"")+'</div></div><span class="legend-chip '+(ok?"verified":"pending")+'">'+(ok?"Data available":"Needs checking")+'</span></div><div class="card-data"><div><div class="data-label">Candle lighting</div><div class="data-value '+(c.candleLighting?"":"empty")+'">'+esc(c.candleLighting||"Awaiting source")+'</div></div><div><div class="data-label">Shabbat ends</div><div class="data-value '+(c.shabbatEnds?"":"empty")+'">'+esc(c.shabbatEnds||"Awaiting source")+'</div></div></div><div class="parsha"><div class="data-label">Weekly Torah portion</div><div class="data-value '+(c.parsha?"":"empty")+'">'+esc(c.parsha||"Awaiting source")+'</div></div><div class="card-bottom"><span>'+esc(c.localDateLabel||"Local time zone: "+(c.timezone||"Not set"))+'</span><a class="source-link" href="'+esc(c.source||"#")+'" target="_blank" rel="noopener">Official source ↗</a></div></article>'}
const monthNames=["January","February","March","April","May","June","July","August","September","October","November","December"];
const weekdayNames=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
let calendarData=null;
let selectedYear=new Date().getFullYear();\nlet selectedMonth=new Date().getMonth();
function buildMonth(year,month,items){
 const first=new Date(Date.UTC(year,month,1)).getUTCDay();
 const offset=(first+6)%7;
 const count=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 const byDate=new Map();
 for(const item of items){const key=(item.date||"").slice(0,10);if(!key)continue;if(!byDate.has(key))byDate.set(key,[]);byDate.get(key).push(item)}
 let cells="";
 for(let i=0;i<offset;i++)cells+='<div class="day-cell blank" aria-hidden="true"></div>';
 for(let day=1;day<=count;day++){
  const key=year+"-"+String(month+1).padStart(2,"0")+"-"+String(day).padStart(2,"0");
  const events=byDate.get(key)||[];
  const heb=events.find(e=>e.category==="hebdate");
  const observances=events.filter(e=>e.category!=="hebdate"&&e.category!=="candles"&&e.category!=="havdalah"&&e.category!=="zmanim");
  const labels=observances.slice(0,3).map(e=>{
   const type=e.category==="roshchodesh"?"rosh":e.category==="parashat"?"shabbat":e.category==="holiday"?"holiday":e.category==="omer"?"omer":"other";
   return '<span class="event-tag '+type+'">'+esc(e.title)+'</span>'
  }).join("");
  const today=new Date();const isToday=today.getUTCFullYear()===year&&today.getUTCMonth()===month&&today.getUTCDate()===day;
  cells+='<div class="day-cell '+(isToday?"today":"")+'"><div class="day-number">'+day+'</div><div class="hebrew-date">'+esc(heb?.hdate||"")+'</div><div class="day-events">'+labels+'</div></div>';
 }
 const total=offset+count;const trailing=(7-total%7)%7;
 for(let i=0;i<trailing;i++)cells+='<div class="day-cell blank" aria-hidden="true"></div>';
 return '<article class="month-card"><h3>'+monthNames[month]+'</h3><div class="month-weekdays">'+weekdayNames.map(d=>'<span>'+d+'</span>').join("")+'</div><div class="month-days">'+cells+'</div></article>'
}
function renderCalendar(){
 if(!calendarData)return;
 const yearPack=calendarData.years?.[String(selectedYear)];
 const host=document.getElementById("calendar-grid");
 if(!yearPack){host.innerHTML='<div class="loading-card">Calendar data for this month is not available yet.</div>';return}
 const items=yearPack.items||[];
 host.innerHTML=buildMonth(selectedYear,selectedMonth,items);
 document.getElementById("calendar-month-label").textContent=monthNames[selectedMonth]+" "+selectedYear;
 const years=Object.keys(calendarData.years||{}).map(Number);
 const firstYear=Math.min(...years),lastYear=Math.max(...years);
 document.getElementById("month-prev").disabled=selectedYear===firstYear&&selectedMonth===0;
 document.getElementById("month-next").disabled=selectedYear===lastYear&&selectedMonth===11;
}
function moveMonth(delta){
 selectedMonth+=delta;
 if(selectedMonth<0){selectedMonth=11;selectedYear--}
 if(selectedMonth>11){selectedMonth=0;selectedYear++}
 renderCalendar();
}
function setupCalendar(data){
 calendarData=data;
 const years=Object.keys(data.years||{}).map(Number).sort((a,b)=>a-b);
 const now=new Date();
 selectedYear=years.includes(now.getFullYear())?now.getFullYear():years[0];
 selectedMonth=now.getMonth();
 document.getElementById("month-prev").addEventListener("click",()=>moveMonth(-1));
 document.getElementById("month-next").addEventListener("click",()=>moveMonth(1));
 renderCalendar();
}
async function init(){
 try{
  const [dr,cr,calr]=await Promise.all([fetch("data.json",{cache:"no-store"}),fetch("communities.json",{cache:"no-store"}),fetch("calendar.json",{cache:"no-store"})]);
  if(!dr.ok||!cr.ok||!calr.ok)throw Error("Data unavailable");
  const data=await dr.json(),config=await cr.json(),calendar=await calr.json();
  const byId=new Map((data.communities||[]).map(x=>[x.id,x]));
  const all=config.map(c=>({...c,...(byId.get(c.id)||{}),source:byId.get(c.id)?.source||c.source}));
  grid.innerHTML=all.map(card).join("");
  document.getElementById("coverage-label").textContent=all.filter(c=>c.status==="available").length+" of 8 community schedules loaded";
  document.getElementById("update-label").textContent=fmtUpdated(data.generatedAt);
  document.getElementById("week-date").textContent=data.weekOf||"Weekly details are being connected";
  setupCalendar(calendar);
 }catch(e){
  grid.innerHTML='<div class="loading-card">The weekly data could not be loaded. Please refresh the page.</div>';
  document.getElementById("coverage-label").textContent="Data connection unavailable";
  document.getElementById("update-label").textContent="Unable to check updates";
  document.getElementById("calendar-grid").innerHTML='<div class="loading-card">The Jewish calendar could not be loaded. Please refresh the page.</div>';
 }
}
init();