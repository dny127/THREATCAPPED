// THREATCAPPED Guild Website - JavaScript
// - Animated burning ash background
// - NAXX Raid Signup (n8n webhook)
// - Simple Account + localStorage for characters & signup history

// Webhook URL
const WEBHOOK_URL = "https://dyland127.app.n8n.cloud/webhook-test/Signup";

// Storage keys
const STORE = {
  account: 'tc_account',
  chars: 'tc_characters',
  history: 'tc_signup_history'
};

// Initialize page
document.addEventListener('DOMContentLoaded', function() {
  setupFormListener();
  initAshBackground();
  initAccountUI();
  initHashRouter();
});

// =============== Animated Burning Ash Background ===============
function initAshBackground(){
  const canvas = document.getElementById('bg-ash');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  let dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  let W, H, particles, lastT = 0;

  function resize(){
    W = canvas.width = Math.floor(innerWidth * dpr);
    H = canvas.height = Math.floor(innerHeight * dpr);
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
    spawnParticles();
  }

  function spawnParticles(){
    const count = Math.floor((innerWidth * innerHeight) / 18000); // responsive density
    particles = new Array(count).fill(0).map(()=>makeParticle());
  }

  function makeParticle(){
    const ember = Math.random() < 0.35; // some are glowing embers
    return {
      ember,
      x: Math.random() * W,
      y: H + Math.random() * H, // start mostly below for a stream upward
      z: Math.random() * 1 + 0.3, // parallax depth
      vx: (Math.random() - 0.5) * 0.08 * dpr,
      vy: -(Math.random() * 0.25 + 0.15) * dpr, // rises
      size: ember ? (Math.random()*1.6 + 0.8) * dpr : (Math.random()*1.2 + 0.6) * dpr,
      rot: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.01,
      heat: Math.random(),
    };
  }

  function step(t){
    const dt = Math.min(32, t - (lastT || t));
    lastT = t;

    // global speed scaler (25% of previous)
    const SPEED = 0.25;
    const dtS = dt * SPEED;

    // wind pulses
    const wind = Math.sin(t * 0.0003) * 0.12 * dpr;

    ctx.clearRect(0,0,W,H);

    for(let p of particles){
      // update (scaled)
      p.x += (p.vx + wind * p.z) * dtS;
      p.y += p.vy * dtS * (0.6 + p.z*0.8);
      p.rot += p.rotSpeed * dtS;
      // slight flicker for embers
      if(p.ember){ p.heat += (Math.random()-0.5)*0.06; p.heat = Math.max(0, Math.min(1, p.heat)); }

      // recycle
      if(p.y < -20 * dpr || p.x < -20 * dpr || p.x > W + 20 * dpr){
        Object.assign(p, makeParticle(), { y: H + 10*Math.random()*dpr });
      }

      // draw
      if(p.ember){ drawEmber(p); } else { drawAsh(p); }
    }
    requestAnimationFrame(step);
  }

  function drawEmber(p){
    const r = p.size * (1.2 + p.heat*0.8);
    const gx = p.x, gy = p.y;
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, r*3);
    const color = heatColor(p.heat);
    grad.addColorStop(0, color.replace('ALPHA','0.9'));
    grad.addColorStop(0.35, color.replace('ALPHA','0.35'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(gx, gy, r*3, 0, Math.PI*2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  function heatColor(h){
    // from deep red to orange-yellow
    const r = 255;
    const g = Math.floor(80 + h*150);
    const b = Math.floor(20 + h*40);
    return `rgba(${r},${g},${b},ALPHA)`;
  }

  function drawAsh(p){
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = `rgba(210,215,220,${0.15 + 0.25*p.z})`;
    const w = p.size * (1.4 + p.z), h = p.size * (0.5 + Math.random()*0.4);
    ctx.fillRect(-w/2, -h/2, w, h);
    // tiny glow edge
    ctx.fillStyle = `rgba(255,210,120,${0.06 * (1+p.z)})`;
    ctx.fillRect(-w/2, -h/2, w, h);
    ctx.restore();
  }

  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(step);
}

// =============== Signup Form ===============
function setupFormListener() {
  const form = document.getElementById('signupForm');
  if (form) form.addEventListener('submit', handleFormSubmit);
}

// Open signup modal
function openSignupModal() {
  const modal = document.getElementById('signupModal');
  // preload with first saved character if available
  const chars = loadJSON(STORE.chars, []);
  if(chars.length){
    const c = chars[0];
    const pn = document.getElementById('playerName');
    const pc = document.getElementById('playerClass');
    const pr = document.getElementById('playerRole');
    if(pn) pn.value = c.name || '';
    if(pc) pc.value = c.class || '';
    if(pr) pr.value = c.role || '';
  }
  modal.style.display = 'block';
  setTimeout(() => modal.classList.add('show'), 10);
}

// Close modal
function closeModal() {
  const modal = document.getElementById('signupModal');
  modal.classList.remove('show');
  setTimeout(() => { modal.style.display = 'none'; }, 300);
}

// Handle form submission
async function handleFormSubmit(e) {
  e.preventDefault();

  const playerName = document.getElementById('playerName').value.trim();
  const playerClass = document.getElementById('playerClass').value;
  const playerRole = document.getElementById('playerRole').value;
  const remember = document.getElementById('rememberChar')?.checked;

  if (!playerName || !playerClass || !playerRole) {
    alert('Please fill in all fields');
    return;
  }

  const signupData = { name: playerName, class: playerClass, role: playerRole, eventName: "NAXX Raid" };

  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(signupData)
    });

    if (response.ok) {
      closeModal();
      showConfirmationMessage(`✅ Signed up for NAXX Raid!`);

      // optionally remember character
      if(remember){
        const chars = loadJSON(STORE.chars, []);
        if(!chars.some(c => c.name.toLowerCase()===playerName.toLowerCase())){
          chars.unshift({ name: playerName, class: playerClass, role: playerRole });
          saveJSON(STORE.chars, chars);
          renderCharList();
        }
      }

      // record history
      const history = loadJSON(STORE.history, []);
      history.unshift({ ts: Date.now(), event: signupData.eventName, name: playerName, class: playerClass, role: playerRole });
      saveJSON(STORE.history, history);
      renderHistory();

      // clear form
      document.getElementById('playerName').value = '';
      document.getElementById('playerClass').value = '';
      document.getElementById('playerRole').value = '';
    } else {
      const errorText = await response.text();
      throw new Error(`Webhook failed (${response.status}): ${errorText}`);
    }
  } catch (error) {
    console.error('Error sending signup:', error);
    alert(`Failed to sign up: ${error.message}. Check console for details.`);
  }
}

