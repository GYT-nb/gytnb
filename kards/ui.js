/* ============================================================
   KARDS · 界面 / 渲染 / 交互增强层
   （覆盖 game.js 中的同名函数，保留底层规则逻辑）
   ============================================================ */

/* ---------- 国家旗帜（内联 SVG，跨平台一致） ---------- */
function flagSVG(n){
  const inner = {
    1:'<rect width="60" height="40" fill="#161616"/><rect y="13.33" width="60" height="13.34" fill="#c8322b"/><rect y="26.67" width="60" height="13.33" fill="#e3b23c"/>',
    2:'<rect width="60" height="40" fill="#1e3a6e"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#c8102e" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="12"/><path d="M30 0V40M0 20H60" stroke="#c8102e" stroke-width="6"/>',
    3:'<rect width="60" height="40" fill="#f4f1e8"/><circle cx="30" cy="20" r="10.5" fill="#bc002d"/>',
    4:'<rect width="60" height="40" fill="#b5231f"/><polygon fill="#f0c64e" points="12,7 13.8,11.8 19,12 14.9,15.1 16.3,20 12,17.2 7.7,20 9.1,15.1 5,12 10.2,11.8"/><path d="M31 10c-5 3-8 8-7 14M37 9c5 4 7 10 5 16M34 15l-4 6 6-1" stroke="#f0c64e" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
    5:'<rect width="60" height="40" fill="#f2f0ea"/>' + [0,2,4,6,8,10,12].map(i=>`<rect y="${i*3.08}" width="60" height="3.08" fill="#b22234"/>`).join('') + '<rect width="25" height="21.5" fill="#243c6b"/><g fill="#fff">' + Array.from({length:12},(_,i)=>`<circle cx="${4+(i%4)*6}" cy="${4+Math.floor(i/4)*6}" r="1.5"/>`).join('') + '</g>',
    6:'<rect width="20" height="40" fill="#1f4d8f"/><rect x="20" width="20" height="40" fill="#f4f1e8"/><rect x="40" width="20" height="40" fill="#c8322b"/>',
    7:'<rect width="20" height="40" fill="#1e8a4c"/><rect x="20" width="20" height="40" fill="#f4f1e8"/><rect x="40" width="20" height="40" fill="#c8322b"/>',
    8:'<rect width="60" height="20" fill="#f4f1e8"/><rect y="20" width="60" height="20" fill="#c8322b"/>',
    9:'<rect width="60" height="40" fill="#f4f1e8"/><rect x="19" width="12" height="40" fill="#1f4d8f"/><rect y="14" width="60" height="12" fill="#1f4d8f"/>',
    10:'<rect width="60" height="40" fill="#1b3564"/><path d="M0 0h28v20H0z" fill="#1e3a6e"/><path d="M0 0L28 20M28 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0L28 20M28 0L0 20" stroke="#c8102e" stroke-width="1.6"/><path d="M14 0v20M0 10h28" stroke="#fff" stroke-width="6"/><path d="M14 0v20M0 10h28" stroke="#c8102e" stroke-width="3"/><g fill="#fff"><polygon points="44,23 45.2,26 48,26 45.8,27.8 46.7,30.5 44,28.8 41.3,30.5 42.2,27.8 40,26 42.8,26"/><circle cx="51" cy="12" r="1.2"/><circle cx="37" cy="8" r="1"/><circle cx="52" cy="33" r="1"/></g>',
    11:'<rect width="60" height="40" fill="#6e7268"/><path d="M30 8l4 8h8l-6 5 2 9-8-5-8 5 2-9-6-5h8z" fill="#c9c5b4" opacity=".7"/>'
  }[n] || '<rect width="60" height="40" fill="#4b4f45"/>';
  return `<svg class="flag" viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;
}

/* ---------- 卡背 / 卡面备用 ---------- */
function cardBackHTML(extra){
  return `<div class="card card-back ${extra||''}"><div class="cb-inner"><span class="cb-star">★</span><span class="cb-word">KARDS</span></div></div>`;
}
function typeGlyph(t){
  return t==='inf'?'步兵':t==='tank'?'坦克':t==='art'?'炮兵':t==='fighter'?'战斗机':t==='bomber'?'轰炸机':t==='order'?'指令':t==='counter'?'反制':'单位';
}
function fallbackHTML(c){
  const isUnit=c.t!=='order'&&c.t!=='counter';
  const a=(c.curA!=null?c.curA:c.a||0)+(c.buffA||0);
  const d=(c.curD!=null?c.curD:c.d||0)+(c.buffD||0);
  const stats=isUnit?`<div class="fb-stats"><span class="a">${a}</span><span class="d">${d}</span></div>`:'';
  return `<div class="fallback"><div class="fb-head"><span class="fb-cost">${effCost(c)}</span><span class="fb-name">${esc(c.n)}</span></div><div class="fb-art">${typeGlyph(c.t)}</div><div class="fb-text">${esc(c.e||'无额外效果')}</div>${stats}</div>`;
}

/* ---------- 图片加载 ---------- */
function imgSrc(c,w){
  if(!c)return '';
  if(LOCAL.has(c.i))return 'cards/'+c.i+'.webp';
  if(!c.g)return '';
  return `https://images.weserv.nl/?url=www.kards.com/images/card/v54/zh-Hans/${encodeURIComponent(c.g)}.avif&w=${w||440}&output=webp&q=82`;
}
function imgErr(img){
  if(!img||img._try===2)return;
  let imp=img.dataset.imp;
  if(!imp){const holder=img.closest('[data-imp]');if(holder)imp=holder.dataset.imp;}
  const c=imp?BYIMP[imp]:null;
  if(!img._try&&c&&c.g){
    img._try=1;
    img.src='https://kards.info/card-images/v48/en-EN/'+encodeURIComponent(c.g)+'.avif';
    return;
  }
  img._try=2;
  const box=img.closest('.card,.unit,.thumb,.mini');
  if(box)box.classList.add('noimg');
}

