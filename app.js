const $=id=>document.getElementById(id), KEY="my-budget-v1";
const today=new Date(), monthKey=d=>d.slice(0,7), periodKey=d=>{const [y,m,day]=d.split("-").map(Number);const date=new Date(Date.UTC(y,m-1,1));if(day<=9)date.setUTCMonth(date.getUTCMonth()-1);return date.toISOString().slice(0,7)}, euro=n=>new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR"}).format(n);
let chartCategoryId=null, chartDescriptionKey=null, selectedHistoryMonth=null;
let data={categories:[{id:"c1",name:"Benzina",limit:300},{id:"c2",name:"Spesa",limit:350},{id:"c3",name:"Uscite",limit:150},{id:"c4",name:"Bollette",limit:200},{id:"c5",name:"Altro",limit:100}],expenses:[],savings:[],incomes:[]},editing=null,editingExpenseId=null;
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved?.categories&&saved?.expenses)data={...saved,savings:Array.isArray(saved.savings)?saved.savings:[],incomes:Array.isArray(saved.incomes)?saved.incomes:[],openingBalance:Number(saved.openingBalance)||0,includeSavingsInBalance:Boolean(saved.includeSavingsInBalance)}}catch{}
$("month").value=periodKey(today.toISOString().slice(0,10));$("date").value=today.toISOString().slice(0,10);
if(!Array.isArray(data.savings))data.savings=[];
if(!Array.isArray(data.incomes))data.incomes=[];
if(!Number.isFinite(Number(data.openingBalance)))data.openingBalance=0;
if(typeof data.includeSavingsInBalance!=="boolean")data.includeSavingsInBalance=false;
$("includeSavingsInBalance").checked=data.includeSavingsInBalance;
$("openingBalanceInput").value=Number(data.openingBalance).toFixed(2);
$("incomeDate").value=today.toISOString().slice(0,10);
const persist=()=>localStorage.setItem(KEY,JSON.stringify(data));
const current=()=>$("month").value;
const monthExpenses=()=>data.expenses.filter(e=>periodKey(e.date)===current());
const spent=id=>monthExpenses().filter(e=>e.categoryId===id).reduce((s,e)=>s+e.amount,0);

function addPeriod(key,delta){
  const [year,month]=key.split("-").map(Number);
  const date=new Date(Date.UTC(year,month-1+delta,1));
  return date.toISOString().slice(0,7);
}
function periodFlow(key){
  const income=data.incomes.filter(x=>periodKey(x.date)===key).reduce((s,x)=>s+Number(x.amount||0),0);
  const expenses=data.expenses.filter(x=>periodKey(x.date)===key).reduce((s,x)=>s+Number(x.amount||0),0);
  return {income,expenses,net:income-expenses};
}
function firstRecordedPeriod(){
  const keys=[...data.incomes.map(x=>periodKey(x.date)),...data.expenses.map(x=>periodKey(x.date))].sort();
  return keys[0]||current();
}
function savingsTotalThrough(key){
  return (data.savings||[]).filter(s=>s.period<=key).reduce((sum,s)=>sum+Number(s.amount||0),0);
}
function accountBalanceAtEnd(key){
  const first=firstRecordedPeriod();
  if(key<first)return Number(data.openingBalance||0)+(data.includeSavingsInBalance?savingsTotalThrough(key):0);
  let balance=Number(data.openingBalance||0);
  const keys=new Set([...data.incomes.map(x=>periodKey(x.date)),...data.expenses.map(x=>periodKey(x.date))]);
  for(const period of [...keys].filter(k=>k>=first&&k<=key).sort()){
    const flow=periodFlow(period);
    balance+=flow.net;
  }
  if(data.includeSavingsInBalance)balance+=savingsTotalThrough(key);
  return balance;
}
function accountBalanceAtStart(key){
  return accountBalanceAtEnd(addPeriod(key,-1));
}
function renderAccountBalance(){
  const key=current(),flow=periodFlow(key);
  const start=accountBalanceAtStart(key),periodSaving=data.includeSavingsInBalance?Number(savingsForPeriod(key)?.amount||0):0,end=start+flow.net+periodSaving;
  $("accountBalance").textContent=euro(end);
  $("accountBalance").style.color=end<0?"var(--red)":"var(--green)";
  $("accountOpening").textContent=euro(start);
  const periodChange=flow.net+periodSaving;
  $("accountMovement").textContent=(periodChange>0?"+ ":"")+euro(periodChange);
  $("accountMovement").style.color=periodChange<0?"var(--red)":"var(--green)";
  $("accountBalanceNote").textContent=`Saldo cumulato fino a ${periodLabel(key)} · ${data.includeSavingsInBalance?"incl. accantonamenti":"solo entrate e spese"}`;
}