// Show confirmation message
function showConfirmationMessage(message) {
  const confirmationMessage = document.getElementById('confirmationMessage');
  const confirmationText = document.getElementById('confirmationText');
  confirmationText.textContent = message; confirmationMessage.classList.add('show');
  setTimeout(() => confirmationMessage.classList.remove('show'), 3000);
}

// =============== Upcoming raids list ===============
const UPCOMING_RAIDS = [
  { id: 'naxx-001', title: 'Naxxramas Progression', time: 'Fri 20:00 Server', tag: '40-Man', eventName: 'NAXX Raid' },
  { id: 'mc-002', title: 'Molten Core Speed Run', time: 'Sat 19:30 Server', tag: '40-Man', eventName: 'Molten Core' },
  { id: 'zg-003', title: 'Zul’Gurub Reset Farm', time: 'Sun 18:00 Server', tag: '20-Man', eventName: 'Zul’Gurub' }
];
let CURRENT_EVENT = null;

// =============== Consumes data ===============
const CONSUMES_RAIDS = [
  { id:'mc', title:'Molten Core', tag:'40-Man' },
  { id:'ony', title:'Onyxia', tag:'40-Man' },
  { id:'bwl', title:'Blackwing Lair', tag:'40-Man' },
  { id:'zg', title:'Zul’Gurub', tag:'20-Man' },
  { id:'aq20', title:'AQ20 (Ruins)', tag:'20-Man' },
  { id:'aq40', title:'AQ40 (Temple)', tag:'40-Man' },
  { id:'naxx', title:'Naxxramas', tag:'40-Man' },
];
const CLASSES = ['Warrior','Mage','Priest','Rogue','Hunter','Warlock','Druid','Paladin','Shaman'];
// Simple baseline recommendations per role; mapped by class per raid for demo.
const BASE_CONSUMES = {
  DPS: ['Elixir of the Mongoose/Arcane Elixir','Juju Might/Juju Power','Smoked Desert Dumplings','Elixir of Giants (melee)','Winterfall Firewater','Major Mana or Major Healing','Rumsey Rum Black Label','Weapon Oil/Sharpening Stone','Flask of Supreme Power or Titans'],
  HEAL: ['Major Mana Potions','Nightfin Soup','Sagefish Delight (alt)','Brilliant Mana Oil','Elixir of Greater Intellect','Elixir of Fortitude','Rumsey Rum Black Label','Demonic/Runes (if allowed)','Flask of Distilled Wisdom'],
  TANK: ['Elixir of the Mongoose','Elixir of Fortitude','Stoneshield Potion','Rumsey Rum Black Label','Smoked Desert Dumplings','Juju Might/Power','Major Health','Oil/Stone as appropriate','Flask of the Titans']
};
const CONSUMES_DATA = {
  mc: {
    Warrior: BASE_CONSUMES.TANK,
    Rogue: BASE_CONSUMES.DPS,
    Hunter: BASE_CONSUMES.DPS,
    Mage: BASE_CONSUMES.DPS,
    Warlock: BASE_CONSUMES.DPS,
    Priest: BASE_CONSUMES.HEAL,
    Druid: BASE_CONSUMES.HEAL,
    Paladin: BASE_CONSUMES.HEAL,
    Shaman: BASE_CONSUMES.HEAL,
  },
  bwl: {
    Warrior: BASE_CONSUMES.TANK,
    Rogue: BASE_CONSUMES.DPS,
    Hunter: BASE_CONSUMES.DPS,
    Mage: BASE_CONSUMES.DPS,
    Warlock: BASE_CONSUMES.DPS,
    Priest: BASE_CONSUMES.HEAL,
    Druid: BASE_CONSUMES.HEAL,
    Paladin: BASE_CONSUMES.HEAL,
    Shaman: BASE_CONSUMES.HEAL,
  },
  aq40: {
    Warrior: BASE_CONSUMES.TANK.concat(['Nature Protection Potions']),
    Rogue: BASE_CONSUMES.DPS.concat(['Nature Protection Potions']),
    Hunter: BASE_CONSUMES.DPS.concat(['Nature Protection Potions']),
    Mage: BASE_CONSUMES.DPS,
    Warlock: BASE_CONSUMES.DPS,
    Priest: BASE_CONSUMES.HEAL.concat(['Nature Protection Potions']),
    Druid: BASE_CONSUMES.HEAL.concat(['Nature Protection Potions']),
    Paladin: BASE_CONSUMES.HEAL.concat(['Nature Protection Potions']),
    Shaman: BASE_CONSUMES.HEAL.concat(['Nature Protection Potions']),
  },
  naxx: {
    Warrior: BASE_CONSUMES.TANK.concat(['Frost Protection Potions']),
    Rogue: BASE_CONSUMES.DPS.concat(['Frost Protection Potions']),
    Hunter: BASE_CONSUMES.DPS.concat(['Frost Protection Potions']),
    Mage: BASE_CONSUMES.DPS,
    Warlock: BASE_CONSUMES.DPS,
    Priest: BASE_CONSUMES.HEAL,
    Druid: BASE_CONSUMES.HEAL,
    Paladin: BASE_CONSUMES.HEAL,
    Shaman: BASE_CONSUMES.HEAL,
  }
};