/* ---------- 音效（WebAudio 合成，更厚重的战场质感） ---------- */
let SOUND_ON = true;
let _noiseBuf=null;
try{const sv=localStorage.getItem('kards_sound_v1');if(sv==='0')SOUND_ON=false;}catch(e){}
function _ensureNoise(){
  if(_noiseBuf||!actx)return _noiseBuf;
  const len=Math.floor(actx.sampleRate*0.5);
  _noiseBuf=actx.createBuffer(1,len,actx.sampleRate);
  const data=_noiseBuf.getChannelData(0);
  for(let i=0;i<len;i++)data[i]=Math.random()*2-1;
  return _noiseBuf;
}
function sfx(type){
  if(!SOUND_ON)return;
  try{
    actx=actx||new (window.AudioContext||window.webkitAudioContext)();
    if(actx.state==='suspended')actx.resume();
    const now=actx.currentTime;
    const tone=(f1,f2,dur,wave,vol,delay)=>{
      const t0=now+(delay||0);
      const o=actx.createOscillator(),g=actx.createGain();
      o.type=wave||'sine';o.frequency.setValueAtTime(f1,t0);
      if(f2&&f2!==f1)o.frequency.exponentialRampToValueAtTime(Math.max(30,f2),t0+dur);
      g.gain.setValueAtTime(.0001,t0);
      g.gain.exponentialRampToValueAtTime(vol||.08,t0+.008);
      g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
      o.connect(g);g.connect(actx.destination);o.start(t0);o.stop(t0+dur+.03);
    };
    const noise=(dur,vol,freq,delay)=>{
      const buf=_ensureNoise();if(!buf)return;
      const t0=now+(delay||0);
      const s=actx.createBufferSource();s.buffer=buf;
      const f=actx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(freq||900,t0);f.Q.value=.7;
      const g=actx.createGain();g.gain.setValueAtTime(vol||.12,t0);
      g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
      s.connect(f);f.connect(g);g.connect(actx.destination);s.start(t0);s.stop(t0+dur+.02);
    };
    switch(type){
      case 'click': tone(620,520,.05,'triangle',.05); break;
      case 'draw': noise(.05,.05,1800); tone(880,1180,.07,'sine',.04); break;
      case 'play': noise(.09,.09,700); tone(160,90,.14,'sine',.1); tone(330,392,.16,'triangle',.05,.02); break;
      case 'move': noise(.12,.06,420); tone(220,150,.14,'triangle',.07); break;
      case 'attack': noise(.22,.2,380); tone(170,55,.22,'sawtooth',.12); break;
      case 'hit': noise(.2,.16,160); tone(92,45,.26,'square',.11); break;
      case 'error': tone(140,96,.2,'square',.07); break;
      case 'repair': tone(660,990,.16,'sine',.06); tone(990,1320,.2,'sine',.05,.1); break;
      case 'suppress': tone(120,62,.34,'sawtooth',.07); noise(.3,.06,240); break;
      case 'turn': tone(392,392,.16,'triangle',.07); tone(523,523,.16,'triangle',.07,.13); tone(659,659,.26,'triangle',.08,.26); noise(.08,.04,900,.02); break;
      case 'win': [523,659,784,1047].forEach((f,i)=>tone(f,f,.28,'triangle',.09,i*.13)); noise(.3,.05,1200,.05); break;
      case 'lose': [392,330,262,196].forEach((f,i)=>tone(f,f,.34,'sine',.09,i*.17)); break;
      default: tone(520,380,.06,'triangle',.05);
    }
  }catch(e){}
}