function render(){const expenses=monthExpenses(),total=expenses.reduce((s,e)=>s+e.amount,0),budget=data.categories.reduce((s,c)=>s+c.limit,0),income=data.incomes.filter(x=>periodKey(x.date)===current()).reduce((s,x)=>s+Number(x.amount),0),budgetScenario=income-budget,currentSavings=income-total;
$("spent").textContent=euro(total);$("incomeTotal").textContent=euro(income);$("budget").textContent=euro(budget);
$("budgetScenario").textContent=euro(budgetScenario);$("budgetScenario").style.color=budgetScenario<0?"var(--red)":"var(--green)";
$("currentSavings").textContent=euro(currentSavings);$("currentSavings").style.color=currentSavings<0?"var(--red)":"var(--green)";
renderAccountBalance();
const pct=budget?total/budget*100:0;$("overallBar").style.width=Math.min(100,Math.max(0,pct))+"%";$("overallBar").style.background=pct>100?"var(--red)":pct>=80?"var(--yellow)":"var(--green)";$("overallPct").textContent=pct.toFixed(0)+"% del budget utilizzato";
$("categories").innerHTML=data.categories.map(c=>{const s=spent(c.id),p=c.limit?s/c.limit*100:(s?101:0),state=p>100?"over":p>=80?"warn":"";return `<article class="category"><div class="cathead"><div><div class="catname">${esc(c.name)}</div><div class="catnumbers">${euro(s)} spesi su ${euro(c.limit)}</div></div><span class="pill ${state}">${c.limit?p.toFixed(0):s?"—":"0"}%</span></div><div class="catbar"><i class="${state}" style="width:${Math.min(100,p)}%"></i></div><div class="catfoot"><span>${s>c.limit?"Hai superato di "+euro(s-c.limit):"Disponibili "+euro(c.limit-s)}</span><div class="actions"><button data-edit="${c.id}">Modifica</button><button data-delcat="${c.id}">Elimina</button></div></div></article>`}).join("");
$("expenseCategory").innerHTML=data.categories.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join("");
$("movements").innerHTML=expenses.length?expenses.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id).map(e=>{const c=data.categories.find(x=>x.id===e.categoryId);return `<div class="movement"><div class="moveinfo"><b>${esc(c?.name||"Categoria eliminata")}</b><small>${esc(e.description||"Spesa")} · ${new Date(e.date+"T12:00:00").toLocaleDateString("it-IT")}</small></div><div class="moveamount">${euro(e.amount)}</div><button class="edit-movement" data-edit-expense="${e.id}" aria-label="Modifica descrizione">Modifica</button><button class="delete" data-del="${e.id}" aria-label="Elimina">✕</button></div>`}).join(""):'<div class="empty">Nessuna spesa registrata in questo mese.</div>';
renderAnalysis(expenses);
renderIncome();
renderAI();
renderHistory();
renderSavings();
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


function periodLabel(key){
  const [y,m]=key.split("-").map(Number);
  return new Date(y,m-1,1).toLocaleDateString("it-IT",{month:"long",year:"numeric"});
}
function allPeriodsForYear(year){
  return Array.from({length:12},(_,i)=>`${year}-${String(i+1).padStart(2,"0")}`);
}
function expensesForPeriod(key){
  return data.expenses.filter(e=>periodKey(e.date)===key);
}
function periodSpent(key){
  return expensesForPeriod(key).reduce((sum,e)=>sum+Number(e.amount||0),0);
}
function savingsForPeriod(key){
  return data.savings.find(s=>s.period===key);
}

