"use strict";
/* The trade builder. ticket() turns a theme and a stock into three positions; sized() counts what the budget
   allows; leave() is the result on the day you get out. All three are pure, and position.js does the pricing. */
const $=i=>document.getElementById(i),{bookAt,worst,winOdds,paidOf,numOf,isoDay,safe}=POS;
/* strikes sit on the ladder; the vol of a strike is the at-the-money vol plus the slope for each 10% lower, and minus half of it for each 10% higher */
const onStep=(x,g)=>Math.max(g,Math.round(x/g)*g),volK=(K,p,v)=>Math.max(5,v+(K<p.S?p.sk*(1-K/p.S)*10:-0.5*p.sk*(K/p.S-1)*10));
const DAYS={event:8,premium:45,skew:45,term:30,cheap:90,hedge:60};
/* one normal move to the expiry, in dollars */
const sig=p=>p.S*p.v/100*Math.sqrt(p.d/365);
const SHAPES={
 event:[["Iron butterfly","Sells the most premium. Needs the stock to stay near the strike.",(p,s)=>[[-1,"put",p.S],[-1,"call",p.S],[1,"put",p.S-1.2*s],[1,"call",p.S+1.2*s]]],
  ["Iron condor","Collects less, and forgives a normal move.",(p,s)=>[[-1,"put",p.S-0.9*s],[1,"put",p.S-1.6*s],[-1,"call",p.S+0.9*s],[1,"call",p.S+1.6*s]]],
  ["Straddle, bought","The other side. For when you think the options are too cheap.",(p,s)=>[[1,"put",p.S],[1,"call",p.S]]]],
 premium:[["Iron condor","Paid by both sides for a stock that stays inside.",(p,s)=>[[-1,"put",p.S-0.9*s],[1,"put",p.S-1.6*s],[-1,"call",p.S+0.9*s],[1,"call",p.S+1.6*s]]],
  ["Put spread, sold","Only the side that people overpay for. Does not mind a rise.",(p,s)=>[[-1,"put",p.S-0.9*s],[1,"put",p.S-1.6*s]]],
  ["Put, sold alone","The same short put with nothing under it.",(p,s)=>[[-1,"put",p.S-0.9*s]]]],
 skew:[["Low butterfly","Buys one put, sells two lower ones, and buys one lower still.",(p,s)=>[[1,"put",p.S-0.3*s],[-2,"put",p.S-1.2*s],[1,"put",p.S-2.1*s]]],
  ["Put spread, bought","Sells one expensive put against one that costs less vol.",(p,s)=>[[1,"put",p.S-0.3*s],[-1,"put",p.S-1.2*s]]],
  ["One by two","The butterfly without its last put.",(p,s)=>[[1,"put",p.S-0.3*s],[-2,"put",p.S-1.2*s]]]],
 term:[["Calendar at the stock","Sells the near month and buys the next at the same strike.",(p,s)=>[[-1,"call",p.S],[1,"call",p.S,1]]],
  ["Calendar below","The same trade, for a stock you expect to drift lower.",(p,s)=>[[-1,"put",p.S-0.7*s],[1,"put",p.S-0.7*s,1]]],
  ["Diagonal","Buys the later call at the stock and sells a higher near one.",(p,s)=>[[-1,"call",p.S+0.7*s],[1,"call",p.S,1]]]],
 cheap:[["Straddle","The most gamma and the most time to pay for.",(p,s)=>[[1,"put",p.S],[1,"call",p.S]]],
  ["Strangle","Costs less, and needs a longer move.",(p,s)=>[[1,"put",p.S-0.5*s],[1,"call",p.S+0.5*s]]],
  ["Later straddle","Twice the time. Leans on vol more than on movement.",(p,s)=>[[1,"put",p.S,1],[1,"call",p.S,1]]]],
 hedge:[["Put spread","Covers a middling fall and stops below the lower strike.",(p,s)=>[[1,"put",p.S-0.4*s],[-1,"put",p.S-1.5*s]]],
  ["Put","Covers everything below the strike.",(p,s)=>[[1,"put",p.S-0.4*s]]],
  ["Collar","The put, paid for by giving up a large rise.",(p,s)=>[[1,"put",p.S-0.4*s],[-1,"call",p.S+0.6*s]]]]};
/* later legs last twice as long and use the later month's vol. Strikes that land on each other are pushed one step apart */
const ticket=(k,p)=>SHAPES[k].map(([name,why,f])=>{const legs=[];f(p,sig(p)).forEach(([q,type,K0,late])=>{let K=onStep(K0,p.g);
    if(!late&&type)for(const o of legs)if(o.type===type&&o.days===p.d&&o.K===K)K=onStep(K+(type==="put"?-p.g:p.g),p.g);
    const L={qty:q,type,K,days:late?2*p.d:p.d,vol:+volK(K,p,late?p.v2:p.v).toFixed(1)};L.paid=Math.max(0,POS.legAt(L,p.S,0,0).px+Math.sign(q)*p.h);legs.push(L);});return {name,why,legs};});