/* ---------- 卡牌 / 单位渲染 ---------- */
function kickerText(c){
  const ks=(c.b||[]).map(b=>KABIL[b]).filter(Boolean);const extra=[];
  if(c.suppressed)extra.push('抑制');if(c.pinned)extra.push('压制');if(c.veteran)extra.push('老兵');
  return (UT[c.t]||'')+(ks.length?' · '+ks.slice(0,3).join(' '):'')+(extra.length?' · '+extra.join(' '):'');
}
function badgesHTML(u){
  const b=[];
  if(u.suppressed)b.push('<span class="badge suppress" title="抑制：失去所有词条与加成，数值复位">抑</span>');
  if(u.pinned)b.push('<span class="badge pin" title="压制：不能移动或攻击">压</span>');
  if(u.mobActive&&!u.suppressed)b.push('<span class="badge mobilize" title="动员：回合开始+1+1，受伤后失去">动</span>');
  if(u.shockPending&&!u.suppressed)b.push('<span class="badge shock" title="冲击：首次攻击不反击">冲</span>');
  if(hasAb(u,'guard'))b.push('<span class="badge guard" title="守护：保护相邻单位">守</span>');
  if(u.veteran)b.push('<span class="badge veteran" title="老兵：已升级">★</span>');
  return b.length?`<div class="badges">${b.join('')}</div>`:'';
}
function cardHTML(c,playable){
  const ec=effCost(c);
  const discounted=ec<(c.c||0);
  const src=imgSrc(c,440);
  return `<div class="card ${playable?'playable':'unplayable'} ${src?'':'noimg'}" data-uid="${c.uid}" data-imp="${c.i}">
    ${fallbackHTML(c)}
    ${src?`<img class="img" data-imp="${c.i}" src="${src}" loading="lazy" draggable="false" alt="">`:''}
    ${discounted?`<div class="cost-ov show" title="费用已减免">${ec}</div>`:''}
  </div>`;
}
function unitHTML(u){
  if(isHidden(u,'player')){
    return `<div class="unit covert" data-uid="${u.uid}" data-imp="${u.i}" data-owner="${u.owner}" title="隐蔽单位"><div class="covert-back"><span>✦</span><span>隐 蔽</span></div></div>`;
  }
  const my=u.owner==='player';
  const ready=my&&!u.tired&&!u.pinned&&!u.suppressed&&G.turn==='player'&&!G.busy&&!G.over;
  const src=imgSrc(u,440);
  const a=u.curA+u.buffA, d=u.curD+u.buffD;
  return `<div class="unit ${ready?'ready':''} ${u.tired?'fatigue':''} ${u.suppressed?'suppressed':''} ${u.pinned?'pinned':''} ${src?'':'noimg'}" data-uid="${u.uid}" data-imp="${u.i}" data-owner="${u.owner}">
    ${fallbackHTML(u)}
    ${src?`<img class="img" data-imp="${u.i}" src="${src}" loading="lazy" draggable="false" alt="">`:''}
    <div class="sup-mask">${u.suppressed?'⊘':'⛓'}</div>
    ${badgesHTML(u)}
    <div class="stat atk" title="攻击力">${a}</div>
    <div class="stat def" title="防御力">${d}</div>
  </div>`;
}
function fanHand(cards,el,enemy){
  el.innerHTML='';
  if(!el)return;
  if(enemy){
    const rev=(G&&G.P)?Math.min(G.P.intel||0,cards.length):0;
    cards.forEach((c,i)=>{
      if(i<rev){el.insertAdjacentHTML('beforeend',cardHTML(c,false));}
      else{el.insertAdjacentHTML('beforeend',cardBackHTML());}
    });
    const nodes=[...el.children],n=nodes.length,mid=(n-1)/2;
    nodes.forEach((node,i)=>{
      const rot=(i-mid)*Math.min(4,20/Math.max(n,1));
      const ty=Math.pow(Math.abs(i-mid),1.7)*1.2;
      node.style.transform=`rotate(${rot}deg) translateY(${ty}px)`;
      node.style.zIndex=i+1;
    });
    return;
  }
  const canPlayNow=G&&G.turn==='player'&&!G.busy&&!G.over;
  cards.forEach(c=>el.insertAdjacentHTML('beforeend',cardHTML(c,canPlayNow&&effCost(c)<=G.P.kredit)));
  const nodes=[...el.children],n=nodes.length,mid=(n-1)/2;
  nodes.forEach((node,i)=>{
    const spread=Math.min(2.8,18/Math.max(n,1));
    const rot=(i-mid)*spread;
    const ty=Math.pow(Math.abs(i-mid),1.6)*.55;
    node.style.transform=`rotate(${rot}deg) translateY(${ty}px)`;
    node.style.zIndex=i+1;
  });
}

/* ---------- 战场渲染 ---------- */
var _lastHqHp={};
function render(){
  if(!G)return;
  const setHQ=(fg,fn,fh,s,key)=>{
    const hqEl=$(fg).closest('.hq');
    $(fg).innerHTML=flagSVG(s.main);
    $(fn).textContent=HQNAME[s.main]||NATIONS[s.main]||'?';
    const hp=Math.max(0,s.hq);
    $(fh).textContent=hp;
    hqEl.classList.toggle('immune',!!s.hqImmune);
    if(_lastHqHp[key]!=null&&_lastHqHp[key]!==hp){
      hqEl.classList.remove('hit');void hqEl.offsetWidth;hqEl.classList.add('hit');
      setTimeout(()=>hqEl.classList.remove('hit'),450);
    }
    _lastHqHp[key]=hp;
  };
  setHQ('#playerFlag','#playerName','#playerHP',G.P,'P');
  setHQ('#enemyFlag','#enemyName','#enemyHP',G.E,'E');

  const renderK=(box,s,txt)=>{
    box.innerHTML='';
    const big=s.kmax>12;box.classList.toggle('many',big);
    for(let i=0;i<s.kmax;i++)box.insertAdjacentHTML('beforeend',`<div class="k-badge ${i>=s.kredit?'empty':''}" title="指挥点 ${i+1}">${i+1}</div>`);
    const t=$(txt);if(t)t.textContent=`${Math.max(0,s.kredit)} / ${s.kmax}`;
  };
  renderK($('#playerKredit'),G.P,'#playerKreditTxt');
  renderK($('#enemyKredit'),G.E,'#enemyKreditTxt');

  $('#playerDeckN').textContent=G.P.deck.length;
  $('#enemyDeckN').textContent=G.E.deck.length;
  const pd=$('.player-deck'),ed=$('.enemy-deck');
  if(pd)pd.classList.toggle('empty',G.P.deck.length===0);
  if(ed)ed.classList.toggle('empty',G.E.deck.length===0);

  const renderCZ=(id,w)=>{
    const el=$(id),n=counterCount(w);
    el.innerHTML=(n?'<span class="cz-label">反制 '+n+'</span>':'')+Array.from({length:n},()=>'<div class="counter-card" title="已激活的反制（对手不可见内容）">?</div>').join('');
    el.classList.toggle('empty',!n);
  };
  renderCZ('#playerCounters','player');renderCZ('#enemyCounters','enemy');

  fanHand(G.P.hand,$('#playerHand'),false);
  fanHand(G.E.hand,$('#enemyHand'),true);

  $('#enemyUnits').innerHTML=G.E.support.map(unitHTML).join('');
  $('#playerUnits').innerHTML=G.P.support.map(unitHTML).join('');
  $('#frontUnits').innerHTML=G.front.map(unitHTML).join('');

  const fo=G.frontOwner;
  const fl=$('#frontline');if(fl)fl.dataset.owner=fo||'';
  $('#frontBadge').textContent=fo==='player'?'▲ 我方控制前线':(fo==='enemy'?'▼ 敌方控制前线':(G.front.length?'⚔ 前线争夺中':'— 前线空置 —'));
  $('#enemyCap').textContent=`敌方支援阵线 ${G.E.support.length}/4`;
  $('#playerCap').textContent=`我方支援阵线 ${G.P.support.length}/4`;

  const tb=$('#turnBanner');
  if(tb){
    const narrow=window.innerWidth<=640;
    const txt=G.over?'战斗结束':(G.turn==='player'?(narrow?`第${G.round}回合 · 我方`:`第 ${G.round} 回合 · 我方行动`):(narrow?`第${G.round}回合 · 敌方…`:`第 ${G.round} 回合 · 敌军行动中…`));
    tb.innerHTML=`<span>${txt}</span>`;
    tb.classList.toggle('player',G.turn==='player'&&!G.over);
    tb.classList.toggle('enemy',G.turn!=='player'||G.over);
  }

  const btn=$('#endTurn');
  if(btn){btn.disabled=G.turn!=='player'||G.busy||G.over;btn.textContent=G.turn==='player'?'结束回合':'敌军行动中…';}
  applySel();
}

