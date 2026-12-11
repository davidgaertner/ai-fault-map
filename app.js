(function(){
  'use strict';
  var DAY = 86400000;
  var VIEWS = {
    CA:  [[42,-128],[58,-55]],
    US:  [[24.5,-125],[49.5,-66.5]],
    ALL: [[24.5,-141],[70,-52]]
  };
  var PROV = {AB:'Alberta',BC:'British Columbia',MB:'Manitoba',NB:'New Brunswick',NL:'Newfoundland and Labrador',NS:'Nova Scotia',NT:'Northwest Territories',NU:'Nunavut',ON:'Ontario',PE:'Prince Edward Island',QC:'Quebec',SK:'Saskatchewan',YT:'Yukon'};
  var STATES = {AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};
  var CONF_LABEL = {confirmed:'Confirmed',reported:'Reported',suspected:'Suspected'};
  var KIND_LABEL = {tool:'AI as the tool',actor:'AI as the actor',unspecified:'AI named, role not said'};
  var STATE_LABEL = {'new':'New',ongoing:'Ongoing',historical:'Historical'};

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function day(s){var p=String(s).split('-');return Date.UTC(+p[0],(+p[1]||1)-1,+p[2]||1);}
  function fmt(s){
    if(!s) return '';
    var p=String(s).split('-'), m=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return (p[2]?(+p[2])+' ':'')+m[(+p[1]||1)-1]+' '+p[0];
  }
  function today(){var d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());}
  var SECTORS={health:'Hospitals and health',government:'Cities and governments',schools:'Schools',banks:'Banks and payments',telecom:'Telecom',retail:'Retail',other:'Other'};
  var sector='ALL';
  var RANK={withdrawn:0,suspected:1,reported:2,confirmed:3};
  function trailMoves(e){
    var t=e.trail||[], down=false, up=false;
    for(var i=1;i<t.length;i++){
      var a=RANK[t[i-1].level], b=RANK[t[i].level];
      if(b<a) down=true; if(b>a) up=true;
    }
    return {down:down,up:up};
  }
  var START=day('2026-05-12'), ref=null; // ref = slider date (ms); null = today
  function now(){return ref==null?today():ref;}
  function stateOf(e){
    var n=now(), last=Math.min(day(e.last_update||e.first_reported), n);
    if(n-day(e.first_reported)<=7*DAY) return 'new';
    if((e.resolved && ref==null) || (e.resolved && n>=day(e.last_update||e.first_reported)) || n-last>90*DAY) return 'historical';
    return 'ongoing';
  }
  function confOf(e){
    if(ref==null||!e.trail||!e.trail.length) return e.confidence;
    var c=null; e.trail.forEach(function(t){if(day(t.date)<=ref && t.level!=='withdrawn') c=t.level;});
    return c||e.confidence;
  }
  function visible(e){return ref==null || day(e.first_reported)<=ref;}

  var map = L.map('map',{zoomControl:true,minZoom:2,worldCopyJump:true});
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:18,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  map.fitBounds(VIEWS.CA);

  var cluster = L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:40,spiderfyOnMaxZoom:true});
  map.addLayer(cluster);
  var all=[], view='CA';

  function icon(e){
    return L.divIcon({className:'',iconSize:[18,18],iconAnchor:[9,9],
      html:'<div class="fm '+e.kind+' c-'+e._conf+' s-'+e._state+'"><i></i></div>'});
  }

  var REACH_LABEL={local:'Local',regional:'Province or state',national:'Nationwide'};
  function render(){
    cluster.clearLayers();
    var tray={CA:[],US:[]};
    all.forEach(function(e){
      if(!visible(e)) return;
      e._state=stateOf(e); e._conf=confOf(e);
      if(view!=='ALL' && e.country!==view) return;
      if(sector!=='ALL' && (e.sectors||[]).indexOf(sector)<0) return;
      if(e.reach==='national'){ tray[e.country].push(e); return; }
      var m=L.marker([e.lat,e.lng],{icon:icon(e),title:e.title,keyboard:true});
      m.bindTooltip('<b>'+esc(e.title)+'</b><br>'+esc(e.place)+' · '+STATE_LABEL[e._state]+' · '+CONF_LABEL[e._conf],{className:'ft',direction:'top',offset:[0,-8]});
      m.on('click',function(){showDetail(e);});
      cluster.addLayer(m);
    });
    var t=document.getElementById('tray'), h='';
    ['CA','US'].forEach(function(cc){
      if(!tray[cc].length) return;
      h+='<div class="trayrow"><span class="traylab">Nationwide in '+(cc==='CA'?'Canada':'the US')+'</span>'+tray[cc].map(function(e){
        return '<button type="button" class="chip" data-id="'+esc(e.id)+'" title="'+esc(e.title)+' · '+STATE_LABEL[e._state]+' · '+CONF_LABEL[e._conf]+'"><span class="fm mini '+e.kind+' c-'+e._conf+' s-'+e._state+'"><i></i></span>'+esc(e.short||e.victim.split(' (')[0])+'</button>';
      }).join('')+'</div>';
    });
    t.innerHTML=h; t.hidden=!h;
    t.querySelectorAll('.chip').forEach(function(b){b.onclick=function(){showDetail(all.filter(function(x){return x.id===b.getAttribute('data-id');})[0]);};});
  }

  function showDetail(e){
    var d=document.getElementById('detail');
    var c=e.ai_claim||{};
    var h='<button class="close" type="button">Close</button>';
    h+='<h2>'+esc(e.title)+'</h2>';
    h+='<p class="meta">'+(e.reach==='national'?'Headquartered in ':'')+esc(e.place)+' · '+(e.sectors||[]).map(function(k){return SECTORS[k]||k;}).join(', ')+' ('+esc(e.sector)+')'+'<br>First reported '+fmt(e.first_reported)+(e.last_update&&e.last_update!==e.first_reported?' · last update '+fmt(e.last_update):'')+'</p>';
    h+='<p><span class="tag '+e.confidence+'">'+CONF_LABEL[e.confidence]+'</span><span class="tag plain">'+KIND_LABEL[e.kind]+'</span><span class="tag plain">'+STATE_LABEL[e._state]+'</span></p>';
    h+='<p><b>'+esc(e.victim)+'.</b> '+esc(e.disruption)+'</p>';
    h+='<div class="claim">'+(c.quote?'<q>'+esc(c.quote)+'</q>':'<i>No direct statement naming AI.</i>')+'<span class="who">Who says AI was involved: '+esc(c.who)+'</span></div>';
    if(e.note) h+='<div class="note"><b>Our note.</b> '+esc(e.note)+'</div>';
    if(e.unchecked&&e.unchecked.length) h+='<p class="flag">Unchecked: '+e.unchecked.map(esc).join(' ')+'</p>';
    if(e.trail&&e.trail.length){
      h+='<h3>Claim trail</h3><ol class="trail">'+e.trail.map(function(t){
        var lv=t.level==='withdrawn'?'<span class="tag withdrawn">Walked back</span>':'<span class="tag '+t.level+'">'+CONF_LABEL[t.level]+'</span>';
        return '<li><span class="d">'+fmt(t.date)+'</span> '+lv+' <b>'+esc(t.who)+'</b>: '+esc(t.said)+(t.url?' <a href="'+esc(t.url)+'" target="_blank" rel="noopener">source</a>':'')+'</li>';
      }).join('')+'</ol>';
    }
    h+='<h3>Sources</h3><ol class="srcs">'+(e.sources||[]).map(function(s){
      return '<li><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.title)+'</a>, '+esc(s.outlet)+(s.date?', '+fmt(s.date):'')+(s.lang==='fr'?' <i>(in French)</i>':'')+(s.paywalled?' <i>(paywalled)</i>':'')+((e.archives||{})[s.url]?' · <a href="'+esc(e.archives[s.url])+'" target="_blank" rel="noopener">archived copy</a>':'')+(s.type==='security-firm'?' <i>(security firm)</i>':'')+'</li>';
    }).join('')+'</ol>';
    if(e.group){
      var sibs=all.filter(function(x){return x.group===e.group && x.id!==e.id;});
      if(sibs.length) h+='<p class="method">Part of a wave of '+(sibs.length+1)+' linked entries on this map.</p>';
    }
    d.innerHTML=h; d.hidden=false;
    d.querySelector('.close').onclick=function(){d.hidden=true;};
    document.getElementById('panel').scrollTop=0;
  }

  function counts(){
    var t={confirmed:0,reported:0,suspected:0}, seen={}, claims=[];
    // A wave that rests on one attribution counts as one claim: same group, same level, same quoted claim.
    all.forEach(function(e){
      var c=e.ai_claim||{};
      var key=e.group ? e.group+'|'+e.confidence+'|'+(c.who||'')+'|'+(c.quote||'') : e.id;
      if(seen[key]) return; seen[key]=1; claims.push(e);
    });
    claims.forEach(function(e){t[e.confidence]++;});
    var hq={CA:{},US:{}}, aff={CA:{},US:{}}, nat={CA:0,US:0}, tot={CA:0,US:0};
    all.forEach(function(e){
      var c=e.country; tot[c]++;
      hq[c][e.region]=(hq[c][e.region]||0)+1;
      if(e.reach==='national') nat[c]++; else aff[c][e.region]=(aff[c][e.region]||0)+1;
    });
    document.getElementById('tally').innerHTML=['confirmed','reported','suspected'].map(function(k){
      return '<div class="'+k+'"><b>'+t[k]+'</b><span>'+CONF_LABEL[k]+'</span></div>';}).join('');
    var down=0, up=0;
    claims.forEach(function(e){var m=trailMoves(e); if(m.down) down++; if(m.up) up++;});
    document.getElementById('claimnote').textContent=all.length+' places, '+claims.length+' distinct AI claims. A wave that rests on one attribution counts as one claim.';
    document.getElementById('moves').innerHTML='AI claims later walked back: <b>'+down+'</b><br>AI claims later firmed up: <b>'+up+'</b>';
    function table(cc,names,keys){
      var head='<tr class="hd"><td></td><td class="n">Head&shy;quartered</td><td class="n">Affected</td></tr>';
      var body=keys.map(function(k){return '<tr><td>'+esc(names[k]||k)+'</td><td class="n">'+(hq[cc][k]||0)+'</td><td class="n">'+(aff[cc][k]||0)+'</td></tr>';}).join('');
      return head+body+'<tr><td>Nationwide</td><td class="n">–</td><td class="n">'+nat[cc]+'</td></tr><tr class="total"><td>Entries</td><td class="n">'+tot[cc]+'</td><td class="n">'+tot[cc]+'</td></tr>';
    }
    document.getElementById('counts-ca').innerHTML=table('CA',PROV,Object.keys(PROV));
    var usKeys=Object.keys(STATES).filter(function(k){return hq.US[k]||aff.US[k];}).sort(function(a,b){return ((hq.US[b]||0)+(aff.US[b]||0))-((hq.US[a]||0)+(aff.US[a]||0))||a.localeCompare(b);});
    document.getElementById('counts-us').innerHTML=table('US',STATES,usKeys);
    var sec={};
    all.forEach(function(e){(e.sectors||[]).forEach(function(k){sec[k]=(sec[k]||0)+1;});});
    document.getElementById('counts-sector').innerHTML=Object.keys(SECTORS).map(function(k){
      return '<tr><td>'+SECTORS[k]+'</td><td class="n">'+(sec[k]||0)+'</td></tr>';}).join('');
  }

  document.querySelectorAll('.switch button').forEach(function(b){
    b.addEventListener('click',function(){
      view=b.getAttribute('data-view');
      document.querySelectorAll('.switch button').forEach(function(x){x.classList.toggle('on',x===b);});
      map.fitBounds(VIEWS[view]);
      render();
    });
  });

  var sel=document.getElementById('sector');
  sel.innerHTML='<option value="ALL">All sectors</option>'+Object.keys(SECTORS).map(function(k){return '<option value="'+k+'">'+SECTORS[k]+'</option>';}).join('');
  sel.addEventListener('change',function(){sector=sel.value;render();});

  var slider=document.getElementById('slider'), playBtn=document.getElementById('play'), dlab=document.getElementById('tdate'), timer=null;
  var SPAN=Math.round((today()-START)/DAY);
  slider.max=SPAN; slider.value=SPAN;
  function setDay(v){
    v=+v; slider.value=v;
    ref = v>=SPAN ? null : START+v*DAY;
    var d=new Date(ref==null?today():ref);
    dlab.textContent=(ref==null?'Today, ':'')+fmt(d.toISOString().slice(0,10));
    render();
  }
  slider.addEventListener('input',function(){stop();setDay(slider.value);});
  function stop(){if(timer){clearInterval(timer);timer=null;playBtn.textContent='Play';}}
  playBtn.addEventListener('click',function(){
    if(timer){stop();return;}
    if(+slider.value>=SPAN) setDay(0);
    playBtn.textContent='Pause';
    timer=setInterval(function(){
      var v=Math.min(SPAN,+slider.value+2); setDay(v); if(v>=SPAN) stop();
    },120);
  });

  fetch('data/baseline.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(b){
    document.getElementById('baseline').innerHTML='<p>'+esc(b.note)+'</p>'+b.items.map(function(i){
      return '<p><b>'+(i.country==='CA'?'Canada':'United States')+': '+esc(i.figure)+'</b> '+esc(i.label)+', '+esc(i.period)+'. <i>'+esc(i.caveat)+'</i> <a href="'+esc(i.url)+'" target="_blank" rel="noopener">'+esc(i.source)+'</a></p>';
    }).join('');
  }).catch(function(){});

  fetch('data/events.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(data){
    document.getElementById('updated').textContent=fmt(data.updated);
    all=(data.incidents||[]).map(function(e){e._state=stateOf(e);e._conf=e.confidence;return e;});
    counts(); setDay(SPAN);
    function fromHash(){
      var h=decodeURIComponent(location.hash.slice(1));
      var hit=all.filter(function(e){return e.id===h;})[0];
      if(!hit) return;
      if(view!=='ALL'&&hit.country!==view){document.querySelector('.switch button[data-view=ALL]').click();}
      showDetail(hit); setTimeout(function(){map.setView([hit.lat,hit.lng],9,{animate:false});},350);
    }
    fromHash(); window.addEventListener('hashchange',fromHash);
    if(data.excluded&&data.excluded.length){
      document.getElementById('excluded-wrap').innerHTML='<b>Looked at and left off:</b> '+data.excluded.map(function(x){return esc(x.what)+' ('+esc(x.why)+')';}).join('; ')+'.';
    }
  }).catch(function(){
    document.getElementById('overview').insertAdjacentHTML('afterbegin','<p class="flag">The incident data could not be loaded.</p>');
  });
})();