function renderUpcomingRaids(){
  const holder = document.getElementById('raidList');
  if(!holder) return;
  holder.innerHTML = '';
  UPCOMING_RAIDS.forEach(ev => {
    const row = document.createElement('div');
    row.className = 'notif';
    row.innerHTML = `
      <div class="meta">
        <div class="title">${ev.title}</div>
        <div class="time">${ev.time}</div>
      </div>
      <span class="tag">${ev.tag}</span>
      <div class="actions">
        <button class="btn signup" data-id="${ev.id}">Sign Up</button>
      </div>`;
    row.querySelector('button').addEventListener('click', ()=> openEventSignup(ev.id));
    holder.appendChild(row);
  });
}

// =============== Consumes page renderer ===============
function renderConsumes(){
  const holder = document.getElementById('consumesList');
  if(!holder) return;
  holder.innerHTML = '';
  const CLASS_COLORS = {
    Warrior: {bg:'#C79C6E', fg:'#121212'},
    Mage: {bg:'#69CCF0', fg:'#0c1116'},
    Priest: {bg:'#FFFFFF', fg:'#0c0c0c'},
    Rogue: {bg:'#FFF569', fg:'#1a1600'},
    Hunter: {bg:'#ABD473', fg:'#0c1407'},
    Warlock: {bg:'#9482C9', fg:'#0e0d14'},
    Druid: {bg:'#FF7D0A', fg:'#1a0b03'},
    Paladin: {bg:'#F58CBA', fg:'#140a0f'},
    Shaman: {bg:'#0070DE', fg:'#e7f1ff'},
  };
  CONSUMES_RAIDS.forEach(raid=>{
    const row = document.createElement('div');
    row.className = 'consumes-row';
    row.innerHTML = `
      <div class="raid-main">
        <div class="raid-title">${raid.title}</div>
        <span class="raid-tag">${raid.tag}</span>
      </div>
      <div class="class-pills"></div>
    `;
    const pills = row.querySelector('.class-pills');
    CLASSES.forEach(cls=>{
      const pill = document.createElement('button');
      pill.className = 'class-pill';
      pill.textContent = cls;
      const c = CLASS_COLORS[cls] || {bg:'#888', fg:'#111'};
      pill.style.background = `linear-gradient(180deg, ${c.bg}, ${shadeColor(c.bg, -12)})`;
      pill.style.color = c.fg;
      pill.addEventListener('click', ()=> openConsumesModal(raid.id, cls));
      pills.appendChild(pill);
    });
    holder.appendChild(row);
  });
}