/* ---------- 战斗特效 ---------- */
function floatNum(x,y,txt,color){
  const d=document.createElement('div');
  d.className='float-num';d.textContent=txt;d.style.left=x+'px';d.style.top=y+'px';d.style.color=color||'#fff';
  document.body.appendChild(d);setTimeout(()=>d.remove(),950);
}
function hitFX(el){
  if(typeof el==='string')el=$(el);
  if(!el||!el.classList)return;
  el.classList.add('hit');setTimeout(()=>el.classList.remove('hit'),450);
}
function boom(el){
  if(typeof el==='string')el=$(el);
  if(!el||!el.getBoundingClientRect)return;
  const{x,y}=centerOf(el);
  const d=document.createElement('div');
  d.className='fx';d.style.left=x+'px';d.style.top=y+'px';
  d.innerHTML='<i class="fx-core"></i><i class="fx-ring"></i>';
  document.body.appendChild(d);setTimeout(()=>d.remove(),680);
}

/* ---------- 卡牌提示 ---------- */
const _RNUM={Standard:1,Limited:2,Special:3,Elite:4};
function showTip(c,e){
  const t=$('#cardTip');if(!t||!c)return;
  const isUnit=c.t!=='order'&&c.t!=='counter';
  const ks=(c.b||[]).map(b=>KABIL[b]).filter(Boolean);
  const a=(c.curA!=null?c.curA:c.a||0)+(c.buffA||0);
  const d=(c.curD!=null?c.curD:c.d||0)+(c.buffD||0);
  let chips=ks.map(k=>`<span class="chip">${k}</span>`).join('');
  if(c.suppressed)chips+='<span class="chip danger">抑制</span>';
  if(c.pinned)chips+='<span class="chip danger">压制</span>';
  if(c.veteran)chips+='<span class="chip">老兵 ★</span>';
  if(c.mobActive&&!c.suppressed)chips+='<span class="chip">动员中</span>';
  if(c.shockPending&&!c.suppressed)chips+='<span class="chip">冲击</span>';
  if(isUnit&&c.tired&&!c.deployTired)chips+='<span class="chip">本回合已行动</span>';
  const ri=_RNUM[c.r]||1;
  const meta=`${flagSVG(c.f||1)}<span>${NATIONS[c.f]||''}</span><span>·</span><span>${UT[c.t]||''}</span>${isUnit?`<span>·</span><span>${a} / ${d}</span><span>· ⚡${effOp(c)}</span>`:''}<span>·</span><span>${c.c} 指挥点</span><span>·</span><span style="color:${RARITY[ri-1]||'#bbb'}">${RTYPE[ri]||''}</span>`;
  t.innerHTML=`<b>${esc(c.n)}</b><div class="meta">${meta}</div><div class="eff">${esc(c.e)||'无额外效果'}</div>${chips?`<div class="chips">${chips}</div>`:''}`;
  t.style.display='block';
  const r=t.getBoundingClientRect();
  let x=e.clientX+18, y=e.clientY+14;
  if(x+r.width>window.innerWidth-8)x=Math.max(8,e.clientX-r.width-14);
  if(y+r.height>window.innerHeight-8)y=Math.max(8,e.clientY-r.height-12);
  t.style.left=x+'px';t.style.top=y+'px';
}
function hideTip(){const t=$('#cardTip');if(t)t.style.display='none';}

/* ---------- 浮层基础 ---------- */
function showOverlay(html){
  const ov=$('#overlay'),p=$('#panel');
  ov.classList.remove('menu');
  p.className='panel';
  p.innerHTML=html;
  ov.classList.remove('hidden');
}
function hideOverlay(){
  _lastHqHp={};
  const ov=$('#overlay');
  ov.classList.add('hidden');
  ov.classList.remove('menu');
}