function renderSpendingTrend(year,keys,totals){
  const recorded=keys.map((key,i)=>({key,amount:totals[i],count:expensesForPeriod(key).length})).filter(x=>x.count>0);
  const average=recorded.length?recorded.reduce((s,x)=>s+x.amount,0)/recorded.length:0;
  const max=Math.max(1,...totals,average)*1.18;
  const W=360,H=210,left=12,right=10,top=18,bottom=36;
  const plotH=H-top-bottom,plotW=W-left-right,step=plotW/12,barW=Math.min(18,step*.62);
  const y=value=>top+plotH-(value/max)*plotH;
  const avgY=y(average);
  const bars=keys.map((key,i)=>{
    const value=totals[i],x=left+i*step+(step-barW)/2,barY=y(value),height=Math.max(0,top+plotH-barY);
    const isRecorded=expensesForPeriod(key).length>0;
    const isSelected=selectedHistoryMonth===key;
    const fill=isSelected?"#78F0C0":(value>average&&isRecorded?"#F4BC55":"#35CFA0");
    return `<g class="trend-bar ${isSelected?"selected":""}" data-trend-month="${key}" tabindex="${isRecorded?0:-1}" role="${isRecorded?"button":"img"}" aria-label="${periodLabel(key)}: ${euro(value)}">
      <rect x="${x-3}" y="${top}" width="${barW+6}" height="${plotH}" rx="5" fill="transparent"/>
      <rect x="${x}" y="${barY}" width="${barW}" height="${height}" rx="5" fill="${isRecorded?fill:"#26364B"}" opacity="${isRecorded?1:.6}"/>
      <text x="${x+barW/2}" y="${H-12}" text-anchor="middle" class="trend-month-label">${key.slice(5,7)}</text>
      ${isSelected?`<text x="${x+barW/2}" y="${Math.max(12,barY-7)}" text-anchor="middle" class="trend-selected-value">${Math.round(value)}</text>`:""}
    </g>`;
  }).join("");
  const avgLine=recorded.length?`<line x1="${left}" y1="${avgY}" x2="${W-right}" y2="${avgY}" class="trend-average-line"/><rect x="${W-100}" y="${Math.max(2,avgY-17)}" width="88" height="15" rx="6" class="trend-average-label-bg"/><text x="${W-56}" y="${Math.max(13,avgY-6)}" text-anchor="middle" class="trend-average-label">MEDIA ${Math.round(average)}</text>`:"";
  $("spendingTrend").innerHTML=`
    <div class="trend-title">Andamento delle spese mensili · ${year}</div>
    <div class="trend-legend"><span><i class="legend-dot green"></i>Mese sotto media</span><span><i class="legend-dot amber"></i>Mese sopra media</span><span><i class="legend-line"></i>Media</span></div>
    <svg class="annual-trend-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="Grafico interattivo delle spese mensili">
      <line x1="${left}" y1="${top+plotH}" x2="${W-right}" y2="${top+plotH}" class="trend-axis"/>
      ${avgLine}${bars}
    </svg>
    <div class="trend-average-caption">${recorded.length?`Media: <b>${euro(average)}</b> · calcolata sui ${recorded.length} ${recorded.length===1?"mesi":"mesi"} con spese registrate.`:"Registra le spese per calcolare la media mensile."}</div>`;
  const selected=recorded.find(x=>x.key===selectedHistoryMonth);
  if(selected){
    const diff=selected.amount-average;
    const percent=average?diff/average*100:0;
    $("spendingTrendDetails").innerHTML=`<div class="trend-detail-card"><div><small>${periodLabel(selected.key)} · ${selected.count} ${selected.count===1?"spesa":"spese"}</small><strong>${euro(selected.amount)}</strong></div><div class="trend-detail-diff ${diff>0?"negative":"positive"}"><small>${diff>0?"Sopra":"Sotto"} la media</small><b>${diff===0?"In linea":(diff>0?"+":"")+euro(diff)}</b><small>${diff===0?"0":(diff>0?"+":"")+percent.toFixed(1)+"%"}</small></div></div>`;
  }else{
    $("spendingTrendDetails").innerHTML='<div class="trend-hint">Tocca una barra per vedere l’importo esatto del mese e il confronto con la media.</div>';
  }
}

