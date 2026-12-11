const $=id=>document.getElementById(id), KEY="my-budget-v1";
const today=new Date(), monthKey=d=>d.slice(0,7), periodKey=d=>{const [y,m,day]=d.split("-").map(Number);const date=new Date(Date.UTC(y,m-1,1));if(day<=9)date.setUTCMonth(date.getUTCMonth()-1);return date.toISOString().slice(0,7)}, euro=n=>new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR"}).format(n);
let chartCategoryId=null, chartDescriptionKey=null;
let data={categories:[{id:"c1",name:"Benzina",limit:300},{id:"c2",name:"Spesa",limit:350},{id:"c3",name:"Uscite",limit:150},{id:"c4",name:"Bollette",limit:200},{id:"c5",name:"Altro",limit:100}],expenses:[]},editing=null;
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved?.categories&&saved?.expenses)data=saved}catch{}
$("month").value=periodKey(today.toISOString().slice(0,10));$("date").value=today.toISOString().slice(0,10);
const persist=()=>localStorage.setItem(KEY,JSON.stringify(data));
const current=()=>$("month").value;
const monthExpenses=()=>data.expenses.filter(e=>periodKey(e.date)===current());
const spent=id=>monthExpenses().filter(e=>e.categoryId===id).reduce((s,e)=>s+e.amount,0);
function render(){const expenses=monthExpenses(),total=expenses.reduce((s,e)=>s+e.amount,0),budget=data.categories.reduce((s,c)=>s+c.limit,0),remaining=budget-total;
$("spent").textContent=euro(total);$("budget").textContent=euro(budget);$("remaining").textContent=euro(remaining);$("remaining").style.color=remaining<0?"var(--red)":"var(--green)";
const pct=budget?total/budget*100:0;$("overallBar").style.width=Math.min(100,Math.max(0,pct))+"%";$("overallBar").style.background=pct>100?"var(--red)":pct>=80?"var(--yellow)":"var(--green)";$("overallPct").textContent=pct.toFixed(0)+"% del budget utilizzato";
$("categories").innerHTML=data.categories.map(c=>{const s=spent(c.id),p=c.limit?s/c.limit*100:(s?101:0),state=p>100?"over":p>=80?"warn":"";return `<article class="category"><div class="cathead"><div><div class="catname">${esc(c.name)}</div><div class="catnumbers">${euro(s)} spesi su ${euro(c.limit)}</div></div><span class="pill ${state}">${c.limit?p.toFixed(0):s?"—":"0"}%</span></div><div class="catbar"><i class="${state}" style="width:${Math.min(100,p)}%"></i></div><div class="catfoot"><span>${s>c.limit?"Hai superato di "+euro(s-c.limit):"Disponibili "+euro(c.limit-s)}</span><div class="actions"><button data-edit="${c.id}">Modifica</button><button data-delcat="${c.id}">Elimina</button></div></div></article>`}).join("");
$("expenseCategory").innerHTML=data.categories.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join("");
$("movements").innerHTML=expenses.length?expenses.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id).map(e=>{const c=data.categories.find(x=>x.id===e.categoryId);return `<div class="movement"><div class="moveinfo"><b>${esc(c?.name||"Categoria eliminata")}</b><small>${esc(e.description||"Spesa")} · ${new Date(e.date+"T12:00:00").toLocaleDateString("it-IT")}</small></div><div class="moveamount">${euro(e.amount)}</div><button class="delete" data-del="${e.id}" aria-label="Elimina">✕</button></div>`}).join(""):'<div class="empty">Nessuna spesa registrata in questo mese.</div>';
renderAnalysis(expenses);
}