/* ---------- 主菜单 ---------- */
function mainMenu(){
  hideTip();
  const cnt=Object.values(MY_DECK.counts||{}).reduce((a,b)=>a+b,0);
  const ov=$('#overlay'),p=$('#panel');
  ov.classList.add('menu');
  p.className='panel menu-shell';
  p.innerHTML=`
    <div class="menu-copy">
      <div class="menu-kicker"><i></i>WWII COLLECTIBLE CARD GAME</div>
      <div class="menu-title">KARDS<span class="red-star">★</span></div>
      <div class="menu-sub">二战卡牌战场</div>
      <p class="menu-desc">指挥你的师团，争夺三线战场。步兵与坦克挺进前线，炮兵与空军远程支援——用真实二战卡牌构筑你的战争卡组。</p>
      <div class="menu-deck">
        <span class="flags">${flagSVG(MY_DECK.main)}${flagSVG(MY_DECK.ally)}</span>
        <span>当前卡组：<b>${NATIONS[MY_DECK.main]}</b> + <b>${NATIONS[MY_DECK.ally]}</b> · <b>${cnt}</b> 张</span>
      </div>
      <div class="menu-btns">
        <button onclick="sfx('click');startBattle()">⚔ 开始对战</button>
        <button class="sec" onclick="sfx('click');deckBuilder()">🃏 卡组构筑 / 导入</button>
        <button class="sec" onclick="sfx('click');helpPanel()">📖 玩法说明</button>
      </div>
      <div class="menu-stats">
        <div><b>${DB.length}</b>真实卡牌</div>
        <div><b>9</b>大参战阵营</div>
        <div><b>3</b>条战线</div>
        <div><b>20</b>总部防御</div>
      </div>
      <div class="menu-note">非官方粉丝致敬作品 · 卡牌数据与卡面版权归 KARDS 所有 · <a href="../" class="menu-back">返回网站导航</a></div>
    </div>
    <div class="menu-showcase">
      <div class="menu-emblem"></div>
      <div class="showcase-glow"></div>
      <div class="show-card s0"><img src="cards/4m.webp" alt=""></div>
      <div class="show-card s1"><img src="cards/8O.webp" alt=""></div>
      <div class="show-card s2"><img src="cards/95.webp" alt=""></div>
      <div class="show-card s3"><img src="cards/iW.webp" alt=""></div>
    </div>`;
  ov.classList.remove('hidden');
}

/* ---------- 玩法说明 ---------- */
function helpPanel(){
  const card=(title,body)=>`<div class="help-card"><h3>${title}</h3>${body}</div>`;
  showOverlay(`
    <h2>玩法说明<small>FIELD MANUAL · 三线战场规则</small></h2>
    <div class="hint">从下到上：我方支援阵线 → 前线 → 敌方支援阵线。每条战线最多 5 张牌（含总部），支援阵线最多 4 个单位。</div>
    <div class="help-grid">
      ${card('三线战场',`总部位于己方支援阵线，初始 <b>20</b> 防御，降到 0 即败。单位从手牌部署到<b>己方支援阵线</b>，地面单位需进军<b>前线</b>才能攻击敌方支援线；空军可从支援线直接攻击，并直击总部。`)}
      ${card('部署与进军',`点击手牌再点我方支援线，或直接拖拽部署。选中地面单位后点击<b>前线</b>进军；敌方控制前线时须先清空敌军。前排最多 5 个单位。`)}
      ${card('指挥点 / 行动费',`每回合指挥点 +1（上限 12）。卡面左上大数字为<b>部署费</b>，⚡ 小数字为<b>行动费</b>；进军与攻击各支付一次行动费。`)}
      ${card('行动次数',`步兵、炮兵、战斗机、轰炸机每回合 <b>1 次行动</b>（移动或攻击二选一）；<b>坦克</b>每回合可移动 1 次并攻击 1 次；<b>奋战</b>可攻击 2 次；<b>闪击</b>部署当回合即可行动。`)}
      ${card('攻击与反击',`点击我方单位 → 点击高亮敌方目标。炮兵与轰炸机进攻不承受反击；<b>伏击</b>每回合首次被攻击先反击；<b>冲击</b>首次攻击免受反击；<b>重甲 X</b> 被单位攻击减伤 X。`)}
      ${card('对战关键词',`<span class="k">守护</span> 保护相邻单位及总部；<span class="k">烟幕</span> 移动/攻击前无法被单位攻击；<span class="k">动员</span> 回合开始 +1+1，受伤后失去；<span class="k">钳击/羁绊/山地</span> 与友军联动获得加成；<span class="k">收缴</span> 击杀敌方单位获得 1/1 复制。`)}
      ${card('状态与修复',`<span class="k">抑制</span>：失去所有词条与加成，数值复位（回手解除）；<span class="k">压制</span>：不能移动或攻击，下回合解除；<span class="k">修复/完全修复</span>：单位恢复为全新状态并保留加成；<span class="k">免疫</span>：不受伤害。`)}
      ${card('反制 / 情报 / 隐蔽',`反制卡（❓）支付费用后隐藏于反制区，满足条件时在对手回合自动触发。隐蔽单位以卡背显示、无法被指向，攻击或被攻击后揭示；情报可显示对手若干张手牌。`)}
      ${card('重新调度',`开局一次换牌机会：点击要替换的起手牌标记，再确认换牌或跳过，保持起手牌。`)}
      ${card('操作方式',`拖拽手牌到我方支援线部署，或点击手牌再点支援线。点击我方单位 → 点前线进军；点击我方单位 → 点高亮敌人攻击；也可直接把单位拖到目标。卡组构筑页可点击或拖拽收藏卡牌加入卡组。`)}
      ${card('卡组码',`<b>%%主国盟国|1张ID;2张ID;3张ID;4张ID</b> —— 支持导入任意真实 KARDS 卡组码，自动解析主国、盟国与全部卡牌。`)}
      ${card('快捷键',`<span class="k">Esc</span> 取消目标选择或关闭当前选择模式；点击空白处可取消选中。卡牌上悬停可查看完整效果与预计伤害。`)}
    </div>
    <div class="panel-actions"><button class="pri" onclick="sfx('click');mainMenu()">返回主菜单</button></div>`);
}