function renderHistory(){
  const yearSelect=$("historyYear");
  const firstYear=Number(firstRecordedPeriod().slice(0,4));
  const lastYear=today.getFullYear()+10;
  const years=[];
  for(let y=firstYear;y<=lastYear;y++)years.push(String(y));
  const sorted=years.sort((a,b)=>b.localeCompare(a));
  const previous=yearSelect.value;
  yearSelect.innerHTML=sorted.map(y=>`<option value="${y}">${y}</option>`).join("");
  yearSelect.value=sorted.includes(previous)?previous:String(today.getFullYear());
  const year=yearSelect.value;
  const keys=allPeriodsForYear(year);
  const totals=keys.map(k=>periodSpent(k));
  const yearTotal=totals.reduce((a,b)=>a+b,0);
  const yearIncome=keys.reduce((sum,k)=>sum+periodFlow(k).income,0);
  const yearClosingBalance=accountBalanceAtEnd(`${year}-12`);
  const recordedSavings=keys.map(k=>savingsForPeriod(k)).filter(Boolean);
  const savedTotal=recordedSavings.reduce((sum,s)=>sum+Number(s.amount||0),0);
  const average=recordedSavings.length?savedTotal/recordedSavings.length:0;
  const currentYear=today.getFullYear();
  const currentPeriod=periodKey(today.toISOString().slice(0,10));
  const missingPeriods=year===currentYear
    ? keys.filter(k=>k>=currentPeriod&&!savingsForPeriod(k)).length
    : 0;
  const projection=year<currentYear?savedTotal:(recordedSavings.length?savedTotal+average*missingPeriods:0);
  $("yearSummary").innerHTML=`
    <div class="summary-tile"><small>Entrate nell'anno</small><b>${euro(yearIncome)}</b></div>
    <div class="summary-tile"><small>Spese nell'anno</small><b>${euro(yearTotal)}</b></div>
    <div class="summary-tile"><small>Saldo conto al 31 dicembre</small><b>${euro(yearClosingBalance)}</b></div>
    <div class="summary-tile"><small>Risparmi manuali registrati</small><b>${euro(savedTotal)}</b></div>`;
  renderSpendingTrend(year,keys,totals);
  $("historyMonths").innerHTML=keys.slice().reverse().map(k=>{
    const expenseTotal=periodSpent(k), saving=savingsForPeriod(k);
    const count=expensesForPeriod(k).length;
    const flow=periodFlow(k),closing=accountBalanceAtEnd(k);
    return `<button class="history-row history-row-button account-history-row" data-open-period="${k}"><span class="history-left"><b>${periodLabel(k)}</b><small>+ ${euro(flow.income)} entrate · − ${euro(expenseTotal)} spese</small><small>Variazione: <em class="${flow.net<0?"negative":"positive"}">${flow.net>0?"+ ":""}${euro(flow.net)}</em></small></span><span class="history-saving"><small>Saldo conto a fine mese</small><b class="${closing<0?"negative":"positive"}">${euro(closing)}</b></span></button>`;
  }).join("");
}
function renderSavings(){
  const key=current(),record=savingsForPeriod(key);
  $("savingsAmount").value=record?record.amount:"";
  const year=Number($("historyYear").value||key.slice(0,4));
  const keys=allPeriodsForYear(String(year));
  const records=keys.map(k=>({key:k,record:savingsForPeriod(k)}));
  const saved=records.reduce((sum,x)=>sum+(x.record?Number(x.record.amount||0):0),0);
  const registered=records.filter(x=>x.record).length;
  const avg=registered?saved/registered:0;
  const currentYear=today.getFullYear();
  const currentPeriod=periodKey(today.toISOString().slice(0,10));
  const missing=year===currentYear?records.filter(x=>x.key>=currentPeriod&&!x.record).length:0;
  const projection=year<currentYear?saved:(registered?saved+avg*missing:0);
  $("savingsOverview").innerHTML=`
    <div class="savings-kpis">
      <div><small>Totale accantonato ${year}</small><b>${euro(saved)}</b></div>
      <div><small>Media dei mesi registrati</small><b>${registered?euro(avg):"—"}</b></div>
      <div><small>${year<currentYear?"Totale consuntivo":"Proiezione a fine anno"}</small><b>${registered?euro(projection):"—"}</b></div>
    </div>
    <div class="savings-year-list">${records.map(x=>`<div class="savings-month"><span>${periodLabel(x.key)}</span><b>${x.record?euro(x.record.amount):"Non registrato"}</b></div>`).join("")}</div>
    <p class="forecast-note">La proiezione di fine anno somma gli accantonamenti già registrati e stima i periodi ancora mancanti usando la media dei mesi registrati. I mesi senza registrazione non vengono considerati pari a zero nel calcolo della media. Per gli anni passati viene mostrato il totale effettivo.</p>`;
}
function csvCell(value){
  const s=String(value??"");
  return `"${s.replace(/"/g,'""')}"`;
}
function exportCSV(){
  const rows=[["Tipo","Data/Periodo","Categoria","Descrizione","Importo EUR"]];
  data.incomes.slice().sort((a,b)=>a.date.localeCompare(b.date)).forEach(x=>rows.push(["Entrata",x.date,"Entrata",x.description,Number(x.amount).toFixed(2)]));
  data.expenses.slice().sort((a,b)=>a.date.localeCompare(b.date)).forEach(e=>{
    const cat=data.categories.find(c=>c.id===e.categoryId)?.name||"Categoria eliminata";
    rows.push(["Spesa",e.date,cat,e.description||"",Number(e.amount).toFixed(2)]);
  });
  (data.savings||[]).slice().sort((a,b)=>a.period.localeCompare(b.period)).forEach(s=>{
    rows.push(["Accantonamento",`${s.period}-10`,"Risparmio","Risparmio mensile",Number(s.amount).toFixed(2)]);
  });
  const first=firstRecordedPeriod(),last=periodKey(today.toISOString().slice(0,10));
  for(let key=first;key<=last;key=addPeriod(key,1)){
    const flow=periodFlow(key);
    rows.push(["Riepilogo conto",key,"Saldo progressivo",`Entrate ${flow.income.toFixed(2)}; spese ${flow.expenses.toFixed(2)}; saldo finale ${accountBalanceAtEnd(key).toFixed(2)}`,flow.net.toFixed(2)]);
  }
  const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(";")).join("\r\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="mybudget-cronologia.csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}


