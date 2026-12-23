"use strict";
/* ── positions: read legs, price them, add them up ─────────────────────────
   Used by the toolkit and by the paper book, so both price a trade the same way.
   Needs bs() from lab.js. Rate 4.5% continuous, 365-day year, no dividends, European. */
window.POS=(function(){
const RATE=0.045;
const DAY=86400000,safe=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
/* a date as a whole number of days, or NaN: 2026-01-28 or 1/28/2026, and it must exist */
const dayNo=t=>{let m=String(t).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/),y,a,b;
  if(m)[y,a,b]=[+m[1],+m[2],+m[3]];else{m=String(t).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(!m)return NaN;[a,b,y]=[+m[1],+m[2],+m[3]];}
  const d=new Date(Date.UTC(y,a-1,b));return d.getUTCMonth()===a-1&&d.getUTCDate()===b?Math.round(d.getTime()/DAY):NaN;};
const isoDay=n=>new Date(n*DAY).toISOString().slice(0,10),weekend=n=>{const k=new Date(n*DAY).getUTCDay();return k===0||k===6;};
/* one CSV line, quotes respected; commas, tabs or semicolons */
const csvCells=l=>{const o=[];let c="",q=false;for(const ch of l){if(ch==='"')q=!q;else if(!q&&(ch===","||ch==="\t"||ch===";")){o.push(c.trim());c="";}else c+=ch;}o.push(c.trim());return o;};
const numOf=t=>{const s=String(t).replace(/[$%,\s]/g,"").replace("−","-");return s===""?NaN:Number(s);};
const HEAD=["qty","type","strike","days","vol","paid"];
/* qty, type, strike, days, vol, paid. A header row may put them in any order and add others */
const readBook=txt=>{const legs=[],bad=[];let col={qty:0,type:1,strike:2,days:3,vol:4,paid:5},first=true;
  String(txt).split(/\r?\n/).forEach((l,i)=>{if(!l.trim())return;const c=csvCells(l);
    if(first){first=false;const h=c.map(x=>x.toLowerCase());if(h.includes("qty")&&h.includes("type")){col={};HEAD.forEach(k=>col[k]=h.indexOf(k));return;}}
    const at=k=>col[k]>=0&&c[col[k]]!==undefined?c[col[k]]:"",type=at("type").toLowerCase(),L={qty:numOf(at("qty")),type,paid:numOf(at("paid"))};
    if(type==="total")return;
    if(!["call","put","stock"].includes(type)||!isFinite(L.qty)||(at("paid")&&!isFinite(L.paid))){bad.push(i+1);return;}
    if(type!=="stock"){L.K=numOf(at("strike"));L.days=numOf(at("days"));L.vol=numOf(at("vol"));if(!(L.K>0)||!(L.days>=0)||!(L.vol>0)){bad.push(i+1);return;}}
    legs.push(L);});return {legs,bad};};
/* price a share and greeks for the whole line, in shares, dollars a day and dollars a point */
const legAt=(L,S,day,dv)=>{if(L.type==="stock")return {px:S,val:L.qty*S,delta:L.qty,gamma:0,theta:0,vega:0};
  const call=L.type==="call",n=L.qty*100,T=(L.days-day)/365;if(T<=0){const px=Math.max(0,call?S-L.K:L.K-S);return {px,val:n*px,delta:px>0?(call?n:-n):0,gamma:0,theta:0,vega:0};}
  const g=bs(S,L.K,T,Math.max(0.01,L.vol/100+dv),RATE,0,call);return {px:g.price,val:n*g.price,delta:n*g.delta,gamma:n*g.gamma,theta:n*g.theta/365,vega:n*g.vega/100};};
/* the vol, in points, at which the model price is px. NaN when no vol between 1 and 500 gives it */
const volFor=(type,S,K,days,px)=>{if(!(S>0&&K>0&&days>0&&px>0))return NaN;const f=v=>bs(S,K,days/365,v,RATE,0,type==="call").price-px;let a=0.01,b=5;if(f(a)>0||f(b)<0)return NaN;
  for(let i=0;i<60;i++){const m=(a+b)/2;if(f(m)>0)b=m;else a=m;}return 50*(a+b);};
/* a leg from its quote: the vol of the middle, the side you would trade at, and what crossing costs a share */
const fromQuote=(side,type,S,K,days,bid,ask)=>{if(!(bid>=0&&ask>0&&ask>=bid))return {err:"The ask should be above the bid."};const mid=(bid+ask)/2,vol=volFor(type,S,K,days,mid);
  if(!isFinite(vol)){const floor=type==="call"?S-K*Math.exp(-RATE*days/365):K*Math.exp(-RATE*days/365)-S;return {mid,err:mid<=floor+0.02?"The middle is not above what the option is worth with no movement at all. The stock price may be old, or a dividend is coming.":"No vol gives this price. Check the strike, the days and the stock price."};}
  return {mid,vol,paid:side<0?bid:ask,half:(ask-bid)/2};};
/* the shift of every vol, as a decimal, at which the options are worth val dollars; the one nearest to near when there are two. NaN when none does it */
const shiftFor=(legs,S,day,val,near)=>{const L=legs.filter(l=>l.type!=="stock"),lo=0.011-Math.min(...L.map(l=>l.vol/100)),f=x=>L.reduce((s,l)=>s+legAt(l,S,day,x).val,0)-val;if(!L.length||!(S>0)||!isFinite(val))return NaN;
  let best=NaN,a=lo,fa=f(a);for(let i=1;i<=240;i++){const b=lo+2.4*i/240,fb=f(b);if(fa===0||fa*fb<0){let u=a,w=b,fu=fa;for(let k=0;k<50;k++){const m=(u+w)/2,fm=f(m);if(fm*fu>0){u=m;fu=fm;}else w=m;}const r=(u+w)/2;if(!(Math.abs(best-near)<=Math.abs(r-near)))best=r;}a=b;fa=fb;}return best;};
const paidOf=(L,S0)=>isFinite(L.paid)?L.paid:legAt(L,S0,0,0).px;
const bookAt=(legs,S,day,dv,S0)=>{const t={val:0,delta:0,gamma:0,theta:0,vega:0,pl:0};const rows=legs.map(L=>{const g=legAt(L,S,day,dv);g.pl=g.val-paidOf(L,S0)*L.qty*(L.type==="stock"?1:100);Object.keys(t).forEach(k=>t[k]+=g[k]);return g;});return {rows,t};};
const bookCSV=(legs,s)=>{const f=(x,d)=>String(+x.toFixed(d)),b=bookAt(legs,s.S,s.day,s.dv,s.S0);
  return [HEAD.concat("value","delta","gamma","theta","vega","pnl").join(",")].concat(legs.map((L,i)=>{const g=b.rows[i],o=L.type!=="stock";return [L.qty,L.type,o?L.K:"",o?L.days:"",o?L.vol:"",f(paidOf(L,s.S0),4),f(g.val,2),f(g.delta,2),f(g.gamma,3),f(g.theta,2),f(g.vega,2),f(g.pl,2)].join(",");})).join("\n")+"\n";};

/* what the whole position is worth per dollar of stock, far above every strike: below zero means no limit to the loss */
const slopeUp=legs=>legs.reduce((s,L)=>s+(L.type==="stock"?L.qty:L.type==="call"?100*L.qty:0),0);
/* the worst P&L over every stock price, today and at the first expiry. −Infinity if a rise can cost anything */
const worst=(legs,S0)=>{if(slopeUp(legs)<-1e-9)return {pl:-Infinity,S:Infinity};
  const op=legs.filter(L=>L.type!=="stock"),first=op.length?Math.min(...op.map(L=>L.days)):0,top=Math.max(S0,...op.map(L=>L.K))*3,xs=op.map(L=>L.K);for(let i=0;i<=600;i++)xs.push(Math.max(1e-6,top*i/600));
  let b={pl:Infinity,S:0};[0,first].forEach(t=>xs.forEach(S=>{const pl=bookAt(legs,S,t,0,S0).t.pl;if(pl<b.pl-1e-9)b={pl,S};}));return b;};
/* the chance of a profit at the first expiry, if the stock moves as v says: lognormal, drift at the rate */
const winOdds=(legs,S0,v,cost)=>{const op=legs.filter(L=>L.type!=="stock");if(!op.length)return NaN;const d=Math.min(...op.map(L=>L.days)),w=v*Math.sqrt(d/365);if(!(w>0))return NaN;
  const cdf=S=>ncdf((Math.log(S/S0)-RATE*d/365+w*w/2)/w);let p=0;const N=1600,a=Math.log(S0)-6*w,h=12*w/N;
  for(let i=0;i<N;i++){const x0=Math.exp(a+i*h),x1=Math.exp(a+(i+1)*h);if(bookAt(legs,Math.exp(a+(i+0.5)*h),d,0,S0).t.pl>(cost||0))p+=cdf(x1)-cdf(x0);}return p;};
/* one interval of a trade, split by the greeks it opened with; other is the rest, so the five add up exactly */
const split=(legs,S0,a,b)=>{const g=bookAt(legs,a.S,a.day,a.dv,S0).t,pl=bookAt(legs,b.S,b.day,b.dv,S0).t.pl-g.pl,dS=b.S-a.S,o={delta:g.delta*dS,gamma:0.5*g.gamma*dS*dS,theta:g.theta*(b.day-a.day),vega:g.vega*100*(b.dv-a.dv)};
  o.other=pl-o.delta-o.gamma-o.theta-o.vega;o.total=pl;return o;};
/* ── the leg form ──────────────────────────────────────────────────────────
   One row of fields a leg. The text box ta keeps the same legs as lines, for pasting and for files, and either
   side can be edited. base() gives the opening day: with it a row asks for an expiration date, without it for days left. */
const editor=(host,ta,onChange,base,spot)=>{
  let rows=[];const blank=(type,K)=>({side:"1",qty:type==="stock"?"100":"1",type,K:K||"",days:"30",vol:"30",paid:""});
  const toDate=d=>base&&isFinite(base())&&/^\d+$/.test(d)?isoDay(base()+ +d):"",attr=(n,i,v,x)=>`<input class="lg" data-k="${n}" data-i="${i}" value="${safe(v)}" autocomplete="off" ${x||'inputmode="decimal"'}>`;
  const cell=(t,h,c)=>`<label class="lc${c||""}"><span>${t}</span>${h}</label>`,opt=(v,t,on)=>`<option value="${v}"${v===on?" selected":""}>${t}</option>`;
  const paint=()=>{host.innerHTML=rows.map((r,i)=>{const st=r.type==="stock";return `<div class="legrow" role="group" aria-label="Leg ${i+1}">`+
    cell("Side",`<select class="lg" data-k="side" data-i="${i}">${opt("1","Buy",r.side)}${opt("-1","Sell",r.side)}</select>`)+cell(st?"Shares":"Contracts",attr("qty",i,r.qty))+
    cell("Type",`<select class="lg" data-k="type" data-i="${i}">${opt("call","Call",r.type)}${opt("put","Put",r.type)}${opt("stock","Stock",r.type)}</select>`)+
    (st?'<span class="lc gone"></span><span class="lc gone"></span><span class="lc gone"></span>':cell("Strike",attr("K",i,r.K))+(base?cell("Expires",attr("exp",i,r.exp!==undefined?r.exp:toDate(r.days),'type="date"')," xp"):cell("Days left",attr("days",i,r.days)))+cell("Vol, %",attr("vol",i,r.vol)))+
    cell("Price paid",attr("paid",i,r.paid,'inputmode="decimal" placeholder="model"'))+(st||!spot?"":r.q?`<div class="legq">`+cell("Bid",attr("bid",i,r.bid))+cell("Ask",attr("ask",i,r.ask))+`<p data-say="${i}">${safe(r.say||HINT)}</p></div>`:`<button type="button" class="legb" data-q="${i}">I have a bid and an ask</button>`)+`<button type="button" class="legx" data-x="${i}" aria-label="Remove leg ${i+1}">&times;</button></div>`;}).join("")+
    '<div class="btnrow legadd"><button type="button" class="act ghost" data-add="call">+ call</button><button type="button" class="act ghost" data-add="put">+ put</button><button type="button" class="act ghost" data-add="stock">+ stock</button></div>';};
  /* a row with a bid and an ask takes its vol and its price from them, again whenever the stock, strike or date moves */
  const HINT="Type both. The page finds the vol and fills you on the far side of the spread.";
  const take=i=>{const r=rows[i];if(!r||!r.q||r.type==="stock")return;const b=numOf(r.bid),a=numOf(r.ask),d=base&&r.exp!==undefined?dayNo(r.exp)-base():numOf(r.days);let say=HINT;
    if(isFinite(b)&&isFinite(a)){const Q=fromQuote(+r.side,r.type,spot(),numOf(r.K),d,b,a);
      if(Q.err)say=Q.err;else{r.vol=Q.vol.toFixed(2);r.paid=String(Q.paid);["vol","paid"].forEach(k=>{const el=host.querySelector(`[data-k="${k}"][data-i="${i}"]`);if(el)el.value=r[k];});const n=numOf(r.qty)||1;
        say="Middle $"+Q.mid.toFixed(3).replace(/0$/,"")+", vol "+Q.vol.toFixed(1)+". You "+(+r.side<0?"sell at the bid":"buy at the ask")+", which costs $"+(100*n*Q.half).toFixed(0)+" now and about the same on the way out: "+(200*Q.half/Q.mid).toFixed(0)+"% of the price for the round trip.";}}
    r.say=say;const p=host.querySelector(`[data-say="${i}"]`);if(p)p.textContent=say;};
  const write=()=>{ta.value=rows.map(r=>{if(base&&r.exp!==undefined){const d=dayNo(r.exp)-base();r.days=isFinite(d)?String(d):"";}const q=numOf(r.qty),n=isFinite(q)&&q>0?String(q*+r.side):"";
    return (r.type==="stock"?[n,"stock","","","",r.paid]:[n,r.type,r.K,r.days,r.vol,r.paid]).map(x=>String(x).replace(/[$%,;"\s]/g,"")).join(",").replace(/,+$/,"");}).join("\n");};
  const load=()=>{const B=readBook(ta.value),s=x=>isFinite(x)?String(x):"";rows=B.legs.map(L=>({side:L.qty<0?"-1":"1",qty:s(Math.abs(L.qty)),type:L.type,K:s(L.K),days:L.type==="stock"?"30":s(L.days),vol:L.type==="stock"?"30":s(L.vol),paid:s(L.paid)}));if(base)rows.forEach(r=>r.exp=toDate(r.days));paint();return B.bad;};
  host.addEventListener("input",e=>{const k=e.target.dataset&&e.target.dataset.k;if(!k)return;rows[+e.target.dataset.i][k]=e.target.value;if(k==="type")paint();take(+e.target.dataset.i);write();onChange();});
  host.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-x],[data-add],[data-q]");if(!b)return;if(b.dataset.q){rows[+b.dataset.q].q=true;rows[+b.dataset.q].bid=rows[+b.dataset.q].ask="";paint();const f=host.querySelector(`[data-k="bid"][data-i="${b.dataset.q}"]`);if(f)f.focus();return;}if(b.dataset.add){const o=rows.filter(r=>r.type!=="stock"),l=o[o.length-1],n=blank(b.dataset.add,l?l.K:"100");if(l){n.days=l.days;n.vol=l.vol;}if(base)n.exp=l?l.exp:toDate(n.days);rows.push(n);}else rows.splice(+b.dataset.x,1);
    paint();write();onChange();const f=host.querySelectorAll(".legrow");if(b.dataset.add&&f.length)f[f.length-1].querySelector('[data-k="qty"]').focus();});
  ta.addEventListener("input",()=>{load();onChange();});
  return {load,sync(){write();},requote(){rows.forEach((r,i)=>take(i));write();}};
};
return {editor,shiftFor,volFor,fromQuote,RATE,HEAD,safe,dayNo,isoDay,weekend,csvCells,numOf,readBook,legAt,paidOf,bookAt,bookCSV,slopeUp,worst,winOdds,split};
})();