/* ---------- 自动构筑（切换国家时生成合法 40 张卡组） ---------- */
function _capOf(c){return c.r==='Elite'?1:(c.r==='Special'?2:(c.r==='Limited'?3:4));}
function autoDeck(main,ally){
  const counts={};
  const total=()=>Object.values(counts).reduce((a,b)=>a+b,0);
  const addFrom=(pool,limit)=>{
    let added=0,guard=0;
    const order=[...pool].sort(()=>Math.random()-.5);
    while(added<limit&&guard++<24){
      let any=false;
      for(const c of order){
        if(added>=limit)break;
        const cap=_capOf(c),cur=counts[c.i]||0;
        if(cur<cap){counts[c.i]=cur+1;added++;any=true;}
      }
      if(!any)break;
    }
    return added;
  };
  const valid=c=>c.t!=='counter'&&c.t!=='order'&&c.x!=='OnlySpawnable'&&c.c<=9;
  const mainPool=DB.filter(c=>c.f===main&&valid(c));
  const allyPool=(ally!==main)?DB.filter(c=>c.f===ally&&valid(c)):[];
  if(allyPool.length)addFrom(allyPool,12);
  addFrom(DB.filter(c=>c.f===main&&valid(c)&&c.x==='Base'),40-total());
  if(total()<40)addFrom(mainPool,40-total());
  if(total()<40)addFrom(allyPool,40-total());
  if(total()<40)addFrom(DB.filter(c=>c.f===main&&c.t!=='counter'&&c.x!=='OnlySpawnable'&&c.c<=12),40-total());
  return counts;
}

