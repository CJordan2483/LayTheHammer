const $ = selector => document.querySelector(selector);
const menu = $('#menu');
function showMenu(open) {
  menu.classList.toggle('open', open);
  $('#toggle').setAttribute('aria-expanded', open);
}
document.documentElement.classList.add('js');
menu.addEventListener('click',event=>{if(event.target.closest('a'))showMenu(false)});
$('#toggle').onclick = () => showMenu(!menu.classList.contains('open'));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('open')) {
    showMenu(false);
    $('#toggle').focus();
  }
});

const slides = [...document.querySelectorAll('.finding')];
if (slides.length > 1) {
  const controls = $('#controls');
  controls.hidden = false;
  const [prev, pause, next] = controls.querySelectorAll('button');
  let index = 0, timer;
  function move(n) {
    slides[index].hidden = true;
    index = (index + n + slides.length) % slides.length;
    slides[index].hidden = false;
    $('output').textContent = (index + 1) + ' / ' + slides.length;
  }
  function play(on) {
    clearInterval(timer);
    timer = on ? setInterval(() => move(1), 10000) : null;
    pause.textContent = on ? 'Pause' : 'Play';
  }
  prev.onclick = () => { play(false); move(-1); };
  next.onclick = () => { play(false); move(1); };
  pause.onclick = () => play(!timer);
  $('.hero-card').addEventListener('focusin', e => {
    if (e.target !== pause) play(false);
  });
  move(0);
  play(!matchMedia('(prefers-reduced-motion: reduce)').matches);
}
if ($('#copy')) {
  function progress() {
    const rect = $('#copy').getBoundingClientRect();
    $('progress').value = Math.max(0, Math.min(1, (innerHeight - rect.top) / rect.height));
  }
  for (const key of ['size','focus']) {
    const button = $('#' + key);
    function set(active) {
      document.body.classList.toggle(key,active);
      button.setAttribute('aria-pressed',active);
      progress();
    }
    try { set(localStorage.getItem('lth-'+key)==='true'); } catch {}
    button.onclick = () => {
      const active = !document.body.classList.contains(key);
      set(active);
      try { localStorage.setItem('lth-'+key,active); } catch {}
    };
  }
  addEventListener('scroll',progress,{passive:true});
  addEventListener('resize',progress);
  progress();
}