function normalizeName(value){
  return String(value||"").toLocaleLowerCase("it-IT").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().replace(/\s+/g," ");
}
function incomeGroups(){
  const groups=new Map();
  data.incomes.forEach(x=>{
    const key=normalizeName(x.description);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(x);
  });
  return [...groups.entries()].map(([key,rows])=>{
    rows.sort((a,b)=>a.date.localeCompare(b.date));
    const intervals=[];
    for(let i=1;i<rows.length;i++){
      const days=(new Date(rows[i].date+"T12:00:00")-new Date(rows[i-1].date+"T12:00:00"))/86400000;
      intervals.push(days);
    }
    const monthly=intervals.length>0&&intervals.every(d=>d>=25&&d<=35);
    const amounts=rows.map(x=>Number(x.amount));
    const avg=amounts.reduce((a,b)=>a+b,0)/amounts.length;
    const stable=amounts.every(v=>Math.abs(v-avg)<=Math.max(10,avg*.08));
    const last=rows[rows.length-1];
    const next=new Date(last.date+"T12:00:00");
    next.setDate(next.getDate()+30);
    return {key,label:last.description,rows,average:avg,monthly:monthly&&stable,nextDate:next.toISOString().slice(0,10)};
  });
}
function localFinancialPeriods(){
  const keys=[...new Set([...data.expenses.map(x=>periodKey(x.date)),...data.incomes.map(x=>periodKey(x.date))])].sort();
  return keys.map(key=>{
    const inc=data.incomes.filter(x=>periodKey(x.date)===key).reduce((s,x)=>s+Number(x.amount),0);
    const exp=data.expenses.filter(x=>periodKey(x.date)===key).reduce((s,x)=>s+Number(x.amount),0);
    return {key,inc,exp,net:inc-exp};
  });
}
function renderIncome(){
  const key=current();
  const items=data.incomes.filter(x=>periodKey(x.date)===key).sort((a,b)=>b.date.localeCompare(a.date));
  const total=items.reduce((s,x)=>s+Number(x.amount),0);
  $("incomeSummary").innerHTML=`<div><small>Entrate registrate nel periodo</small><strong>+ ${euro(total)}</strong></div><span>${items.length} ${items.length===1?"entrata":"entrate"}</span>`;
  $("incomeList").innerHTML=items.length?items.map(x=>`<div class="income-row"><div><b>${esc(x.description)}</b><small>${new Date(x.date+"T12:00:00").toLocaleDateString("it-IT")}</small></div><strong>+ ${euro(x.amount)}</strong><button class="delete" data-delete-income="${x.id}">✕</button></div>`).join(""):'<div class="empty">Nessuna entrata registrata in questo periodo.</div>';
  const recurring=incomeGroups().filter(x=>x.monthly);
  $("recurringIncome").innerHTML=recurring.length?`<div class="recurring-title">Ricorrenze riconosciute automaticamente</div>`+recurring.map(x=>`<div class="recurring-row"><div><b>${esc(x.label)}</b><small>Media ${euro(x.average)} · prossima attesa ${new Date(x.nextDate+"T12:00:00").toLocaleDateString("it-IT")}</small></div><span class="local-chip">Mensile</span></div>`).join(""):'<p class="forecast-note">Inserisci almeno due entrate simili, distanziate di circa un mese, per permettere al motore locale di riconoscere una ricorrenza.</p>';
}

