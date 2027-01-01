(function(){
  'use strict';
  var DAY = 86400000;
  // Correction form (Google Form, no account needed). Empty = GitHub Issues only.
  var CORRECTION_FORM = 'https://docs.google.com/forms/d/1JIv7ZdHqwdOipq6hl0pCJv4iR64pZw2vaXBolDCiAcw/viewform';
  var ISSUES = 'https://github.com/davidgaertner/ai-fault-map/issues/new';
  var VIEWS = { CA:[[42,-128],[58,-55]], US:[[24.5,-125],[49.5,-66.5]], ALL:[[24.5,-141],[70,-52]] };
  var PROV = {AB:'Alberta',BC:'British Columbia',MB:'Manitoba',NB:'New Brunswick',NL:'Newfoundland and Labrador',NS:'Nova Scotia',NT:'Northwest Territories',NU:'Nunavut',ON:'Ontario',PE:'Prince Edward Island',QC:'Quebec',SK:'Saskatchewan',YT:'Yukon'};
  var STATES = {AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};
  var SECTORS = {health:'Hospitals and health',government:'Cities and governments',schools:'Schools',banks:'Banks and payments',telecom:'Telecom',retail:'Retail',other:'Other'};
  var KIND_LABEL = {tool:'AI as the tool',actor:'AI as the actor',target:'AI as the target',unspecified:'AI named, role not explained'};
  var STATE_LABEL = {'new':'New','ongoing':'Service not fully back','resolved':'Restored, or no outage','quiet':'No public update in 90 days'};
  var REACH_LABEL = {local:'Local',regional:'Province or state',national:'Nationwide'};
  var ROLE_LABEL = {government:'Government statement',affected_org:'Affected organization',ai_developer:'AI developer',security_vendor:'Security source',investigator:'Investigator',news_outlet:'News outlet',wire:'Wire service',court:'Court filing',unknown:'Unattributed'};
  var DISC_LABEL = {named:'on the record',role_described:'unnamed source',unattributed:'no source given'};
  var TERMS = {
    first:'The first time anyone said in public that AI was involved.',
    quotes:'Repeats an earlier statement word for word.',
    paraphrases:'Restates an earlier statement in its own words. No new evidence.',
    translates:'Puts an earlier statement into another language.',
    republishes:'Runs an earlier article again, as a wire story or syndicated copy.',
    adds_independent_evidence:'Brings evidence of its own, not just an earlier statement.',
    revises:'The speaker or the record changes the account of what happened.',
    disputes:'Says the earlier claim is wrong.',
    withdraws:'Takes the claim back.',
    unclear:'We cannot tell whether this draws on an earlier statement or stands on its own.',
    headline:'The words come from a headline, written by an editor, not from the body of the article.',
    article_body:'The words come from the text of the article.',
    statement:'The words come from the speaker\'s own statement.',
    report:'The words come from a published report.',
    status_page:'The words come from a service status page.',
    court_filing:'The words come from a court filing.',
    basis:'What the speaker said about how they know AI was involved. "Not said" means they gave no evidence.',
    ai_role:'What the AI did in the attack, as far as the sources say: helped prepare it, made what was sent (phishing, fake voices or video), or ran during the attack. "Not stated" when no source says.',
    directed:'Who was steering the attack, as far as the sources say: people using AI as an aid, people who set an AI agent going to carry out steps on its own, no one (the AI caused harm no person directed), or not stated.',
    evidence:'What kind of evidence has been shown for the AI link: the AI provider\'s own records, logs or tools recovered from the attack, the victim\'s records matched to AI output, or inference from speed or style. "Not disclosed" when none has been shown.',
    wave_link:'How this attack is tied to the wave\'s AI claim: named by the person who made the claim, named in the same reporting, or linked only because it happened at the same time. Timing-only entries are marked suspected.',
    victim:'Whether the organization that was attacked has itself said AI was involved. For a government body, its own statements count.',
    claim:'An original AI claim is the first time someone said AI was involved, plus everyone who repeated it.'
  };
  function term(label,key){ return '<a class="term" href="method.html#terms" target="_blank" rel="noopener" title="'+esc(TERMS[key]||'')+'">'+esc(label)+'</a>'; }
  var REL_LABEL = {first:'First public claim',quotes:'Quotes',paraphrases:'Paraphrases',translates:'Translates',republishes:'Republishes',adds_independent_evidence:'Adds independent evidence',revises:'Revises',disputes:'Disputes',withdraws:'Withdraws',unclear:'Relation unclear'};
  var PTYPE_LABEL = {statement:'statement',article_body:'article body',headline:'headline',report:'report',status_page:'status page',court_filing:'court filing'};
  var AIROLE_LABEL = {prepare:'Used to prepare the attack',content:'Used to make what was sent',execution:'Used while the attack ran',not_stated:'Not stated'};
  var DIR_LABEL = {person:'People, using AI as an aid',agent:'People set an AI agent going',no_one:'No one directed the harm',not_stated:'Not stated'};
  var EVID_LABEL = {provider_records:'The AI provider\'s own records',attack_records:'Attack logs or recovered tools',victim_matched:'Victim\'s records matched to AI output',inferred:'Inferred from speed or style',not_disclosed:'Not disclosed'};
  function byVictim(e,s){ return s.by_victim!=null ? !!s.by_victim : (s.claimant_role==='affected_org' || (s.claimant_role==='government' && (e.sectors||[]).indexOf('government')>=0)); }
  function victimLine(e){
    var ss=stmts(e).filter(function(s){return s.level;}); if(!ss.length) return '';
    var v=ss.filter(function(s){return byVictim(e,s);})[0];
    var t = v ? '<b>Yes.</b> '+esc(v.claimant)+', '+fmt(v.date)+'.'
              : '<b>No.</b> The AI link '+(ss.length>1?'first came':'comes')+' from '+esc(ss[0].claimant)+'.';
    return '<dt>'+term('Victim named AI?','victim')+'</dt><dd>'+t+'</dd>';
  }
  var WLINK_LABEL={claimant:'Named by the source of the AI claim',same_report:'Named in the same reporting',timing:'Timing only'};
  function waveLine(e){ return e.group&&e.wave_link ? '<dt>'+term('Tied to the AI claim','wave_link')+'</dt><dd><b>'+esc(WLINK_LABEL[e.wave_link])+'.</b>'+(e.wave_link_note?' '+esc(e.wave_link_note):'')+'</dd>' : ''; }
  function days(a,b){ return Math.round((day(b)-day(a))/DAY); }
  var IMPACT_LINE={breach:'Data breach. No service outage reported.',fraud:'Fraud. No service outage reported.',unclear:'Disruption not confirmed.'};
  function serviceLine(e){
    if(!e.impact) return '';
    var t;
    if(e.impact!=='outage') t='<b>'+IMPACT_LINE[e.impact]+'</b>';
    else {
      var df=e.down_from, ao=e.status_as_of, ap=e.down_from_approx, st=e.service_status;
      if(st==='restored'){
        t='<b>Restored'+(e.restored_on?' '+fmt(e.restored_on):'')+'.</b>';
        if(df&&e.restored_on) t+=' Offline '+(ap?'about ':'')+days(df,e.restored_on)+' day'+(days(df,e.restored_on)===1?'':'s')+(ap?'':' (from '+fmt(df)+')')+'.';
        else if(!e.restored_on) t+=' The restoration date has not been published.';
      } else {
        t='<b>'+({partly_restored:'Partly restored',down:'Still down',unknown:'Not known whether service is back'}[st]||'Not known whether service is back')+'.</b>';
        if(df&&ao) t+=' Offline '+(ap?'roughly ':'at least ')+days(df,ao)+' days by '+fmt(ao)+(ap?'':' (from '+fmt(df)+')')+'.';
        if(ao && today()-day(ao)>7*DAY) t+=' No public update since '+fmt(ao)+'.';
      }
    }
    return '<p class="svc"><span class="sh2">Service:</span> '+t+(e.service_note?' '+esc(e.service_note):'')+'</p>';
  }
  function howHTML(e,past,isWave){
    if(!e.ai_role&&!e.evidence) return '';
    return '<dl class="how">'+(past?'<p class="pastnote">As known today.</p>':'')+victimLine(e)+(isWave?'':waveLine(e))+
      '<dt>'+term('AI\'s role','ai_role')+'</dt><dd><b>'+esc(AIROLE_LABEL[e.ai_role]||'Not stated')+'.</b>'+(e.role_note?' '+esc(e.role_note):'')+'</dd>'+
      (e.directed?'<dt>'+term('Who was directing it?','directed')+'</dt><dd><b>'+esc(DIR_LABEL[e.directed]||'Not stated')+'.</b>'+(e.directed_note?' '+esc(e.directed_note):'')+'</dd>':'')+
      '<dt>'+term('Evidence shown','evidence')+'</dt><dd><b>'+esc(EVID_LABEL[e.evidence]||'Not disclosed')+'.</b>'+(e.evidence_note?' '+esc(e.evidence_note):'')+(e.evidence==='provider_records'?' <span class="cav">An AI provider can see what happened on its own platform, not inside the victim\'s systems.</span>':'')+'</dd></dl>';
  }
  var STATUS_LABEL = {open:'No independent evidence published',corroborated:'Independently corroborated',disputed:'Disputed',narrowed:'Narrowed',withdrawn:'Withdrawn'};

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function day(s){var p=String(s).split('-');return Date.UTC(+p[0],(+p[1]||1)-1,+p[2]||1);}
  function fmt(s){ if(!s) return ''; var p=String(s).split('-'), m=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return (p[2]?(+p[2])+' ':'')+m[(+p[1]||1)-1]+' '+p[0]; }
  function today(){var d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());}

  var START=day('2026-05-12'), ref=null, view='CA', sector='ALL', levelF='ALL';
  var LEVEL_LABEL={confirmed:'Confirmed',reported:'Reported',suspected:'Suspected'}, LEVEL_DEF={confirmed:'An official or the victim says AI was used.',reported:'A credible outlet says so, citing investigators or security firms.',suspected:'AI has been floated, not established.'}, RANK={suspected:1,reported:2,confirmed:3};
  var all=[], ATTR={}, CHECKS={};
  function now(){return ref==null?today():ref;}
  function visible(e){return ref==null || day(e.first_reported)<=ref;}
  function stateOf(e){
    var n=now(), lastU=day(e.last_update||e.first_reported);
    if(n-day(e.first_reported)<=7*DAY) return 'new';
    if(e.impact && e.impact!=='outage') return 'resolved';
    if(e.impact==='outage'){ if(e.service_status==='restored' && n>=day(e.restored_on||e.status_as_of||e.last_update)) return 'resolved'; }
    else if(e.resolved && n>=lastU) return 'resolved';
    if(n-Math.min(lastU,n)>90*DAY) return 'quiet';
    return 'ongoing';
  }
  function stmts(e,all){
    var a=ATTR[e.attribution_id]||{statements:[]};
    return a.statements.filter(function(s){return (ref==null || day(s.date)<=ref) && (all || !s.only_for || s.only_for.indexOf(e.id)>=0);});
  }
  function levelOf(e){
    var best=null; stmts(e).forEach(function(s){ if(s.level&&(!best||RANK[s.level]>RANK[best])) best=s.level; });
    if(best&&e.level&&RANK[e.level]<RANK[best]) best=e.level;
    return best;
  }
  function leadStmt(e){
    var ss=stmts(e), l=levelOf(e);
    if(l) for(var i=0;i<ss.length;i++){ if(ss[i].level===l) return ss[i]; }
    return ss[0];
  }
  function badge(l){ return l?'<span class="tag '+l+'" title="'+esc(LEVEL_DEF[l])+'">'+LEVEL_LABEL[l]+'</span>':''; }
  function leadLabel(e){
    var s=leadStmt(e); if(!s) return 'No AI claim public yet';
    var bits=[ROLE_LABEL[s.claimant_role]||s.claimant_role];
    if(s.claimant_disclosure!=='named') bits.push(DISC_LABEL[s.claimant_disclosure]);
    if(s.hedged) bits.push('tentative');
    return bits.join(' · ');
  }
  function leadLine(e){
    var s=leadStmt(e); if(!s) return '';
    return esc(s.claimant)+(s.wording?': <q>'+esc(s.wording)+'</q>':': '+esc(s.paraphrase||''));
  }
  function wave(e){ return e.group ? all.filter(function(x){return x.group===e.group;}) : [e]; }
  function byId(id){return all.filter(function(x){return x.id===id;})[0];}

  var map = L.map('map',{zoomControl:true,minZoom:2,worldCopyJump:true});
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
  map.fitBounds(VIEWS.CA);
  var cluster = L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:40,spiderfyOnMaxZoom:true,
    iconCreateFunction:function(c){var n=c.getChildCount();return L.divIcon({html:'<div><span aria-hidden="true">'+n+'</span><span class="sr">'+n+' entries here. Press Enter to zoom in.</span></div>',className:'marker-cluster marker-cluster-'+(n<10?'small':n<100?'medium':'large'),iconSize:L.point(40,40)});}});
  map.addLayer(cluster);
  var mk=function(k,s){return '<span class="fm mini '+k+' s-'+s+'"><i></i></span>';};
  var keyCtl=L.control({position:'bottomright'});
  keyCtl.onAdd=function(){var d=L.DomUtil.create('details','mapkey');d.open=!window.matchMedia('(max-width:820px)').matches;
    d.innerHTML='<summary>Key</summary><div class="kg"><span>'+mk('tool c-confirmed','ongoing')+'Confirmed</span><span>'+mk('tool c-reported','ongoing')+'Reported</span><span>'+mk('tool c-suspected','ongoing')+'Suspected</span></div><div class="kg"><span>'+mk('tool','ongoing')+'AI as the tool</span><span>'+mk('actor','ongoing')+'AI as the actor</span><span>'+mk('target','ongoing')+'AI as the target</span><span>'+mk('unspecified','ongoing')+'AI named, role not explained</span></div>'+
      '<div class="kg"><span>'+mk('tool','new')+'New (7 days)</span><span>'+mk('tool','ongoing')+'Service not fully back</span><span>'+mk('tool','resolved')+'Restored, or no outage</span><span>'+mk('tool','quiet')+'No public update in 90 days</span></div><div class="kg"><span><span class="fm mini silent"><i></i></span>No public statement about AI (grey layer, optional)</span></div>';
    L.DomEvent.disableClickPropagation(d); return d;};
  keyCtl.addTo(map);
  cluster.on('clustermouseover',function(ev){
    var ms=ev.layer.getAllChildMarkers(), names=ms.map(function(m){return m.options.title;}).sort();
    var more=names.length>8?'<br>and '+(names.length-8)+' more':'';
    ev.layer.bindTooltip('<b>'+names.length+' entries here</b><br>'+names.slice(0,8).map(esc).join('<br>')+more+'<br><i>Click to zoom in</i>',{className:'ft',direction:'top',offset:[0,-14]}).openTooltip();
  });
  var markers={}, selId=null;
  function markSel(){
    Object.keys(markers).forEach(function(id){var el=markers[id].getElement(); if(el) el.classList.toggle('sel',id===selId);});
    document.querySelectorAll('#tray .chip').forEach(function(b){var on=b.getAttribute('data-id')===selId;b.classList.toggle('sel',on);b.setAttribute('aria-current',on?'true':'false');});
  }
  map.on('zoomend moveend',function(){markSel();});
  var NAT_CENTER={CA:[58,-100],US:[47.5,-110]};
  var natLayer=null, natCounts={CA:0,US:0};
  fetch('data/countries.json').then(function(r){return r.json();}).then(function(g){
    natLayer=L.geoJSON(g,{interactive:true,style:natStyle,onEachFeature:function(f,l){l.on('click',function(){var el=document.getElementById('tray');if(el&&!el.hidden){el.classList.add('pulse');setTimeout(function(){el.classList.remove('pulse');},900);}});}}).addTo(map);
    natLayer.bringToBack(); paintNat();
  }).catch(function(){});
  var natLabels={};
  function natStyle(f){var n=natCounts[f.properties.cc]; return n?{color:'#1b1f24',weight:1,dashArray:'4 3',opacity:.55,fillColor:'#1b1f24',fillOpacity:.1}:{stroke:false,fillOpacity:0};}
  function paintNat(){
    if(!natLayer) return;
    natLayer.setStyle(natStyle);
    ['CA','US'].forEach(function(cc){
      if(natLabels[cc]){map.removeLayer(natLabels[cc]);natLabels[cc]=null;}
      var n=natCounts[cc]; if(!n) return;
      natLabels[cc]=L.tooltip({permanent:true,direction:'center',className:'natlab',interactive:false})
        .setLatLng(NAT_CENTER[cc]).setContent((cc==='CA'?'Canada':'United States')+'<br><b>'+n+' nationwide '+(n===1?'entry':'entries')+'</b>').addTo(map);
    });
  }
  // Attacks with no public statement about AI: a separate, off-by-default layer (Canada only). Never counted.
  var SILENT=null, silentOn=false, silentLayer=L.layerGroup().addTo(map);
  var HARM_LABEL={outage:'Service disrupted',breach:'Data breach, no outage reported'};
  function silentCard(x){
    return '<div class="silentcard"><b>'+esc(x.org)+'</b><br><span class="per">'+esc(x.place)+' · made public '+(x.date_approx?'around ':'')+fmtD(day(x.date))+' · '+HARM_LABEL[x.harm]+'</span>'+
      '<p>'+esc(x.what)+'</p><p><b>No public statement about AI.</b> '+esc(x.ai)+'</p>'+
      '<p class="per">Source: '+x.sources.map(function(s){return '<a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.title)+'</a>';}).join('; ')+'. Checked '+fmtD(day(SILENT.checked))+'. Not counted anywhere on this map. If anyone links this attack to AI, it moves into the main record.</p></div>';
  }
  function renderSilent(){
    silentLayer.clearLayers();
    var note=document.getElementById('silentnote');
    if(!silentOn||!SILENT){ note.hidden=true; return; }
    var upto=ref==null?today():ref;
    var xs=SILENT.entries.filter(function(x){return day(x.date)<=upto;});
    var nat=xs.filter(function(x){return x.reach==='national';});
    if(view!=='US') xs.forEach(function(x){
      if(x.reach==='national') return;
      var m=L.marker([x.lat,x.lng],{icon:L.divIcon({className:'',iconSize:[14,14],iconAnchor:[7,7],html:'<div class="fm silent"><i></i></div>'}),title:x.org+' (no public statement about AI)',keyboard:true,zIndexOffset:-500});
      m.bindTooltip('<b>'+esc(x.org)+'</b><br>No public statement about AI',{className:'ft',direction:'top',offset:[0,-6]});
      m.bindPopup(silentCard(x),{maxWidth:300});
      silentLayer.addLayer(m);
    });
    var h='<b>Grey markers: Canadian attacks with no public statement about AI.</b> '+(view==='US'?'This layer covers Canada only, so none appear in the US view. That does not mean the US has none. ':'Canada only: the US has not been swept, so it shows none. ')+
      'They come from a one-time search on '+fmtD(day(SILENT.checked))+' and are not counted anywhere on this map. Coverage was thin for Québec municipalities, the territories, Atlantic Canada, Indigenous organizations and smaller businesses, so a blank area does not mean no attacks.';
    if(view!=='US' && nat.length) h+=' <span class="natsilent">Nationwide, not pinned: '+nat.map(function(x){return '<button type="button" class="linkbtn" data-sid="'+esc(x.id)+'">'+esc(x.org.split(' (')[0])+'</button>';}).join(', ')+'.</span>';
    note.innerHTML=h; note.hidden=false;
    note.querySelectorAll('[data-sid]').forEach(function(b){b.onclick=function(){
      var x=SILENT.entries.filter(function(y){return y.id===b.getAttribute('data-sid');})[0];
      L.popup({maxWidth:300}).setLatLng(map.getCenter()).setContent(silentCard(x)).openOn(map);
    };});
  }
  var silentBox=document.getElementById('silent');
  if(silentBox){ silentBox.checked=false; silentBox.addEventListener('change',function(){silentOn=silentBox.checked; if(silentOn&&!SILENT){
    fetch('data/silent.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(d){SILENT=d;renderSilent();}).catch(function(){});
  } else renderSilent();}); }

  function icon(e){ return L.divIcon({className:'',iconSize:[18,18],iconAnchor:[9,9],html:'<div class="fm '+e.kind+' s-'+e._state+' c-'+(e._level||'none')+'"><i></i></div>'}); }

  function shown(){
    return all.filter(function(e){
      if(!visible(e)) return false;
      if(view!=='ALL' && e.country!==view) return false;
      if(sector!=='ALL' && (e.sectors||[]).indexOf(sector)<0) return false;
      if(levelF!=='ALL' && levelOf(e)!==levelF) return false;
      return true;
    });
  }

  function render(){
    all.forEach(function(e){e._state=stateOf(e); e._level=levelOf(e);});
    var list=shown();
    cluster.clearLayers(); markers={};
    var tray={CA:[],US:[]};
    list.forEach(function(e){
      if(e.reach==='national'){ tray[e.country].push(e); return; }
      var m=L.marker([e.lat,e.lng],{icon:icon(e),title:e.title,keyboard:true}); markers[e.id]=m;
      m.on('add',function(){markSel();});
      m.bindTooltip('<b>'+esc(e.title)+'</b><br>'+esc(leadLabel(e))+'<br>'+STATE_LABEL[e._state],{className:'ft',direction:'top',offset:[0,-8]});
      m.on('click',function(){open(e);});
      cluster.addLayer(m);
    });
    var t=document.getElementById('tray'), h='';
    ['CA','US'].forEach(function(cc){
      if(!tray[cc].length) return;
      h+='<div class="trayrow"><span class="traylab">Nationwide in '+(cc==='CA'?'Canada':'the US')+'</span>'+tray[cc].map(function(e){
        return '<button type="button" class="chip" data-id="'+esc(e.id)+'" title="'+esc(e.title)+'"><span class="fm mini '+e.kind+' s-'+e._state+' c-'+(e._level||'none')+'"><i></i></span><span class="ct"><b>'+esc(e.short||e.victim.split(' (')[0])+'</b><span class="cs">'+(e._level?LEVEL_LABEL[e._level]+' · ':'')+STATE_LABEL[e._state]+'</span></span></button>';
      }).join('')+'</div>';
    });
    t.innerHTML=h; t.hidden=!h;
    natCounts={CA:(view==='US'?0:tray.CA.length),US:(view==='CA'?0:tray.US.length)}; paintNat();
    var pinned=list.length-tray.CA.length-tray.US.length, nat=natCounts.CA+natCounts.US, note=document.getElementById('mapnote');
    if(!list.length){ note.textContent='No entries were public yet on '+fmtD(ref==null?today():ref)+'.'; note.hidden=false; }
    else if(!pinned && nat){
      var where=view==='CA'?'Canadian ':view==='US'?'US ':'';
      note.textContent=(nat===1?'The one '+where+'entry here is nationwide':'All '+nat+' '+where+'entries here are nationwide')+', so nothing is pinned to one place. '+(nat===1?'It is':'They are')+' in the cards above, and the shading marks the whole country.';
      note.hidden=false;
    } else note.hidden=true;
    markSel();
    t.querySelectorAll('.chip').forEach(function(b){b.onclick=function(){open(byId(b.getAttribute('data-id')));};});
    renderList(list);
    counts(list);
    renderSilent();
  }

  function renderList(list){
    var seen={}, rows=[];
    list.slice().sort(function(a,b){return b.first_reported.localeCompare(a.first_reported)||a.title.localeCompare(b.title);}).forEach(function(e){
      if(e.group){ if(seen[e.group]) return; seen[e.group]=1; }
      rows.push(e);
    });
    document.getElementById('list').innerHTML = rows.length ? rows.map(function(e){
      var w=e.group?list.filter(function(x){return x.group===e.group;}):[e];
      var title = e.group ? esc(e.group_title||e.title)+'<span class="cnt">'+w.length+' affected systems · 1 original AI claim</span>' : esc(e.title);
      return '<li><a href="#'+(e.group?'wave-'+esc(e.group):esc(e.id))+'" data-id="'+esc(e.id)+'"'+(e.group?' data-wave="'+esc(e.group)+'"':'')+'><span class="lt">'+title+'</span>'+
        '<span class="lm">'+esc(e.group?w.map(function(x){return x.region;}).join(', '):e.place)+' · '+REACH_LABEL[e.reach]+' · '+KIND_LABEL[e.kind]+' · '+STATE_LABEL[e._state]+'</span>'+
        '<span class="ll">'+badge(e._level)+' '+leadLine(e)+'</span></a></li>';
    }).join('') : '<li class="empty">No entries match.</li>';
    document.querySelectorAll('#list a').forEach(function(a){a.onclick=function(ev){ev.preventDefault();var g=a.getAttribute('data-wave');if(g){openWave(g);return;}var id=a.getAttribute('data-id');open(byId(id),true);};});
  }

  function trailHTML(e, compact, all){
    var ss=stmts(e,all);
    if(!ss.length) return '<p class="method">No AI claim had been made public by this date.</p>';
    return '<ol class="stmts'+(compact?' compact':'')+'">'+ss.map(function(s){
      var flags=[];
      if(s.strength_change==='stronger') flags.push('<span class="flagw">Stronger wording, no new evidence</span>');
      if(s.strength_change==='weaker') flags.push('<span class="flagw">Weaker wording</span>');
      if(s.relation_to_prior==='adds_independent_evidence') flags.push('<span class="flagw ok">Adds evidence</span>');
      if(s.hedged) flags.push('<span class="flagw soft">Hedged</span>');
      var words = s.wording ? '<q lang="'+esc(s.lang)+'">'+esc(s.wording)+'</q>'+(s.translation?'<span class="tr">Translation: “'+esc(s.translation)+'”</span>':'') : '<span class="para">Paraphrase: '+esc(s.paraphrase||'')+'</span>';
      return '<li><div class="sh"><span class="d">'+fmt(s.date)+'</span> '+(s.level?badge(s.level)+' ':'')+'<b>'+esc(s.claimant)+'</b> <span class="role">'+esc(ROLE_LABEL[s.claimant_role]||'')+', '+esc(DISC_LABEL[s.claimant_disclosure]||'')+'</span></div>'+
        '<div class="sw">'+words+'</div>'+
        '<div class="sm">'+term(REL_LABEL[s.relation_to_prior]||s.relation_to_prior,s.relation_to_prior)+' · '+term(PTYPE_LABEL[s.pub_type]||s.pub_type,s.pub_type)+' in '+(s.url?'<a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.publication)+'</a>':esc(s.publication))+(compact?'':' · '+term('how they know','basis')+': '+esc(/^none/i.test(s.basis_disclosed||'')?'not said':s.basis_disclosed))+'</div>'+
        (flags.length?'<div class="sf">'+flags.join(' ')+'</div>':'')+
        (s.note&&!compact?'<div class="sn">'+esc(s.note)+'</div>':'')+'</li>';
    }).join('')+'</ol>';
  }

  var current=null, curWave=null;
  var PHONE=window.matchMedia('(max-width:820px)');
  function setMode(m){
    document.body.classList.toggle('m-map',m==='map');
    document.querySelectorAll('#mtabs button').forEach(function(b){var on=b.getAttribute('data-m')===m;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
    if(m==='map') setTimeout(function(){map.invalidateSize();},50);
  }
  document.querySelectorAll('#mtabs button').forEach(function(b){b.addEventListener('click',function(){setMode(b.getAttribute('data-m'));window.scrollTo(0,0);});});
  function open(e, pan){
    if(!e) return;
    current=e; curWave=null; selId=e.id; markSel(); rememberOpener();
    var past=ref!=null, cut=function(s){return !past||!s||day(s)<=ref;};
    var d=document.getElementById('detail'), a=ATTR[e.attribution_id]||{}, w=wave(e), ck=CHECKS[e.id];
    var h='<button class="close" type="button">Back to the list</button>';
    h+='<h2 id="dtitle" tabindex="-1">'+(past?'Breach at '+esc(e.victim)+' <span class="pastnote">(today\'s headline hidden)</span>':esc(e.title))+'</h2>';
    h+='<p class="meta">'+(e.reach==='national'?'Nationwide · headquartered in ':REACH_LABEL[e.reach]+' · ')+esc(e.place)+' · '+(e.sectors||[]).map(function(k){return SECTORS[k]||k;}).join(', ')+'<br>'+
       KIND_LABEL[e.kind]+' · '+STATE_LABEL[e._state]+' · first reported '+fmt(e.first_reported)+(past?lastBy(e):(e.last_update&&e.last_update!==e.first_reported?', last update '+fmt(e.last_update):''))+'</p>';
    h+='<div class="lead"><span class="ll2">'+badge(levelOf(e))+' '+esc(leadLabel(e))+'</span><p>'+leadLine(e)+'</p>'+(e.level_note?'<p class="method">'+esc(e.level_note)+'</p>':'');
    if(w.length>1) h+='<p class="cnt">'+w.length+' affected systems · 1 original AI claim. <a href="#wave-'+esc(e.group)+'" class="towave">See the whole wave</a></p>';
    h+= past ? '<p class="st past">What happened to the claim is hidden while you look at '+fmtD(ref)+'. Go back to today to see it.</p></div>'
             : '<p class="st">What happened to the claim: <b>'+esc(STATUS_LABEL[a.status]||a.status||'')+'</b>. '+esc(statusNote(a))+'</p></div>';
    h+=howHTML(e,past);
    h+='<h3>Who said what, in order</h3>'+trailHTML(e,false);
    h+='<h3>What was disrupted</h3>'+(past?'<p class="pastnote">As described today, including details made public after '+fmtD(ref)+'.</p>':'')+'<p'+(past?' class="greyed"':'')+'><b>'+esc(e.victim)+'.</b> '+esc(e.disruption)+'</p>'+serviceLine(e);
    if(e.note) h+='<div class="note"><b>Our note.</b> '+esc(e.note)+'</div>';
    if(e.unchecked&&e.unchecked.length) h+='<p class="flag">Unchecked: '+e.unchecked.map(esc).join(' ')+'</p>';
    if(ck&&ck.summary&&!past) h+='<p class="checks">Automatic checks, '+fmt(ck.checked)+': '+esc(ck.summary)+'</p>';
    var srcs=(e.sources||[]).filter(function(s){return cut(s.date);}), later=(e.sources||[]).length-srcs.length;
    h+='<h3>Sources</h3><ol class="srcs">'+srcs.map(function(s){
      var arch=(e.archives||{})[s.url];
      return '<li><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.title)+'</a>, '+esc(s.outlet)+(s.date?', '+fmt(s.date):'')+(s.lang==='fr'?' (in French)':'')+(s.paywalled?' (paywalled)':'')+(s.type==='security-firm'?' (security firm)':'')+(s.type==='ai-provider'?' (AI provider\'s report)':'')+(s.title_unmatched?' <span class="flag">Title not matched: '+esc(s.title_unmatched)+'</span>':'')+
        ' · '+(arch?'<a href="'+esc(arch)+'" target="_blank" rel="noopener">source archived</a>':'<span class="flag">no archived copy yet</span>')+'</li>';
    }).join('')+'</ol>'+(later?'<p class="pastnote">'+later+' later '+(later===1?'source':'sources')+' hidden.</p>':'');
    h+='<p class="method">Link to this entry: <a href="#'+esc(e.id)+'">#'+esc(e.id)+'</a></p>';
    h+='<p class="method">Something wrong or out of date? '+(CORRECTION_FORM?'<a href="'+esc(CORRECTION_FORM)+'" target="_blank" rel="noopener">Send a correction</a> (no account needed; mention #'+esc(e.id)+'), or ':'')+'<a href="'+ISSUES+'?title='+encodeURIComponent('Correction: '+e.id)+'" target="_blank" rel="noopener">'+(CORRECTION_FORM?'open a GitHub issue':'Open a GitHub issue')+'</a>.</p>';
    h=h.replace('</h2>','</h2><div class="dtools"><button type="button" class="copylink">Copy link</button>'+(e.reach!=='national'?'<button type="button" class="onmap">Show on the map</button>':'')+'<span class="copied" role="status"></span></div>');
    d.innerHTML=h; d.hidden=false;
    var tw=d.querySelector('.towave'); if(tw) tw.onclick=function(ev){ev.preventDefault();openWave(e.group);};
    if(location.hash!=='#'+e.id) history.replaceState(null,'','#'+e.id);
    d.querySelector('.copylink').onclick=function(){
      var url=location.origin+location.pathname+'#'+e.id, msg=d.querySelector('.copied');
      var done=function(){msg.textContent='Link copied';setTimeout(function(){msg.textContent='';},2000);};
      if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(url).then(done,function(){msg.textContent=url;});
      else msg.textContent=url;
    };
    var om=d.querySelector('.onmap'); if(om) om.onclick=function(){ if(view!=='ALL'&&e.country!==view) setView('ALL'); setMode('map'); window.scrollTo(0,0); setTimeout(function(){map.setView([e.lat,e.lng],8,{animate:false});},80); }; document.getElementById('overview').hidden=true;
    d.querySelector('.close').onclick=function(){current=null;selId=null;markSel();d.hidden=true;document.getElementById('overview').hidden=false;history.replaceState(null,'',location.pathname+location.search);restoreFocus();};
    document.getElementById('panel').scrollTop=0;
    if(PHONE.matches){ setMode('list'); var hd=document.getElementById('dtitle'), bar=document.getElementById('mtabs');
      window.scrollTo(0, hd.getBoundingClientRect().top+window.scrollY-(bar?bar.offsetHeight:0)-8); hd.focus({preventScroll:true}); }
    else { var hd2=document.getElementById('dtitle'); if(hd2) hd2.focus({preventScroll:true}); }
    if(pan && e.reach!=='national'){ if(view!=='ALL'&&e.country!==view) setView('ALL'); map.setView([e.lat,e.lng],8,{animate:false}); }
  }

  function openWave(g){
    var ms=all.filter(function(x){return x.group===g&&visible(x);}); if(!ms.length) return;
    ms.forEach(function(x){x._state=stateOf(x);});
    ms.sort(function(a,b){return (STATES[a.region]||a.region).localeCompare(STATES[b.region]||b.region);});
    var e=ms[0], past=ref!=null, a=ATTR[e.attribution_id]||{}, d=document.getElementById('detail');
    current=null; curWave=g; rememberOpener();
    var h='<button class="close" type="button">Back to the list</button>';
    h+='<h2 id="dtitle" tabindex="-1">'+esc(e.group_title||e.title)+'</h2>';
    h+='<div class="dtools"><button type="button" class="copylink">Copy link</button><button type="button" class="onmap">Show on the map</button><span class="copied" role="status"></span></div>';
    h+='<p class="meta">One wave · '+ms.length+' affected systems · 1 original AI claim · '+KIND_LABEL[e.kind]+' · first reported '+fmt(ms.map(function(x){return x.first_reported;}).sort()[0])+'</p>';
    h+='<div class="lead"><span class="ll2">'+badge(levelOf(e))+' '+esc(leadLabel(e))+'</span><p>'+leadLine(e)+'</p>'+(e.level_note?'<p class="method">'+esc(e.level_note)+'</p>':'');
    h+= past ? '<p class="st past">What happened to the claim is hidden while you look at '+fmtD(ref)+'. Go back to today to see it.</p></div>'
             : '<p class="st">What happened to the claim: <b>'+esc(STATUS_LABEL[a.status]||a.status||'')+'</b>. '+esc(statusNote(a))+'</p></div>';
    h+=howHTML(e,past,true);
    h+='<h3>Who said what, in order</h3><p class="method">The same statements cover every system in this wave, so they are shown once. A statement about one state only counts for that state.</p>'+trailHTML(e,false,true);
    h+='<h3>The '+ms.length+' affected systems</h3><ul class="list wavelist">'+ms.map(function(x){
      return '<li><a href="#'+esc(x.id)+'" data-id="'+esc(x.id)+'"><span class="lt">'+esc(x.victim)+'</span><span class="lm">'+esc(STATES[x.region]||x.region)+' · '+STATE_LABEL[x._state]+(x.wave_link?' · '+esc(WLINK_LABEL[x.wave_link]).toLowerCase():'')+' · first reported '+fmt(x.first_reported)+'</span></a></li>';
    }).join('')+'</ul>';
    d.innerHTML=h; d.hidden=false; document.getElementById('overview').hidden=true;
    if(location.hash!=='#wave-'+g) history.replaceState(null,'','#wave-'+g);
    d.querySelector('.close').onclick=function(){curWave=null;d.hidden=true;document.getElementById('overview').hidden=false;history.replaceState(null,'',location.pathname+location.search);restoreFocus();};
    d.querySelectorAll('.wavelist a').forEach(function(l){l.onclick=function(ev){ev.preventDefault();open(byId(l.getAttribute('data-id')),true);};});
    d.querySelector('.copylink').onclick=function(){var url=location.origin+location.pathname+'#wave-'+g,msg=d.querySelector('.copied');
      if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(url).then(function(){msg.textContent='Link copied';setTimeout(function(){msg.textContent='';},2000);},function(){msg.textContent=url;}); else msg.textContent=url;};
    var fit=function(){ if(view!=='ALL'&&e.country!==view) setView(e.country); map.fitBounds(L.latLngBounds(ms.map(function(x){return [x.lat,x.lng];})).pad(0.15),{animate:false}); };
    d.querySelector('.onmap').onclick=function(){setMode('map');window.scrollTo(0,0);setTimeout(fit,80);};
    document.getElementById('panel').scrollTop=0;
    if(PHONE.matches){ setMode('list'); var hd=document.getElementById('dtitle'), bar=document.getElementById('mtabs'); window.scrollTo(0,hd.getBoundingClientRect().top+window.scrollY-(bar?bar.offsetHeight:0)-8); hd.focus({preventScroll:true}); }
    else { setTimeout(fit,0); var hd2=document.getElementById('dtitle'); if(hd2) hd2.focus({preventScroll:true}); }
  }
  var opener=null;
  function rememberOpener(){ var a=document.activeElement, d=document.getElementById('detail'); if(a&&a!==document.body&&!d.contains(a)) opener={el:a,id:a.getAttribute&&a.getAttribute('data-id')}; }
  function restoreFocus(){
    var t=opener&&opener.el; opener=null;
    if(t&&document.body.contains(t)&&t.offsetParent!==null){ t.focus(); return; }
    var h=document.getElementById('list'); if(h) h.focus();
  }
  function statusNote(a){
    var n=String(a.status_note||''), lab=(STATUS_LABEL[a.status]||'').toLowerCase().slice(0,22);
    var m=n.match(/^[^.]*\.\s*/); if(m&&lab&&m[0].toLowerCase().indexOf(lab)===0) n=n.slice(m[0].length);
    return n;
  }
  var BASE=null;
  function renderScale(){
    var box=document.getElementById('scale'); if(!box||!BASE) return;
    var ser=BASE.series.filter(function(x){return view==='ALL'||x.country===view;});
    box.innerHTML='<p class="sh">For scale: published national totals</p>'+ser.map(function(x){
      var h=x.history, cur=h[0], prev=h[1];
      var trend=prev?' <span class="per">(was '+esc(prev.figure)+' in '+esc(prev.period)+')</span>':'';
      return '<p><b>'+esc(cur.figure)+'</b> '+esc(x.measure)+(x.ai_specific?'':'')+trend+(x.label?'<br><span class="per">'+esc(x.label)+'</span>':'')+'<br><span class="per">'+esc(cur.period_label)+' · <a href="'+esc(cur.url)+'" target="_blank" rel="noopener">'+esc(x.publisher)+'</a></span></p>';
    }).join('')+'<p class="cav">These totals cover different periods, definitions and kinds of events from the attacks on this map, so no AI share is worked out from them. <a href="#" id="scale-more">What each one counts</a></p>';
    var m=document.getElementById('scale-more'); if(m) m.onclick=function(ev){ev.preventDefault(); var d=document.getElementById('baseline').closest('details'); d.open=true; d.scrollIntoView({block:'start'});};
  }
  function fmtD(ms){return fmt(new Date(ms).toISOString().slice(0,10));}
  function lastBy(e){var ss=stmts(e); var l=ss.length?ss[ss.length-1].date:e.first_reported; return ', latest public statement by then '+fmt(l);}

  function counts(list){
    var attrIds={}; list.forEach(function(e){ if(stmts(e).length) attrIds[e.attribution_id]=1; });
    var ids=Object.keys(attrIds), nS=0, byRole={}, stronger=0, evidence=0, reworded=0, unnamed=0;
    ids.forEach(function(id){
      var ss=(ATTR[id].statements||[]).filter(function(s){return ref==null||day(s.date)<=ref;});
      nS+=ss.length;
      var r=ss[0].claimant_role; byRole[r]=(byRole[r]||0)+1;
      if(ss[0].claimant_disclosure!=='named') unnamed++;
      ss.forEach(function(s){
        if(s.strength_change==='stronger' && s.relation_to_prior!=='adds_independent_evidence') stronger++;
        if(s.relation_to_prior==='adds_independent_evidence') evidence++;
        if(['quotes','paraphrases','translates','republishes'].indexOf(s.relation_to_prior)>=0) reworded++;
      });
    });
    var byL={confirmed:0,reported:0,suspected:0}; list.forEach(function(e){ if(e._level) byL[e._level]++; });
    document.getElementById('units').innerHTML='<b>'+list.length+'</b> '+(list.length===1?'attack':'attacks')+' recorded'+
      '<span class="tally">'+['confirmed','reported','suspected'].map(function(l){return '<span class="'+l+'" title="'+esc(LEVEL_DEF[l])+'"><b>'+byL[l]+'</b> '+l+'</span>';}).join(' · ')+'</span>'+
      '<span class="unitsnote">Behind them: '+ids.length+' original AI '+(ids.length===1?'claim':'claims')+' and '+nS+' public '+(nS===1?'statement':'statements')+'. A wave of attacks resting on one claim counts once.</span>';
    document.getElementById('who').innerHTML='<tr class="hd"><td>Who first made the AI claim</td><td class="n">Original claims</td></tr>'+
      Object.keys(ROLE_LABEL).filter(function(k){return byRole[k];}).map(function(k){return '<tr><td>'+ROLE_LABEL[k]+'</td><td class="n">'+byRole[k]+'</td></tr>';}).join('')+
      (unnamed?'<tr><td><i>of which an unnamed source</i></td><td class="n">'+unnamed+'</td></tr>':'');
    document.getElementById('moves').innerHTML='Statements that added independent evidence: <b>'+evidence+'</b><br>Statements that quoted, reworded or translated an earlier one: <b>'+reworded+'</b><br>Rewordings stronger than their source: <b>'+stronger+'</b>';
    var hq={CA:{},US:{}}, aff={CA:{},US:{}}, nat={CA:0,US:0}, tot={CA:0,US:0};
    list.forEach(function(e){ var c=e.country; tot[c]++; hq[c][e.region]=(hq[c][e.region]||0)+1; if(e.reach==='national') nat[c]++; else aff[c][e.region]=(aff[c][e.region]||0)+1; });
    function table(cc,names,keys){
      return '<tr class="hd"><td></td><td class="n">Head&shy;quartered</td><td class="n">Affected</td></tr>'+keys.map(function(k){return '<tr><td>'+esc(names[k]||k)+'</td><td class="n">'+(hq[cc][k]||0)+'</td><td class="n">'+(aff[cc][k]||0)+'</td></tr>';}).join('')+
        '<tr><td>Nationwide</td><td class="n">–</td><td class="n">'+nat[cc]+'</td></tr><tr class="total"><td>Affected places</td><td class="n">'+tot[cc]+'</td><td class="n">'+tot[cc]+'</td></tr>';
    }
    document.getElementById('counts-ca').innerHTML=table('CA',PROV,Object.keys(PROV).filter(function(k){return hq.CA[k]||aff.CA[k];}));
    document.getElementById('counts-us').innerHTML=table('US',STATES,Object.keys(STATES).filter(function(k){return hq.US[k]||aff.US[k];}));
    var sec={}; list.forEach(function(e){(e.sectors||[]).forEach(function(k){sec[k]=(sec[k]||0)+1;});});
    document.getElementById('counts-sector').innerHTML=Object.keys(SECTORS).map(function(k){return '<tr><td>'+SECTORS[k]+'</td><td class="n">'+(sec[k]||0)+'</td></tr>';}).join('');
  }



  function setView(v){
    view=v;
    document.querySelectorAll('.switch button').forEach(function(x){var on=x.getAttribute('data-view')===v; x.classList.toggle('on',on); x.setAttribute('aria-pressed',on?'true':'false');});
    map.fitBounds(VIEWS[v]); render(); renderScale();
  }
  document.querySelectorAll('.switch button').forEach(function(b){ b.addEventListener('click',function(){setView(b.getAttribute('data-view'));}); });
  var sel=document.getElementById('sector');
  sel.innerHTML='<option value="ALL">All sectors</option>'+Object.keys(SECTORS).map(function(k){return '<option value="'+k+'">'+SECTORS[k]+'</option>';}).join('');
  sel.addEventListener('change',function(){sector=sel.value;render();});
  var lsel=document.getElementById('levelf');
  lsel.innerHTML='<option value="ALL">All levels</option>'+['confirmed','reported','suspected'].map(function(l){return '<option value="'+l+'">'+LEVEL_LABEL[l]+'</option>';}).join('');
  lsel.addEventListener('change',function(){levelF=lsel.value;render();});

  var slider=document.getElementById('slider'), playBtn=document.getElementById('play'), dlab=document.getElementById('tdate'), timer=null;
  var SPAN=Math.round((today()-START)/DAY); slider.max=SPAN; slider.value=SPAN;
  function setDay(v){
    v=+v; slider.value=v; ref = v>=SPAN ? null : START+v*DAY;
    dlab.textContent=(ref==null?'Public as of today, ':'Public by ')+fmt(new Date(ref==null?today():ref).toISOString().slice(0,10));
    var ban=document.getElementById('asof');
    if(ref==null) ban.hidden=true; else { ban.hidden=false; document.getElementById('asof-d').textContent=fmtD(ref); }
    if(all.length){ render(); var d=document.getElementById('detail'); if(curWave&&!d.hidden){ if(all.some(function(x){return x.group===curWave&&visible(x);})) openWave(curWave); else d.querySelector('.close').click(); } else if(current&&!d.hidden){ if(visible(current)) open(current); else d.querySelector('.close').click(); } }
  }
  function stop(){if(timer){clearInterval(timer);timer=null;playBtn.textContent='Play';}}
  document.getElementById('asof-back').addEventListener('click',function(){stop();setDay(SPAN);});
  slider.addEventListener('input',function(){stop();setDay(slider.value);});
  playBtn.addEventListener('click',function(){
    if(timer){stop();return;}
    if(+slider.value>=SPAN){ var f=Math.min.apply(null,shown().map(function(e){return day(e.first_reported);})); setDay(isFinite(f)?Math.max(0,Math.round((f-START)/DAY)):0); }
    playBtn.textContent='Pause';
    timer=setInterval(function(){var v=Math.min(SPAN,+slider.value+2); setDay(v); if(v>=SPAN) stop();},120);
  });

  fetch('data/baseline.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(b){
    BASE=b; renderScale();
    document.getElementById('baseline').innerHTML='<p>'+esc(b.note)+'</p>'+b.series.map(function(x){
      return '<div class="ser"><p><b>'+(x.country==='CA'?'Canada':'United States')+': '+esc(x.publisher)+', '+esc(x.measure)+'</b></p><p>'+esc(x.definition)+' <i>'+esc(x.cadence)+'.</i></p>'+
        '<table class="counts"><tr class="hd"><td>Period</td><td class="n">Figure</td><td>Source</td></tr>'+x.history.map(function(h){
          return '<tr><td>'+esc(h.period_label)+'</td><td class="n">'+esc(h.figure)+'</td><td><a href="'+esc(h.url)+'" target="_blank" rel="noopener">'+esc(h.source)+'</a>'+(h.detail?'<br><span class="per">'+esc(h.detail)+'</span>':'')+'</td></tr>';
        }).join('')+'</table></div>';
    }).join('');
  }).catch(function(){});
  fetch('data/checks.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(c){CHECKS=c;}).catch(function(){});

  fetch('data/events.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(data){
    document.getElementById('updated').textContent=fmt(data.updated);
    ATTR=data.attributions||{};
    all=data.incidents||[];
    setDay(SPAN);
    if(data.excluded&&data.excluded.length){
      document.getElementById('excluded-wrap').innerHTML='<b>Looked at and left off:</b> '+data.excluded.map(function(x){return esc(x.what)+' ('+esc(x.why)+')';}).join('; ')+'.';
    }
    function fromHash(){ var hs=decodeURIComponent(location.hash.slice(1)); if(hs.indexOf('wave-')===0){ setTimeout(function(){openWave(hs.slice(5));},300); return; } var e=byId(hs); if(e) setTimeout(function(){open(e,true);},300); }
    fromHash(); window.addEventListener('hashchange',fromHash);
  }).catch(function(){
    document.getElementById('overview').insertAdjacentHTML('afterbegin','<p class="flag">The incident data could not be loaded.</p>');
  });
})();