if ($('#filters')) {
  const form = $('#filters');
  const rows = [...document.querySelectorAll('a.issue')];
  const notices = [...document.querySelectorAll('.notice p')];
  let position = Math.floor(Math.random()*notices.length);
  function rotate() {
    notices.forEach((node,i) => node.hidden = i !== position);
    position = (position+1)%notices.length;
  }
  $('#notice-next').hidden = false;
  $('#notice-next').onclick = rotate;
  rotate();
  let matches = [], start = 0;
  const pager = document.createElement('div');
  pager.className = 'pager';
  pager.innerHTML = '<button>Previous</button><span aria-live="polite"></span><button>Next</button>';
  $('.queue').after(pager);
  function show(first) {
    start = first;
    matches.forEach((r,i)=>r.hidden=i<start || i>=start+25);
    pager.hidden = matches.length <= 25;
    pager.firstChild.disabled = !start;
    pager.lastChild.disabled = start+25>=matches.length;
    pager.querySelector('span').textContent = (start/25+1)+' / '+Math.ceil(matches.length/25);
  }
  pager.firstChild.onclick = ()=>{show(start-25); $('#matches').scrollIntoView()};
  pager.lastChild.onclick = ()=>{show(start+25); $('#matches').scrollIntoView()};
  function filter() {
    const {query,order,...filters} = Object.fromEntries(new FormData(form));
    const needle = query.trim().toLowerCase();
    matches = rows.filter(row => {
      const data = row.dataset;
      const haystack = [row.textContent, ...Object.values(data)].join(' ').toLowerCase();
      row.hidden = !haystack.includes(needle)
        || Object.entries(filters).some(([key,value]) => value && data[key] !== value)
        || (order === 'Longest unresolved' && data.resolution !== 'Unresolved');
      return !row.hidden;
    });
    matches.sort((a,b) => {
      const x = a.dataset, y = b.dataset;
      if (order === 'Severity') return x.priority.localeCompare(y.priority) || y.id-x.id;
      const key = order === 'Recently updated' ? 'updated' : 'submitted';
      const dir = ['Oldest','Longest unresolved'].includes(order) ? 1 : -1;
      if (!x[key] !== !y[key]) return x[key] ? -1 : 1;
      return dir * (x[key]-y[key] || x.id-y.id);
    });
    $('.queue').append(...matches);
    $('#matches').textContent = matches.length ? matches.length+' of '+rows.length+' reports' : 'No matches. Try Reset.';
    show(0);
    $('#random').disabled = !matches.length;
  }
  form.hidden = false;
  const params = new URLSearchParams(location.search);
  const subject = params.get('subject');
  if (subject) form.elements.subject.value = subject;
  if (params.get('pending')==='1') form.elements.work.value = 'Outstanding';
  form.oninput = filter;
  form.onreset = () => setTimeout(filter,0);
  form.onsubmit = event => event.preventDefault();
  $('#random').onclick = () => matches[Math.floor(Math.random()*matches.length)]?.click();
  filter();
}
document.querySelectorAll('.share').forEach(button => {
  button.onclick = async () => {
    const verdict = button.dataset.verdict;
    const url = $('link[rel=canonical]').href + (verdict ? '#hammer' : '');
    const title = $('meta[property="og:title"]').content;
    const text = verdict ? 'Final disposition · '+verdict : title;
    const status = button.nextElementSibling;
    status.textContent = '';
    try {
      if (navigator.share) await navigator.share({title,text,url});
      else {
        await navigator.clipboard.writeText(verdict ? text + String.fromCharCode(10) + url : url);
        button.nextElementSibling.textContent = 'Link copied';
      }
    } catch (err) {
      if (err.name !== 'AbortError') status.textContent = verdict ? text+' '+url : url;
    }
  };
});
const aged = [...document.querySelectorAll('[data-age]')].filter(li => {
  const days = Math.floor((Date.now()-Date.parse(li.dataset.age))/86400000);
  li.querySelector('small').textContent = days+' days without an update. Management thanks you for your continued patience.';
  return days >= 7;
});
if (aged.length) {
  aged.sort((a,b)=>Date.parse(a.dataset.age)-Date.parse(b.dataset.age));
  $('#forgotten').hidden = false;
  $('#overdue').textContent = aged.length+' waiting at least a week. The escalation went straight to the guy who ignored it.';
  $('#oldest').hidden = aged.length < 2;
  $('#oldest').onclick = () => aged.forEach((li,i)=>li.hidden=i!==0);
  $('#neglect').hidden = aged.length < 2;
  $('#neglect').onclick = () => {
    const pool = aged.filter(li=>li.hidden);
    aged.forEach(li=>li.hidden=true);
    (pool[Math.floor(Math.random()*pool.length)] || aged[0]).hidden=false;
  };
  $('#neglect').click();
}

document.querySelectorAll('[data-filed]').forEach(s=>{
  const days=Math.max(0,Math.floor((Date.now()-Date.parse(s.dataset.filed))/86400000));
  s.textContent=days+' days since filing';
});

if ($('#fix-search')) {
  const form = $('#fix-search'), list = $('#fix-list'), pager = $('#fix-pages');
  const cards = [...list.querySelectorAll('.fix-feature')];
  const count = $('#fix-count');
  const size = 10;
  let page = 0;
  function refresh(first = 0) {
    const {q, subject, sort} = Object.fromEntries(new FormData(form));
    const terms = q.toLowerCase().trim().split(/\s+/);
    const results = cards.filter(card =>
      (!subject || card.dataset.subject === subject) &&
      terms.every(word => card.querySelector('.fix-copy').textContent.toLowerCase().includes(word)));
    if (sort) results.sort((a,b) => {
      const x = a.dataset, y = b.dataset;
      if (sort === 'short' && x.minutes !== y.minutes) return x.minutes - y.minutes;
      if (!x.time !== !y.time) return x.time ? -1 : 1;
      return (sort === 'old' ? 1 : -1) * (x.time-y.time || x.id-y.id);
    });
    page = first;
    const end = Math.min(first+size,results.length);
    cards.forEach(card => card.hidden = true);
    for (const card of results.slice(first,end)) {
      card.hidden = false;

      list.append(card);
    }
    count.textContent = results.length ? (first+1)+'–'+end+' of '+results.length+' Bug Fixes' : 'No matches. Try another search or reset.';
    pager.hidden = results.length <= size;
    pager.firstElementChild.disabled = !first;
    pager.lastElementChild.disabled = end >= results.length;
    pager.querySelector('span').textContent = (1+first/size)+' / '+Math.ceil(results.length/size);
  }
  form.hidden = false;
  form.onsubmit = e => e.preventDefault();
  form.oninput = () => refresh();
  form.onreset = () => setTimeout(refresh,0);
  pager.firstElementChild.onclick = () => {refresh(page-size); form.scrollIntoView()};
  pager.lastElementChild.onclick = () => {refresh(page+size); form.scrollIntoView()};
  refresh();
}