function recurringExpenseGroups(){
  const groups=new Map();
  data.expenses.filter(e=>String(e.description||"").trim()).forEach(e=>{
    const key=e.categoryId+"|"+normalizeName(e.description);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(e);
  });
  return [...groups.entries()].map(([key,rows])=>{
    rows.sort((a,b)=>a.date.localeCompare(b.date));
    if(rows.length<2)return null;
    const gaps=[];
    for(let i=1;i<rows.length;i++){
      gaps.push((new Date(rows[i].date+"T12:00:00")-new Date(rows[i-1].date+"T12:00:00"))/86400000);
    }
    const monthly=gaps.every(d=>d>=25&&d<=35);
    const bimonthly=gaps.every(d=>d>=54&&d<=66);
    if(!monthly&&!bimonthly)return null;
    const amounts=rows.map(x=>Number(x.amount));
    const avg=amounts.reduce((a,b)=>a+b,0)/amounts.length;
    const stable=amounts.every(v=>Math.abs(v-avg)<=Math.max(5,avg*.15));
    if(!stable)return null;
    const last=rows[rows.length-1],cat=data.categories.find(c=>c.id===last.categoryId);
    const next=new Date(last.date+"T12:00:00");
    next.setDate(next.getDate()+(monthly?30:60));
    return {key,label:last.description,category:cat?.name||"Categoria",average:avg,frequency:monthly?"Mensile":"Bimestrale",nextDate:next.toISOString().slice(0,10)};
  }).filter(Boolean);
}
function getSpendingPace(){
  const key=current(),[y,m]=key.split("-").map(Number);
  const start=new Date(y,m-1,10),end=new Date(y,m,9);
  const now=new Date();
  const isCurrent=periodKey(now.toISOString().slice(0,10))===key;
  if(!isCurrent)return null;
  const totalDays=Math.round((end-start)/86400000)+1;
  const elapsed=Math.max(1,Math.min(totalDays,Math.floor((now-start)/86400000)+1));
  const spentNow=monthExpenses().reduce((s,e)=>s+Number(e.amount),0);
  return {spent:spentNow,elapsed,totalDays,projected:spentNow/elapsed*totalDays};
}