function normalizeDescription(value){
  const clean=String(value||"").trim().replace(/\s+/g," ");
  return clean ? clean.toLocaleLowerCase("it-IT") : "__senza_descrizione__";
}
function descriptionLabel(key,items){
  if(key==="__senza_descrizione__") return "Senza descrizione";
  const original=items.find(e=>String(e.description||"").trim())?.description?.trim()||key;
  return original.charAt(0).toLocaleUpperCase("it-IT")+original.slice(1);
}
const chartColors=["#39d49a","#61a8ff","#f4bc55","#bb91ff","#ff7885","#52d1cf","#ff9f61","#9ca9bb","#d5df69","#e18bc5"];
function chartPath(cx,cy,r,start,end){
  const point=a=>[cx+r*Math.cos(a),cy+r*Math.sin(a)];
  const p1=point(start),p2=point(end);
  const large=end-start>Math.PI?1:0;
  return `M ${cx} ${cy} L ${p1[0]} ${p1[1]} A ${r} ${r} 0 ${large} 1 ${p2[0]} ${p2[1]} Z`;
}
function makeDonut(items,level){
  const total=items.reduce((s,x)=>s+x.amount,0);
  if(!total) return '<div class="empty">Non ci sono spese da analizzare in questo periodo.</div>';
  let angle=-Math.PI/2;
  const paths=items.map((item,i)=>{
    const sweep=item.amount/total*Math.PI*2;
    const start=angle,end=angle+sweep;angle=end;
    const path=sweep>Math.PI*2-0.00001
      ? `<circle cx="110" cy="110" r="82" fill="${chartColors[i%chartColors.length]}" data-chart-index="${i}" tabindex="0" role="button" aria-label="${esc(item.label)}: ${euro(item.amount)}"/>`
      : `<path d="${chartPath(110,110,82,start,end)}" fill="${chartColors[i%chartColors.length]}" stroke="#141f30" stroke-width="2" data-chart-index="${i}" tabindex="0" role="button" aria-label="${esc(item.label)}: ${euro(item.amount)}"/>`;
    return path;
  }).join("");
  const accessible=items.map((item,i)=>`<button class="legend-item" data-chart-index="${i}"><i style="--swatch:${chartColors[i%chartColors.length]}"></i><span>${esc(item.label)}</span><b>${euro(item.amount)}</b><small>${(item.amount/total*100).toFixed(1)}%</small></button>`).join("");
  return `<div class="donut-wrap"><svg class="donut" viewBox="0 0 220 220" role="group" aria-label="Grafico a torta interattivo">${paths}<circle cx="110" cy="110" r="52" fill="#141f30"/><text x="110" y="104" text-anchor="middle" class="donut-caption">TOTALE</text><text x="110" y="125" text-anchor="middle" class="donut-total">${euro(total)}</text></svg></div><div class="chart-legend">${accessible}</div>`;
}
function renderAnalysis(expenses){
  const host=$("expenseChart"),details=$("analysisDetails"),back=$("analysisBack");
  const period=$("month").value;
  if(period){const [y,m]=period.split("-").map(Number);const start=new Date(Date.UTC(y,m-1,10));const end=new Date(Date.UTC(y,m,9));$("analysisPeriod").textContent=`Periodo: 10/${String(m).padStart(2,"0")}/${y} – 09/${String(end.getUTCMonth()+1).padStart(2,"0")}/${end.getUTCFullYear()}`;}else $("analysisPeriod").textContent="Periodo non selezionato";
  details.hidden=true;details.innerHTML="";
  if(chartCategoryId){
    const category=data.categories.find(c=>c.id===chartCategoryId);
    const categoryExpenses=expenses.filter(e=>e.categoryId===chartCategoryId);
    if(!category || !categoryExpenses.length){chartCategoryId=null;chartDescriptionKey=null;renderAnalysis(expenses);return}
    const groups=new Map();
    categoryExpenses.forEach(e=>{
      const key=normalizeDescription(e.description);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(e);
    });
    const items=[...groups.entries()].map(([key,rows])=>({key,label:descriptionLabel(key,rows),amount:rows.reduce((s,e)=>s+e.amount,0),rows}));
    back.hidden=false;
    if(chartDescriptionKey){
      const selected=items.find(x=>x.key===chartDescriptionKey);
      if(!selected){chartDescriptionKey=null;renderAnalysis(expenses);return}
      host.innerHTML=`<div class="drill-heading"><span class="drill-kicker">${esc(category.name)}</span><h3>${esc(selected.label)}</h3><strong>${euro(selected.amount)}</strong></div>`;
      details.hidden=false;
      details.innerHTML=`<div class="detail-title">Singole spese <span>${selected.rows.length}</span></div>`+
        selected.rows.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id).map(e=>`<div class="detail-row"><div><b>${esc(e.description||"Spesa senza descrizione")}</b><small>${new Date(e.date+"T12:00:00").toLocaleDateString("it-IT")}</small></div><strong>${euro(e.amount)}</strong></div>`).join("");
    }else{
      host.innerHTML=`<div class="drill-heading"><span class="drill-kicker">${esc(category.name)}</span><h3>Suddivisione per descrizione</h3></div>`+makeDonut(items,"description");
    }
  }else{
    back.hidden=true;
    const totals=data.categories.map(c=>({key:c.id,label:c.name,amount:expenses.filter(e=>e.categoryId===c.id).reduce((s,e)=>s+e.amount,0)})).filter(x=>x.amount>0);
    host.innerHTML=totals.length?makeDonut(totals,"category"):'<div class="empty">Registra alcune spese per visualizzare il grafico.</div>';
  }
}
$("expenseChart").addEventListener("click",e=>{
  const target=e.target.closest("[data-chart-index]");
  if(!target)return;
  const index=Number(target.dataset.chartIndex);
  if(chartCategoryId){
    const rows=monthExpenses().filter(x=>x.categoryId===chartCategoryId);
    const groups=new Map();
    rows.forEach(x=>{const key=normalizeDescription(x.description);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(x)});
    const items=[...groups.entries()].map(([key,arr])=>({key,amount:arr.reduce((s,x)=>s+x.amount,0)}));
    if(items[index])chartDescriptionKey=items[index].key;
  }else{
    const totals=data.categories.map(c=>({key:c.id,amount:monthExpenses().filter(e=>e.categoryId===c.id).reduce((s,e)=>s+e.amount,0)})).filter(x=>x.amount>0);
    if(totals[index])chartCategoryId=totals[index].key;
  }
  render();
});
$("analysisBack").addEventListener("click",()=>{
  if(chartDescriptionKey)chartDescriptionKey=null;
  else chartCategoryId=null;
  render();
});