function openConsumesModal(raidId, cls){
  const list = document.getElementById('consumesModalList');
  const title = document.getElementById('consumesModalTitle');
  const raid = CONSUMES_RAIDS.find(r=>r.id===raidId);
  title.textContent = `${raid?.title || ''} — ${cls} Consumes`;
  const items = (CONSUMES_DATA[raidId] && CONSUMES_DATA[raidId][cls]) ? CONSUMES_DATA[raidId][cls] : ['Standard raid consumes'];
  list.innerHTML='';
  items.forEach(it=>{ const li = document.createElement('li'); li.textContent = it; list.appendChild(li); });
  const modal = document.getElementById('consumesModal');
  modal.style.display = 'block'; setTimeout(()=> modal.classList.add('show'), 10);
}
function closeConsumesModal(){
  const modal = document.getElementById('consumesModal');
  modal.classList.remove('show'); setTimeout(()=> modal.style.display='none', 300);
}

// util to darken hex color slightly for gradient
function shadeColor(hex, percent){
  // hex like #RRGGBB
  const num = parseInt(hex.replace('#',''),16);
  let r = (num >> 16) & 0xFF, g = (num >> 8) & 0xFF, b = num & 0xFF;
  r = Math.max(0, Math.min(255, Math.round(r + (percent/100)*255)));
  g = Math.max(0, Math.min(255, Math.round(g + (percent/100)*255)));
  b = Math.max(0, Math.min(255, Math.round(b + (percent/100)*255)));
  return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
}