const opened=(legs,p)=>legs.reduce((s,L)=>s+100*L.qty*paidOf(L,p.S),0);
/* the result on day t, after paying the half-spread again to get out. An option at its expiry costs nothing to close */
const leave=(legs,p,S,t,dv)=>bookAt(legs,S,t,dv,p.S).t.pl-legs.reduce((s,L)=>s+(L.days>t?100*p.h*Math.abs(L.qty):0),0);
/* a hedge is judged together with the 100 shares it covers, by what is lost if the stock ends 20% lower */
const whole=(k,x,p)=>k==="hedge"?x.legs.concat({qty:100,type:"stock",paid:p.S}):x.legs;
const sized=(k,x,p)=>{const hd=k==="hedge",end=Math.min(...x.legs.map(L=>L.days)),w=hd?{pl:leave(whole(k,x,p),p,0.8*p.S,end,0),S:0.8*p.S}:worst(x.legs,p.S),one=-w.pl,budget=p.a*p.r/100,b=bookAt(x.legs,p.S,0,0,p.S).t;
  return {one,at:w.S,budget,n:hd?1:isFinite(one)&&one>0?Math.floor(budget/one+1e-9):0,cr:-opened(x.legs,p),cost:2*100*p.h*x.legs.reduce((s,L)=>s+Math.abs(L.qty),0),theta:b.theta,vega:b.vega,win:winOdds(x.legs,p.S,p.v/100,0)};};
/* the same view for every ticket: dollars for each $1,000 at risk, or for 100 shares with their hedge */
const per=(k,z)=>k==="hedge"?1:1000/z.one,dayOf=(p,f)=>Math.max(1,Math.round(p.d*f/100));
const judge=(k,p,v)=>ticket(k,p).map(x=>{const z=sized(k,x,p),u=per(k,z),t=dayOf(p,v.f),at=(m,dv)=>u*leave(whole(k,x,p),p,p.S*(1+m/100),t,dv/100);return {name:x.name,z,view:at(v.m,v.dv),still:at(0,0),other:at(-v.m,-v.dv)};});
const VIEW={event:p=>({m:3,dv:-Math.round(0.4*p.v),f:15}),premium:()=>({m:-6,dv:4,f:60}),skew:()=>({m:-8,dv:5,f:70}),term:()=>({m:3,dv:0,f:100}),cheap:()=>({m:8,dv:3,f:50}),hedge:()=>({m:-15,dv:8,f:60})};