function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("expenseForm").addEventListener("submit",e=>{e.preventDefault();const amount=Number($("amount").value),date=$("date").value;if(!(amount>0)||!date)return;data.expenses.push({id:Date.now(),categoryId:$("expenseCategory").value,amount,date,description:$("description").value.trim()});persist();$("amount").value="";$("description").value="";$("month").value=periodKey(date);render()});
$("month").addEventListener("change",()=>{chartCategoryId=null;chartDescriptionKey=null;render()});
$("addCategory").onclick=()=>openCategory();
function openCategory(c){editing=c?.id||null;$("dialogTitle").textContent=c?"Modifica categoria":"Nuova categoria";$("catName").value=c?.name||"";$("catLimit").value=c?.limit??"";$("categoryDialog").showModal()}
$("categoryForm").addEventListener("submit",e=>{if(e.submitter?.value==="cancel")return;e.preventDefault();const name=$("catName").value.trim(),limit=Number($("catLimit").value);if(!name||!Number.isFinite(limit)||limit<0)return;if(data.categories.some(c=>c.name.toLowerCase()===name.toLowerCase()&&c.id!==editing)){alert("Esiste già una categoria con questo nome.");return}if(editing){Object.assign(data.categories.find(c=>c.id===editing),{name,limit})}else data.categories.push({id:"c"+Date.now(),name,limit});persist();$("categoryDialog").close();render()});
$("categories").addEventListener("click",e=>{const edit=e.target.dataset.edit,del=e.target.dataset.delcat;if(edit){const c=data.categories.find(c=>c.id===edit);openCategory(c)}if(del){const c=data.categories.find(c=>c.id===del);if(confirm(`Eliminare "${c.name}"? Le spese già registrate resteranno nello storico.`)){data.categories=data.categories.filter(c=>c.id!==del);persist();render()}}});
$("movements").addEventListener("click",e=>{const id=Number(e.target.dataset.del);if(id&&confirm("Eliminare questa spesa?")){data.expenses=data.expenses.filter(x=>x.id!==id);persist();render()}});
$("clearMonth").onclick=()=>{const ids=new Set(monthExpenses().map(e=>e.id));if(ids.size&&confirm("Eliminare tutte le spese del mese selezionato?")){data.expenses=data.expenses.filter(e=>!ids.has(e.id));persist();render()}};
$("exportBtn").onclick=()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="my-budget-backup.json";a.click();URL.revokeObjectURL(url)};
$("importFile").onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(!Array.isArray(d.categories)||!Array.isArray(d.expenses))throw Error();data=d;persist();render()}catch{alert("File di backup non valido.")}};
$("exportBtn").addEventListener("contextmenu",e=>{e.preventDefault();if(confirm("Vuoi importare un backup?"))$("importFile").click()});
render();