function renderAI(){
  const periods=localFinancialPeriods();
  const completed=periods.filter(p=>p.key!==current() && (p.inc>0||p.exp>0)).slice(-3);
  const recent=periods.filter(p=>p.key===current());
  const currentIncome=recent.reduce((s,p)=>s+p.inc,0);
  const currentExpenses=recent.reduce((s,p)=>s+p.exp,0);
  const currentNet=currentIncome-currentExpenses;
  const avgIncome=completed.length?completed.reduce((s,p)=>s+p.inc,0)/completed.length:currentIncome;
  const avgExpenses=completed.length?completed.reduce((s,p)=>s+p.exp,0)/completed.length:currentExpenses;
  const forecastNet=avgIncome-avgExpenses;
  const recurring=incomeGroups().filter(x=>x.monthly);
  const recurringOut=recurringExpenseGroups();
  const categorySpend=data.categories.map(c=>({name:c.name,amount:monthExpenses().filter(e=>e.categoryId===c.id).reduce((s,e)=>s+Number(e.amount),0)})).filter(x=>x.amount>0).sort((a,b)=>b.amount-a.amount);
  const unusual=[];
  data.categories.forEach(c=>{
    const past=periods.filter(p=>p.key!==current()).slice(-3);
    const history=past.map(p=>data.expenses.filter(e=>periodKey(e.date)===p.key&&e.categoryId===c.id).reduce((s,e)=>s+Number(e.amount),0)).filter(v=>v>0);
    const now=categorySpend.find(x=>x.name===c.name)?.amount||0;
    if(history.length>=2){
      const avg=history.reduce((a,b)=>a+b,0)/history.length;
      if(now>avg*1.25&&now-avg>20)unusual.push({name:c.name,now,avg});
    }
  });
  const monthlySavings=data.savings.find(s=>s.period===current());
  const totalIncome=data.incomes.filter(x=>periodKey(x.date)===current()).reduce((s,x)=>s+Number(x.amount),0);
  const totalExpenses=monthExpenses().reduce((s,x)=>s+Number(x.amount),0);
  const expectedRecurring=recurring.reduce((s,x)=>s+x.average,0);
  const incomeBasis=completed.length?avgIncome:(expectedRecurring||totalIncome);
  const expenseBasis=completed.length?avgExpenses:totalExpenses;
  const netBasis=incomeBasis-expenseBasis;
  const projection=netBasis*12;
  const top=categorySpend[0];
  const pace=getSpendingPace();
  const monthlyRecurringCost=recurringOut.filter(x=>x.frequency==="Mensile").reduce((s,x)=>s+x.average,0);
  $("aiInsights").innerHTML=`
    <div class="ai-metrics">
      <div class="ai-metric"><small>Entrate del periodo</small><b>${euro(totalIncome)}</b></div>
      <div class="ai-metric"><small>Spese del periodo</small><b>${euro(totalExpenses)}</b></div>
      <div class="ai-metric"><small>Saldo entrate − spese</small><b class="${currentNet>=0?"positive":"negative"}">${euro(currentNet)}</b></div>
    </div>
    <div class="ai-forecast"><small>Saldo mensile stimato secondo lo storico</small><strong>${(completed.length||recurring.length)?euro(netBasis):"—"}</strong><p>${completed.length?`Media degli ultimi ${completed.length} periodi finanziari completi.`:recurring.length?"Basato sulle entrate ricorrenti riconosciute e sulle spese del periodo corrente.":"Servono più entrate e spese registrate per formulare una previsione attendibile."}</p></div>
    <div class="ai-note"><b>Il tuo coach finanziario locale</b><p>${top?`La categoria con più spese in questo periodo è ${esc(top.name)} (${euro(top.amount)}).`:"Non ci sono ancora spese sufficienti da analizzare."}</p>${unusual.map(x=>`<p class="ai-alert">Spesa in aumento: ${esc(x.name)} è sopra la media dei periodi precedenti di ${euro(x.now-x.avg)}.</p>`).join("")}${recurring.length?`<p>Entrate ricorrenti riconosciute: ${recurring.length}, per una media mensile di ${euro(expectedRecurring)}.</p>`:""}${recurringOut.length?`<p>Ho individuato ${recurringOut.length} possibili spese ricorrenti (${euro(monthlyRecurringCost)} al mese per quelle mensili).</p>`:""}${pace?`<p>Al ritmo attuale potresti chiudere questo periodo con circa ${euro(pace.projected)} di spese, dopo ${pace.elapsed} giorni su ${pace.totalDays}.</p>`:""}</div>
    ${recurringOut.length?`<div class="ai-recurring-list"><b>Possibili spese ricorrenti</b>${recurringOut.map(x=>`<div><span>${esc(x.label)} <small>· ${esc(x.category)} · ${x.frequency.toLowerCase()}</small></span><strong>${euro(x.average)}</strong></div>`).join("")}</div>`:""}
    <div class="forecast-note">Analisi deterministica eseguita sul dispositivo: riconoscimento di ricorrenze, confronti storici e proiezioni statistiche. Le ricorrenze sono ipotesi da verificare, non addebiti futuri confermati. Le previsioni migliorano con più mesi di dati completi.</div>`;
}

function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

$("incomeForm").addEventListener("submit",e=>{
  e.preventDefault();
  const amount=Number($("incomeAmount").value),date=$("incomeDate").value,description=$("incomeDescription").value.trim();
  if(!(amount>0)||!date||!description)return;
  data.incomes.push({id:Date.now(),amount,date,description});
  persist();$("incomeAmount").value="";$("incomeDescription").value="";
  $("month").value=periodKey(date);render();
});
$("incomeList").addEventListener("click",e=>{
  const id=Number(e.target.dataset.deleteIncome);
  if(id&&confirm("Eliminare questa entrata?")){data.incomes=data.incomes.filter(x=>x.id!==id);persist();render()}
});