function openEventSignup(eventId){
  const ev = UPCOMING_RAIDS.find(e=>e.id===eventId);
  if(!ev) return;
  CURRENT_EVENT = ev;
  // ensure characters exist
  const chars = loadJSON(STORE.chars, []);
  const modal = document.getElementById('eventSignupModal');
  const select = document.getElementById('eventCharSelect');
  const title = document.getElementById('eventSignupTitle');
  title.textContent = `Sign Up — ${ev.title}`;
  select.innerHTML = '';
  chars.forEach((c, idx)=>{
    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = `${c.name} — ${c.class} (${c.role})`;
    select.appendChild(opt);
  });
  document.querySelector('#eventSignupModal .no-chars-hint').style.display = chars.length? 'none':'block';
  if(chars.length===0){ openAccountModal(); return; }
  modal.style.display = 'block'; setTimeout(()=> modal.classList.add('show'), 10);
}
function closeEventSignup(){
  const modal = document.getElementById('eventSignupModal');
  modal.classList.remove('show'); setTimeout(()=> modal.style.display='none', 300);
}

document.addEventListener('DOMContentLoaded', ()=>{
  const btn = document.getElementById('confirmEventSignupBtn');
  if(btn){ btn.addEventListener('click', confirmEventSignup); }
});

async function confirmEventSignup(){
  const idx = parseInt(document.getElementById('eventCharSelect').value, 10);
  const chars = loadJSON(STORE.chars, []);
  const acct = loadJSON(STORE.account, {});
  const char = chars[idx];
  if(!char || !CURRENT_EVENT){ alert('Select a character'); return; }
  const payload = {
    eventId: CURRENT_EVENT.id,
    eventName: CURRENT_EVENT.eventName,
    title: CURRENT_EVENT.title,
    time: CURRENT_EVENT.time,
    character: char,
    account: acct
  };
  try{
    const res = await fetch(WEBHOOK_URL, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    if(!res.ok){ throw new Error(await res.text()); }
    showConfirmationMessage(`✅ Signed up ${char.name} for ${CURRENT_EVENT.eventName}`);
    // record history
    const history = loadJSON(STORE.history, []);
    history.unshift({ ts: Date.now(), event: CURRENT_EVENT.eventName, name: char.name, class: char.class, role: char.role });
    saveJSON(STORE.history, history);
    renderHistory();
    closeEventSignup();
  }catch(err){
    alert('Failed to sign up: ' + err.message);
  }
}

// =============== Account / Characters (localStorage) ===============
function initAccountUI(){
  // open/close wired to buttons in HTML
  const acctForm = document.getElementById('accountForm');
  const addCharBtn = document.getElementById('addCharacterBtn');

  // preload header initials
  updateAccountHeader();
  renderCharList();
  renderHistory();

  if(acctForm){
    acctForm.addEventListener('submit', (e)=>{
      e.preventDefault();
      const name = document.getElementById('acctName').value.trim();
      const email = document.getElementById('acctEmail').value.trim();
      if(!name || !email){ alert('Please enter name and email'); return; }
      saveJSON(STORE.account, { name, email });
      updateAccountHeader();
      showConfirmationMessage('✅ Account saved');
    });
  }

  if(addCharBtn){
    addCharBtn.addEventListener('click', ()=>{
      const name = document.getElementById('charName').value.trim();
      const cls = document.getElementById('charClass').value;
      const role = document.getElementById('charRole').value;
      if(!name || !cls || !role){ alert('Fill character name, class, and role'); return; }
      const chars = loadJSON(STORE.chars, []);
      if(!chars.some(c => c.name.toLowerCase()===name.toLowerCase())){
        chars.unshift({ name, class: cls, role });
        saveJSON(STORE.chars, chars);
        renderCharList();
        document.getElementById('charName').value = '';
        document.getElementById('charClass').value = '';
        document.getElementById('charRole').value = '';
      } else {
        alert('Character already exists');
      }
    });
  }
}

function openAccountModal(){
  const modal = document.getElementById('accountModal');
  modal.style.display = 'block';
  setTimeout(()=> modal.classList.add('show'), 10);
}
function closeAccountModal(){
  const modal = document.getElementById('accountModal');
  modal.classList.remove('show');
  setTimeout(()=> modal.style.display='none', 300);
}

function updateAccountHeader(){
  const data = loadJSON(STORE.account, null);
  const btn = document.querySelector('.account-btn .acct-initial');
  if(btn){
    const initials = data?.name ? data.name.split(/\s+/).map(s=>s[0]).slice(0,2).join('').toUpperCase() : 'AC';
    btn.textContent = initials || 'AC';
  }
}

function renderCharList(){
  const list = document.getElementById('charList');
  if(!list) return;
  const chars = loadJSON(STORE.chars, []);
  list.innerHTML = '';
  chars.forEach((c, idx)=>{
    const li = document.createElement('li');
    li.innerHTML = `<span>${c.name} — ${c.class} (${c.role})</span>`;
    const del = document.createElement('button');
    del.textContent = 'Remove';
    del.addEventListener('click', ()=>{
      chars.splice(idx,1); saveJSON(STORE.chars, chars); renderCharList();
    });
    li.appendChild(del); list.appendChild(li);
  });
}

function renderHistory(){
  const list = document.getElementById('signupHistory');
  if(!list) return;
  const items = loadJSON(STORE.history, []);
  list.innerHTML='';
  items.forEach(it=>{
    const when = new Date(it.ts).toLocaleString();
    const li = document.createElement('li');
    li.textContent = `${when} — ${it.event}: ${it.name} (${it.class} ${it.role})`;
    list.appendChild(li);
  });
}

// General modal outside click (both modals)
window.addEventListener('click', (e)=>{
  const m1 = document.getElementById('signupModal');
  const m2 = document.getElementById('accountModal');
  if(e.target === m1) closeModal();
  if(e.target === m2) closeAccountModal();
});

// Keyboard navigation
document.addEventListener('keydown', function(event) {
  if (event.key === 'Escape') { closeModal(); closeAccountModal(); }
});

// =============== Storage helpers ===============
function loadJSON(key, fallback){
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function saveJSON(key, val){ localStorage.setItem(key, JSON.stringify(val)); }

// =============== Simple hash router for SPA pages (keeps canvas/animations alive) ===============
function initHashRouter(){
  function showFromHash(){ showPageFromHash(); }
  // initial render and listeners
  showPageFromHash();
  window.addEventListener('hashchange', showFromHash);
  // ensure nav active state on first load as well
  setActiveNav((location.hash || '#home').slice(1).toLowerCase());
}

function showPageFromHash(){
  const page = (location.hash || '#home').slice(1).toLowerCase() || 'home';
  showPage(page);
}

function showPage(page){
  const home = document.getElementById('page-home');
  const about = document.getElementById('page-about');
  const consumes = document.getElementById('page-consumes');
  const economy = document.getElementById('page-economy');
  if(home) home.style.display = (page === 'home' || page === '') ? '' : 'none';
  if(about) about.style.display = (page === 'about') ? '' : 'none';
  if(consumes) consumes.style.display = (page === 'consumes') ? '' : 'none';
  if(economy) economy.style.display = (page === 'economy') ? '' : 'none';
  setActiveNav(page);
  // hydrate dynamic sections when they are shown
  if(page === 'home'){ renderUpcomingRaids(); }
  if(page === 'consumes'){ renderConsumes(); }
}

function setActiveNav(page){
  document.querySelectorAll('.nav-list a').forEach(a=> a.classList.remove('active'));
  let sel = `.nav-list a[href="#${page}"]`;
  if(!page || !document.querySelector(sel)) sel = '.nav-list a[href="#home"]';
  const target = document.querySelector(sel);
  if(target) target.classList.add('active');
}