if ($('#system-notice')) {
  const warning = $('#system-notice'), ack = $('#ack');
  const acknowledged = 'lth-beta-090-ack';
  try { warning.hidden = localStorage.getItem(acknowledged) === 'yes'; } catch {}
  ack.hidden = false;
  ack.onclick = () => {
    try { localStorage.setItem(acknowledged,'yes'); } catch {}
    warning.hidden = true;
    const next = $('#welcome');
    next.tabIndex = -1;
    next.focus({preventScroll:true});
    next.scrollIntoView();
  };
}

const hammer = document.querySelector('#hammer');
if (hammer) {
  const replay = hammer.querySelector('.impact');
  const output = hammer.querySelector('output');
  let hits = 0;
  function strike() {
    hammer.classList.remove('struck');
    void hammer.offsetWidth;
    hammer.classList.add('struck');
  }
  replay.hidden = false;
  replay.onclick = () => {
    strike();
    hits++;
    output.textContent = hits === 10
      ? 'Unauthorized hammer activity detected. Management has been notified. Management is you.'
      : 'Impact '+hits+' · Humanity still running.';
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries=>{
      if (entries.some(entry=>entry.isIntersecting)) {
        strike();
        observer.disconnect();
      }
    },{threshold:0.1});
    observer.observe(hammer);
  }
}

// Store IDs only. All titles and destinations come from the published catalog.
document.querySelectorAll('.reader-tools').forEach(el=>el.hidden=false);
function readerQueue(){
  const report = $('[data-ticket]');
  const panel = $('#personal');
  if (!report && !panel) return;
  const status = panel ? $('#disk') : report.querySelector('[role=status]');
  const key = 'lth-reader-v1';
  const save = $('.save-ticket');
  function unavailable(){
    status.textContent = 'Browser storage unavailable. Check site permissions to use your queue.';
    if (save) save.disabled=true;
    if (panel) panel.hidden=true;
  }
  function read(){
    const data = JSON.parse(localStorage.getItem(key)||'{}');
    const ids = x=>Array.isArray(x) ? [...new Set(x.filter(Number.isInteger))] : [];
    return {saved:ids(data.saved), recent:ids(data.recent), remember:data.remember===true};
  }
  function change(update){
    try {
      const data=read();
      update(data);
      localStorage.setItem(key,JSON.stringify(data));
      render(data);
    } catch {unavailable()}
  }
  function list(name, ids){
    const ul = $('#'+name);
    ul.replaceChildren();
    for (const id of ids){
      const source=$('#catalog').content.querySelector('[data-id="'+id+'"]');
      if (!source) continue;
      const li=document.createElement('li');
      li.append(source.cloneNode(true));
      if (name==='saved'){
        const remove=document.createElement('button');
        remove.textContent='Remove';
        remove.setAttribute('aria-label','Remove '+source.textContent);
        remove.onclick=()=>change(d=>d.saved=d.saved.filter(n=>n!==id));
        li.append(remove);
      }
      ul.append(li);
    }
    if (!ul.children.length){
      const empty=document.createElement('li');
      empty.textContent=name==='saved'?'Choose Save bug on any report to put it here.':'No recent reports.';
      ul.append(empty);
    }
  }
  function render(data){
    if (panel){
      panel.hidden=false;
      $('#remember').checked=data.remember;
      list('saved',data.saved);
      list('recent',data.recent);
      $('#erase').disabled=!data.recent.length;
    } else {
      const saved=data.saved.includes(Number(report.dataset.ticket));
      save.textContent=saved?'★ Saved':'☆ Save bug';
      save.setAttribute('aria-pressed',saved);
    }
  }
  function refresh(){
    try {render(read())} catch {unavailable()}
  }
  if (panel){
    $('#remember').onchange=e=>change(d=>d.remember=e.target.checked);
    $('#erase').onclick=()=>change(d=>d.recent=[]);
  } else {
    const id=Number(report.dataset.ticket);
    save.onclick=()=>change(d=>{
      d.saved=d.saved.includes(id)?d.saved.filter(n=>n!==id):[id,...d.saved];
    });
    try {
      if (read().remember) change(d=>d.recent=[id,...d.recent.filter(n=>n!==id)].slice(0,20));
    } catch {unavailable()}
  }
  refresh();
  window.addEventListener('pageshow',refresh);
  window.addEventListener('storage',refresh);
}
readerQueue();
