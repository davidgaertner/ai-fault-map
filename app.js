(function(){
  'use strict';
  var DAY = 86400000;
  var VIEWS = {
    CA:  [[41.5,-141],[70,-52]],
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
  function stateOf(e){
    var now=today();
    if(now-day(e.first_reported)<=7*DAY) return 'new';
    if(e.resolved || now-day(e.last_update||e.first_reported)>90*DAY) return 'historical';
    return 'ongoing';
  }

  var map = L.map('map',{zoomControl:true,minZoom:2,worldCopyJump:true});
  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',{
    subdomains:'abcd',maxZoom:18,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
  }).addTo(map);
  map.fitBounds(VIEWS.CA);

  var cluster = L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:40,spiderfyOnMaxZoom:true});
  map.addLayer(cluster);
  var all=[], view='CA';

  function icon(e){
    return L.divIcon({className:'',iconSize:[18,18],iconAnchor:[9,9],
      html:'<div class="fm '+e.kind+' c-'+e.confidence+' s-'+e._state+'"><i></i></div>'});
  }

  function render(){
    cluster.clearLayers();
    all.forEach(function(e){
      if(view!=='ALL' && e.country!==view) return;
      var m=L.marker([e.lat,e.lng],{icon:icon(e),title:e.title,keyboard:true});
      m.bindTooltip('<b>'+esc(e.title)+'</b><br>'+esc(e.place)+' · '+STATE_LABEL[e._state]+' · '+CONF_LABEL[e.confidence],{className:'ft',direction:'top',offset:[0,-8]});
      m.on('click',function(){showDetail(e);});
      cluster.addLayer(m);
    });
  }

  function showDetail(e){
    var d=document.getElementById('detail');
    var c=e.ai_claim||{};
    var h='<button class="close" type="button">Close</button>';
    h+='<h2>'+esc(e.title)+'</h2>';
    h+='<p class="meta">'+esc(e.place)+' · '+esc(e.sector)+'<br>First reported '+fmt(e.first_reported)+(e.last_update&&e.last_update!==e.first_reported?' · last update '+fmt(e.last_update):'')+'</p>';
    h+='<p><span class="tag '+e.confidence+'">'+CONF_LABEL[e.confidence]+'</span><span class="tag plain">'+KIND_LABEL[e.kind]+'</span><span class="tag plain">'+STATE_LABEL[e._state]+'</span></p>';
    h+='<p><b>'+esc(e.victim)+'.</b> '+esc(e.disruption)+'</p>';
    h+='<div class="claim">'+(c.quote?'<q>'+esc(c.quote)+'</q>':'<i>No direct statement naming AI.</i>')+'<span class="who">Who says AI was involved: '+esc(c.who)+'</span></div>';
    if(e.note) h+='<div class="note"><b>Our note.</b> '+esc(e.note)+'</div>';
    if(e.unchecked&&e.unchecked.length) h+='<p class="flag">Unchecked: '+e.unchecked.map(esc).join(' ')+'</p>';
    h+='<h3>Sources</h3><ol class="srcs">'+(e.sources||[]).map(function(s){
      return '<li><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.title)+'</a>, '+esc(s.outlet)+(s.date?', '+fmt(s.date):'')+(s.paywalled?' <i>(paywalled)</i>':'')+(s.type==='security-firm'?' <i>(security firm)</i>':'')+'</li>';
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
    var t={confirmed:0,reported:0,suspected:0};
    var ca={},us={},nCA=0,nUS=0;
    all.forEach(function(e){
      t[e.confidence]++;
      if(e.country==='CA'){nCA++;ca[e.region]=(ca[e.region]||0)+1;}
      else {nUS++;us[e.region]=(us[e.region]||0)+1;}
    });
    document.getElementById('tally').innerHTML=['confirmed','reported','suspected'].map(function(k){
      return '<div class="'+k+'"><b>'+t[k]+'</b><span>'+CONF_LABEL[k]+'</span></div>';}).join('');
    function rows(obj,names,total){
      var keys=Object.keys(obj).sort(function(a,b){return obj[b]-obj[a]||a.localeCompare(b);});
      return keys.map(function(k){return '<tr><td>'+esc(names?names[k]||k:k)+'</td><td class="n">'+obj[k]+'</td></tr>';}).join('')+
        '<tr class="total"><td>Total</td><td class="n">'+total+'</td></tr>';
    }
    var caRows=Object.keys(PROV).map(function(k){return '<tr><td>'+PROV[k]+'</td><td class="n">'+(ca[k]||0)+'</td></tr>';}).join('');
    document.getElementById('counts-ca').innerHTML=caRows+'<tr class="total"><td>Total</td><td class="n">'+nCA+'</td></tr>';
    document.getElementById('counts-us').innerHTML=rows(us,STATES,nUS);
  }

  document.querySelectorAll('.switch button').forEach(function(b){
    b.addEventListener('click',function(){
      view=b.getAttribute('data-view');
      document.querySelectorAll('.switch button').forEach(function(x){x.classList.toggle('on',x===b);});
      map.fitBounds(VIEWS[view]);
      render();
    });
  });

  fetch('data/events.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(data){
    document.getElementById('updated').textContent=fmt(data.updated);
    all=(data.incidents||[]).map(function(e){e._state=stateOf(e);return e;});
    counts(); render();
    if(data.excluded&&data.excluded.length){
      document.getElementById('excluded-wrap').innerHTML='<b>Looked at and left off:</b> '+data.excluded.map(function(x){return esc(x.what)+' ('+esc(x.why)+')';}).join('; ')+'.';
    }
  }).catch(function(){
    document.getElementById('overview').insertAdjacentHTML('afterbegin','<p class="flag">The incident data could not be loaded.</p>');
  });
})();