/* ---------- 卡组构筑 ---------- */
let COLL_FILTER='all';
let COLL_LIMIT=60;
function saveDeck(){try{localStorage.setItem('kards_deck_v1',JSON.stringify(MY_DECK));}catch(e){}}
function nationBtns(role){
  return Object.entries(NATIONS).filter(([k])=>+k<=9)
    .map(([k,v])=>`<button class="np-btn ${+k===MY_DECK[role]?'on':''}" onclick="pickNation('${role}',${k})">${flagSVG(+k)}${v}</button>`).join('');
}
function deckRowsHTML(){
  const rows=Object.entries(MY_DECK.counts||{}).sort((a,b)=>{
    const A=BYIMP[a[0]],B=BYIMP[b[0]];
    return ((A&&A.c)||0)-((B&&B.c)||0)||((A&&A.n)||'').localeCompare((B&&B.n)||'');
  });
  if(!rows.length)return '<div class="hint" style="margin:18px 0">卡组为空 · 从右侧收藏中添加卡牌</div>';
  return rows.map(([id,n])=>{
    const c=BYIMP[id]||makeCard(id);
    const src=imgSrc(c,120);
    return `<div class="deck-row" data-imp="${id}">
      <span class="n">${n}×</span>
      <span class="thumb ${src?'':'noimg'}">${src?`<img class="thumb-img" data-imp="${id}" src="${src}" loading="lazy" alt="">`:''}</span>
      <span class="cn">${esc(c.n)}</span>
      <span class="tag">${c.c}K · ${UT[c.t]||''}</span>
    </div>`;
  }).join('');
}
function collRowsHTML(){
  const list=DB.filter(c=>(c.f===MY_DECK.main||c.f===MY_DECK.ally)&&c.x!=='OnlySpawnable')
    .filter(c=>{
      if(COLL_FILTER==='unit')return c.t!=='order'&&c.t!=='counter';
      if(COLL_FILTER==='order')return c.t==='order';
      if(COLL_FILTER==='counter')return c.t==='counter';
      return true;
    })
    .sort((a,b)=>(a.c||0)-(b.c||0)||(a.n||'').localeCompare(b.n||''));
  const total=list.length;
  const shown=list.slice(0,COLL_LIMIT);
  const rows=shown.map(c=>{
    const src=imgSrc(c,140);
    const owned=(MY_DECK.counts||{})[c.i]||0;
    const cap=c.r==='Elite'?1:(c.r==='Special'?2:(c.r==='Limited'?3:4));
    return `<div class="coll-row" data-imp="${c.i}" title="${esc(c.n)} · ${esc(c.e||'')}">
      <span class="mini ${src?'':'noimg'}">${src?`<img class="mini-img" data-imp="${c.i}" src="${src}" loading="lazy" alt="">`:''}<span class="mc">${c.c}</span></span>
      <span class="meta"><span class="cn">${esc(c.n)}</span><span class="tag">${UT[c.t]||''} · ${owned}/${cap}</span></span>
    </div>`;
  }).join('');
  const more=total>shown.length?`<button class="np-btn" style="grid-column:1/-1;justify-content:center" onclick="COLL_LIMIT+=60;deckBuilder()">显示更多（还有 ${total-shown.length} 张）</button>`:'';
  return {html:rows+more,total};
}
function deckBuilder(){
  const code=encodeDeck(MY_DECK.main,MY_DECK.ally,MY_DECK.counts||{});
  const coll=collRowsHTML();
  const filters=[['all','全部'],['unit','单位'],['order','指令'],['counter','反制']]
    .map(([k,v])=>`<button class="${COLL_FILTER===k?'on':''}" onclick="COLL_FILTER='${k}';COLL_LIMIT=60;deckBuilder()">${v}</button>`).join('');
  showOverlay(`
    <h2>卡组构筑<small>DECK BUILDER</small></h2>
    <div class="hint">主国 + 盟国 · 40 张卡组 · 支持 KARDS 官方卡组码导入</div>
    <div class="db-top">
      <div class="nation-picker">
        <div class="np-line"><div class="np-label">主国 MAIN</div><div class="np-row">${nationBtns('main')}</div></div>
        <div class="np-line"><div class="np-label">盟国 ALLY</div><div class="np-row">${nationBtns('ally')}</div></div>
      </div>
      <div class="deck-meta" id="deckStats"></div>
    </div>
    <div class="deck-area">
      <div class="deck-col">
        <div class="col-title">卡组码 <span>KARDS DECK CODE</span></div>
        <textarea id="codeIn" spellcheck="false" placeholder="%%41|...">${esc(code)}</textarea>
        <div class="code-actions">
          <button onclick="importCode()">导入卡组码</button>
          <button onclick="pasteCode()">从剪贴板导入</button>
          <button onclick="copyCode()">复制当前码</button>
        </div>
        <div class="col-title">当前卡组 <span>点击移除 · 可拖入添加</span></div>
        <div class="deck-preview" id="deckPreview">${deckRowsHTML()}</div>
      </div>
      <div class="deck-col">
        <div class="col-title">收藏 <span>点击或拖拽加入卡组</span></div>
        <div class="coll-tools">${filters}<span style="font-size:10px;color:#8c8b76;margin-left:auto">可选 ${coll.total} 张</span></div>
        <div class="coll-list" id="collList">${coll.html}</div>
      </div>
    </div>
    <div class="panel-actions">
      <button class="pri" onclick="sfx('click');if(!deckValidity().over.length&&deckValidity().n===40){startBattle()}else{if(deckValidity().n!==40){toast('⚠ 卡组应为 40 张（当前 '+deckValidity().n+' 张）');sfx('error');return}if(deckValidity().over.length){toast('⚠ 同名卡超出上限：'+deckValidity().over[0]);sfx('error');return}startBattle()}">⚔ 使用此卡组对战</button>
      <button onclick="sfx('click');mainMenu()">返回主菜单</button>
    </div>`);
  updDeckStats();
  bindDeckUI();
}
function deckValidity(){
  const c=MY_DECK.counts||{};const n=Object.values(c).reduce((a,b)=>a+b,0);
  let ally=0;const over=[];
  for(const[id,k]of Object.entries(c)){
    const d=BYIMP[id];if(!d)continue;
    if(d.f===MY_DECK.ally)ally+=k;
    const cap=d.r==='Elite'?1:(d.r==='Special'?2:(d.r==='Limited'?3:4));
    if(k>cap)over.push(d.n);
  }
  return {n,ally,over};
}
function updDeckStats(){
  const el=$('#deckStats');if(!el)return;
  const v=deckValidity();
  const known=Object.keys(MY_DECK.counts||{}).filter(k=>BYIMP[k]).length;
  const counts=MY_DECK.counts||{};
  let totalCost=0,totalCards=0;const curve=Array(8).fill(0);
  for(const[id,k]of Object.entries(counts)){
    const c=BYIMP[id];if(!c)continue;
    const cc=c.c||0;totalCost+=cc*k;totalCards+=k;
    curve[Math.min(7,Math.max(0,cc))]+=k;
  }
  const avg=totalCards?(totalCost/totalCards).toFixed(1):'0.0';
  const maxC=Math.max(1,...curve);
  const bars=curve.map((n,i)=>`<i title="${i===7?'7+':i} 费：${n} 张" style="height:${Math.max(3,Math.round(n/maxC*100))}%"></i>`).join('');
  el.innerHTML=`
    <div class="dm-chip ${v.n===40?'ok':'warn'}">卡组 <b>${v.n}/40</b></div>
    <div class="dm-chip ${v.ally<=12?'ok':'warn'}">盟国 <b>${v.ally}/12</b></div>
    <div class="dm-chip">已识别 <b>${known}</b> 种</div>
    <div class="dm-chip">平均费用 <b>${avg}</b></div>
    ${v.over.length?`<div class="dm-chip warn">同名超限 <b>${v.over.length}</b></div>`:''}
    <div class="dm-curve" title="指挥点费用曲线（0–7+）">${bars}</div>`;
}
function addDeckCard(imp){
  const d=BYIMP[imp];if(!d)return;
  const cnt=MY_DECK.counts||(MY_DECK.counts={});
  const cap=d.r==='Elite'?1:(d.r==='Special'?2:(d.r==='Limited'?3:4));
  const cur=cnt[imp]||0,n=Object.values(cnt).reduce((a,b)=>a+b,0);
  if(cur>=cap){toast('⚠ 同名卡已达上限 '+cap);sfx('error');return;}
  if(n>=40){toast('⚠ 卡组已满 40 张');sfx('error');return;}
  cnt[imp]=cur+1;saveDeck();deckBuilder();sfx('play');
}
function removeDeckCard(imp){
  const cnt=MY_DECK.counts||{};if(!cnt[imp])return;
  cnt[imp]--;if(!cnt[imp])delete cnt[imp];
  saveDeck();deckBuilder();sfx('click');
}
function bindDeckUI(){
  const cl=$('#collList'),dp=$('#deckPreview');if(!cl)return;
  cl.querySelectorAll('.coll-row').forEach(n=>{
    n.draggable=true;
    n.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',n.dataset.imp);e.dataTransfer.effectAllowed='copy';});
    n.onclick=()=>addDeckCard(n.dataset.imp);
  });
  if(!dp)return;
  dp.querySelectorAll('.deck-row').forEach(n=>{n.onclick=()=>removeDeckCard(n.dataset.imp);});
  dp.addEventListener('dragover',e=>{e.preventDefault();dp.classList.add('drop-target');});
  dp.addEventListener('dragleave',()=>dp.classList.remove('drop-target'));
  dp.addEventListener('drop',e=>{e.preventDefault();dp.classList.remove('drop-target');const id=e.dataTransfer.getData('text/plain');if(id)addDeckCard(id);});
}
function pickNation(role,k){
  if(role==='main')MY_DECK.main=k;else MY_DECK.ally=k;
  MY_DECK.counts=autoDeck(MY_DECK.main,MY_DECK.ally);
  COLL_LIMIT=60;saveDeck();deckBuilder();sfx('click');
}
function importCode(){
  const d=decodeDeck($('#codeIn').value);
  if(!d){toast('❌ 卡组码格式无效（需以 %% 开头）');sfx('error');return;}
  MY_DECK={main:d.main,ally:d.ally,counts:d.counts};
  COLL_LIMIT=60;saveDeck();deckBuilder();
  const known=Object.keys(d.counts).filter(k=>BYIMP[k]).length;
  toast(`✅ 已导入 ${NATIONS[d.main]} + ${NATIONS[d.ally]} · ${d.total} 张 · 识别 ${known} 种卡牌`);sfx('click');
}
function copyCode(){
  const code=encodeDeck(MY_DECK.main,MY_DECK.ally,MY_DECK.counts||{});
  const ta=$('#codeIn');if(ta)ta.value=code;
  try{navigator.clipboard.writeText(code);toast('✅ 已复制卡组码');}catch(e){toast('卡组码：'+code);}
  sfx('click');
}
function pasteCode(){
  if(!navigator.clipboard||!navigator.clipboard.readText){toast('浏览器不支持读取剪贴板，请手动粘贴');return;}
  navigator.clipboard.readText().then(t=>{
    if(!t||!t.trim()){toast('剪贴板为空');return;}
    $('#codeIn').value=t.trim();importCode();
  }).catch(()=>toast('无法读取剪贴板，请手动粘贴'));
}