$("expenseForm").addEventListener("submit",e=>{e.preventDefault();const amount=Number($("amount").value),date=$("date").value;if(!(amount>0)||!date)return;data.expenses.push({id:Date.now(),categoryId:$("expenseCategory").value,amount,date,description:$("description").value.trim()});persist();$("amount").value="";$("description").value="";$("month").value=periodKey(date);render()});
$("month").addEventListener("change",()=>{chartCategoryId=null;chartDescriptionKey=null;render()});
$("addCategory").onclick=()=>openCategory();
function openCategory(c){editing=c?.id||null;$("dialogTitle").textContent=c?"Modifica categoria":"Nuova categoria";$("catName").value=c?.name||"";$("catLimit").value=c?.limit??"";$("categoryDialog").showModal()}
$("categoryForm").addEventListener("submit",e=>{if(e.submitter?.value==="cancel")return;e.preventDefault();const name=$("catName").value.trim(),limit=Number($("catLimit").value);if(!name||!Number.isFinite(limit)||limit<0)return;if(data.categories.some(c=>c.name.toLowerCase()===name.toLowerCase()&&c.id!==editing)){alert("Esiste già una categoria con questo nome.");return}if(editing){Object.assign(data.categories.find(c=>c.id===editing),{name,limit})}else data.categories.push({id:"c"+Date.now(),name,limit});persist();$("categoryDialog").close();render()});
$("categories").addEventListener("click",e=>{const edit=e.target.dataset.edit,del=e.target.dataset.delcat;if(edit){const c=data.categories.find(c=>c.id===edit);openCategory(c)}if(del){const c=data.categories.find(c=>c.id===del);if(confirm(`Eliminare "${c.name}"? Le spese già registrate resteranno nello storico.`)){data.categories=data.categories.filter(c=>c.id!==del);persist();render()}}});
$("movements").addEventListener("click",e=>{
  const editId=Number(e.target.dataset.editExpense);
  if(editId){
    const expense=data.expenses.find(x=>x.id===editId);
    if(expense){
      editingExpenseId=editId;
      $("editExpenseDescription").value=expense.description||"";
      $("editExpenseDialog").showModal();
    }
    return;
  }
  const id=Number(e.target.dataset.del);
  if(id&&confirm("Eliminare questa spesa?")){data.expenses=data.expenses.filter(x=>x.id!==id);persist();render()}
});
$("editExpenseForm").addEventListener("submit",e=>{
  if(e.submitter?.value==="cancel")return;
  e.preventDefault();
  const expense=data.expenses.find(x=>x.id===editingExpenseId);
  if(expense){expense.description=$("editExpenseDescription").value.trim();persist();$("editExpenseDialog").close();render()}
});
$("historyYear").addEventListener("change",()=>{renderHistory();renderSavings()});
$("includeSavingsInBalance").addEventListener("change",e=>{
  data.includeSavingsInBalance=e.target.checked;
  persist();
  render();
});
$("saveOpeningBalance").addEventListener("click",()=>{
  const value=Number($("openingBalanceInput").value);
  if(!Number.isFinite(value))return;
  data.openingBalance=value;
  persist();
  render();
  alert("Saldo iniziale aggiornato. Tutti i saldi mensili e annuali sono stati ricalcolati.");
});
$("spendingTrend").addEventListener("click",e=>{
  const bar=e.target.closest("[data-trend-month]");
  if(!bar||!bar.getAttribute("tabindex")||bar.getAttribute("tabindex")==="-1")return;
  selectedHistoryMonth=bar.dataset.trendMonth;
  renderHistory();
});
$("spendingTrend").addEventListener("keydown",e=>{
  if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-trend-month]")){
    e.preventDefault();
    selectedHistoryMonth=e.target.dataset.trendMonth;
    renderHistory();
  }
});
$("historyMonths").addEventListener("click",e=>{
  const button=e.target.closest("[data-open-period]");
  if(!button)return;
  $("month").value=button.dataset.openPeriod;
  chartCategoryId=null;chartDescriptionKey=null;
  render();
  window.scrollTo({top:0,behavior:"smooth"});
});
$("csvBtn").addEventListener("click",exportCSV);
$("savingsForm").addEventListener("submit",e=>{
  e.preventDefault();
  const amount=Number($("savingsAmount").value),period=current();
  if(!Number.isFinite(amount)||amount<0)return;
  const existing=data.savings.find(s=>s.period===period);
  if(existing)existing.amount=amount;
  else data.savings.push({period,amount});
  persist();renderSavings();renderHistory();
});
$("clearMonth").onclick=()=>{const ids=new Set(monthExpenses().map(e=>e.id));if(ids.size&&confirm("Eliminare tutte le spese del mese selezionato?")){data.expenses=data.expenses.filter(e=>!ids.has(e.id));persist();render()}};
$("exportBtn").onclick=()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="my-budget-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$("importBtn").onclick=()=>$("importFile").click();
$("importFile").onchange=async e=>{try{const file=e.target.files?.[0];if(!file)return;const d=JSON.parse(await file.text());if(!Array.isArray(d.categories)||!Array.isArray(d.expenses))throw Error();data={...d,savings:Array.isArray(d.savings)?d.savings:[],incomes:Array.isArray(d.incomes)?d.incomes:[],includeSavingsInBalance:Boolean(d.includeSavingsInBalance)};persist();$("includeSavingsInBalance").checked=data.includeSavingsInBalance;render();alert("Backup importato correttamente.")}catch{alert("File di backup non valido.")}finally{e.target.value=""}};
$("exportBtn").addEventListener("contextmenu",e=>{e.preventDefault();if(confirm("Vuoi importare un backup?"))$("importFile").click()});
render();