/* ── 01 · the form and the tickets ── */
const FL=[["S","Stock price","100"],["v","Vol of that expiry, %","30"],["g","Strikes are this far apart, $","1"],["d","Days to expiry","45"],["v2","Vol of the later expiry, %","28"],["sk","Vol points added for each 10% lower","4"],["h","Half-spread, $ a share","0.03"],["a","Account, $","100000"],["r","Risk for one trade, %","1"]];
const COL=["--blue","--ochre","--moss"],usd=(v,d=0)=>(v<0&&+Math.abs(v).toFixed(d)?"−":"")+"$"+Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d}),sgd=v=>(v>=0.5?"+":"")+usd(v);
const s2={m:-6,dv:4,f:60};let K="premium",P={S:100,v:30,g:1,d:45,v2:28,sk:4,h:0.03,a:100000,r:1};
$("fields").innerHTML=FL.map(([k,t,v])=>`<label${k==="v2"?' id="later"':""}>${t}<input class="in1" data-f="${k}" inputmode="decimal" value="${v}" autocomplete="off"></label>`).join("");
/* what is wrong with the form, in words; empty when it can be priced */
const faults=p=>{const o=[],ok=(t,a,b,n)=>{if(!(t>=a&&t<=b))o.push(n);};ok(p.S,1,20000,"a stock price from $1");ok(p.v,3,300,"a vol from 3 to 300");ok(p.g,0.1,p.S/8,"strikes closer together than an eighth of the stock price");if(!(p.d>=1&&p.d<=730&&Number.isInteger(p.d)))o.push("whole days, from 1 to 730");ok(p.v2,3,300,"a later vol from 3 to 300");ok(p.sk,0,30,"a slope from 0 to 30");ok(p.h,0,p.S/20,"a half-spread that is small next to the stock");ok(p.a,1,1e10,"an account");ok(p.r,0.01,100,"a risk above 0%");return o;};
const planLink=(k,x,p,n)=>"paper.html#plan="+encodeURIComponent(JSON.stringify({k,S:p.S,a:p.a,r:p.r,h:p.h,nm:x.name,legs:whole(k,x,p).map(L=>L.type==="stock"?[L.qty,"stock"]:[L.qty*Math.max(1,n),L.type,L.K,L.days,L.vol])}));
const words=L=>(L.qty<0?"Sell ":"Buy ")+Math.abs(L.qty)+" "+L.type+", strike "+L.K.toLocaleString("en-US",{maximumFractionDigits:2})+", "+L.days+" days, vol "+L.vol.toFixed(1);
function draw1(){
  const no=faults(P),box=$("tick");$("msg1").textContent=no.length?"Needed: "+no.join("; ")+".":"";box.hidden=!!no.length;if(no.length)return false;
  $("later").hidden=!["term","cheap"].includes(K);const hd=K==="hedge",T=ticket(K,P);
  box.innerHTML=T.map((x,i)=>{const z=sized(K,x,P),fit=hd?"one for each 100 shares":z.n?z.n+(z.n===1?" contract":" contracts"):"none: one is over your budget";
    return `<div class="tk" style="border-top-color:var(${COL[i]})"><h3>${x.name}</h3><p>${x.why}</p><ul>${x.legs.map(L=>`<li>${words(L)}<b>$${L.paid.toFixed(2)}</b></li>`).join("")}</ul><div class="kv">${kvHTML([[z.cr<0?"You pay":"You collect",usd(Math.abs(z.cr))],[hd?"Lost with the stock 20% lower, shares included":"Most you can lose",isFinite(z.one)?usd(z.one):"no limit"],["In and out costs",usd(z.cost)],["Time, a day",sgd(z.theta)],["Vega, a point",sgd(z.vega)],["Your budget allows",fit]])}</div><a class="act" data-h="${i}">Plan it in the paper book</a></div>`;}).join("");
  T.forEach((x,i)=>{const a=box.querySelector(`[data-h="${i}"]`);if(a)a.setAttribute("href",planLink(K,x,P,sized(K,x,P).n));});return true;
}
/* ── 02 · one view, three results ── */
function draw2(){
  if(faults(P).length)return;const T=ticket(K,P),hd=K==="hedge",t=dayOf(P,s2.f),r=Math.max(0.12,Math.min(0.6,2.2*sig(P)/P.S)),x0=P.S*(1-r),x1=P.S*(1+r),xs=[],Y=T.map(()=>[]),u=T.map(x=>per(K,sized(K,x,P)));
  for(let i=0;i<=140;i++){const S=x0+(x1-x0)*i/140;xs.push(S);T.forEach((x,j)=>Y[j].push(u[j]*leave(whole(K,x,P),P,S,t,s2.dv/100)));}
  const all=Y.flat(),lo=Math.min(0,...all),hi=Math.max(0,...all),pd=(hi-lo)*0.07||1,o=Fig($("cv2"),{h:330,x0,x1,y0:lo-pd,y1:hi+pd,pad:{l:66}});axes(o,v=>"$"+v.toFixed(P.S<20?1:0),v=>usd(v),5,5);
  clip(o,()=>{line(o,[x0,x1],[0,0],C("--grey"),1,[3,3]);Y.forEach((y,j)=>line(o,xs,y,C(COL[j]),2.3));});vline(o,P.S*(1+s2.m/100),C("--verm"),"your view",[2,4]);
  const J=judge(K,P,s2),best=q=>J.reduce((a,b)=>b[q]>a[q]?b:a).name;
  $("leg2").innerHTML=T.map((x,j)=>`<span><i class="swl" style="background:var(${COL[j]})"></i>${x.name}</span>`).join("");
  $("h2").textContent=hd?"Your 100 shares with each hedge, dollars, on day "+t:"Result for each $1,000 you could lose, on day "+t;
  $("res").innerHTML=J.map(j=>`<tr><td>${j.name}</td><td>${sgd(j.view)}</td><td>${sgd(j.still)}</td><td>${sgd(j.other)}</td></tr>`).join("");
  $("msg2").textContent=s2.m||s2.dv?best("view")===best("still")?best("view")+" comes out ahead if you are right, and also if nothing happens.":"If you are right, the best of the three is: "+best("view")+". If nothing happens, it is: "+best("still")+".":"This view says nothing happens. Move a slider.";
}
const syncv=sliders($("ctl2"),[{id:"s2m",k:"m",lbl:"m",name:"The stock moves",min:-30,max:30,step:1,fmt:v=>(v>0?"+":v<0?"−":"")+Math.abs(v)+"%"},{id:"s2v",k:"dv",lbl:"σ",name:"Vols move, in points",min:-40,max:40,step:1,fmt:v=>(v>0?"+":v<0?"−":"")+Math.abs(v)},{id:"s2f",k:"f",lbl:"t",name:"You leave after this much of the time",min:5,max:100,step:5,fmt:v=>v+"%, day "+dayOf(P,v)}],s2,()=>draw2(),"c2");
const drawAll=()=>{if(draw1())draw2();};
document.addEventListener("input",e=>{const f=e.target.dataset&&e.target.dataset.f;if(f){P={...P,[f]:numOf(e.target.value)};syncv();drawAll();}});
$("theme").addEventListener("change",()=>{K=$("theme").value;P={...P,d:DAYS[K]};const el=document.querySelector('[data-f="d"]');if(el)el.value=String(P.d);Object.assign(s2,VIEW[K](P));syncv();drawAll();});
LAB.boot(drawAll);