/* ---------- 胜负结算 ---------- */
function checkEnd(){
  if(G.over)return;
  if(G.E.hq<=0){
    G.over=true;sfx('win');render();
    setTimeout(()=>showOverlay(`
      <div class="result-badge win">★</div>
      <h2 class="result-title">胜 利<small>VICTORY</small></h2>
      <div class="hint">敌方总部已被摧毁！你在第 ${G.round} 回合赢得了这场战役。</div>
      <div class="panel-actions"><button class="pri" onclick="sfx('click');startBattle()">⚔ 再战一局</button><button onclick="sfx('click');mainMenu()">返回主菜单</button></div>`),650);
    return;
  }
  if(G.P.hq<=0){
    G.over=true;sfx('lose');render();
    setTimeout(()=>showOverlay(`
      <div class="result-badge lose">☠</div>
      <h2 class="result-title">战 败<small>DEFEAT</small></h2>
      <div class="hint">我方总部失守，重整旗鼓再战。</div>
      <div class="panel-actions"><button class="pri" onclick="sfx('click');startBattle()">⚔ 再战一局</button><button onclick="sfx('click');mainMenu()">返回主菜单</button></div>`),650);
  }
}

/* ---------- 顶栏与初始化 ---------- */
function updateSoundBtn(){
  const b=$('#btnSound');if(b)b.textContent='音效：'+(SOUND_ON?'开':'关');
}
function bindTopbar(){
  const bm=$('#btnMenu'),bh=$('#btnHelp'),bs=$('#btnSound');
  if(bm)bm.onclick=()=>{
    if(G&&!G.over&&G.turn==='enemy'){toast('⏳ 敌军行动中，请稍候…');sfx('error');return;}
    sfx('click');mainMenu();
  };
  if(bh)bh.onclick=()=>{sfx('click');helpPanel();};
  if(bs)bs.onclick=()=>{
    SOUND_ON=!SOUND_ON;
    try{localStorage.setItem('kards_sound_v1',SOUND_ON?'1':'0');}catch(e){}
    updateSoundBtn();if(SOUND_ON)sfx('click');
  };
}
let _resizeTimer=null;
window.addEventListener('resize',()=>{
  clearTimeout(_resizeTimer);
  _resizeTimer=setTimeout(()=>{if(G)render();},160);
});
document.addEventListener('error',e=>{
  const img=e.target;
  if(img&&img.tagName==='IMG'&&(img.classList.contains('img')||img.classList.contains('thumb-img')||img.classList.contains('mini-img'))){
    imgErr(img);
  }
},true);

/* 读取本地保存的卡组 */
try{
  const saved=JSON.parse(localStorage.getItem('kards_deck_v1')||'null');
  if(saved&&NATIONS[saved.main]&&NATIONS[saved.ally]&&saved.counts&&Object.keys(saved.counts).length){
    MY_DECK={main:saved.main,ally:saved.ally,counts:saved.counts};
  }
}catch(e){}

bindTopbar();
updateSoundBtn();
mainMenu();
