(() => {
  const qs = new URLSearchParams(location.search);
  const token = (qs.get('t') || '').trim();

  const isFile = location.protocol === 'file:';
  const OFFLINE = !!window.__OFFLINE_MODE__ || isFile;

  const el = (id) => document.getElementById(id);
  const fxCanvas = el('fxCanvas');
  const ctx = fxCanvas ? fxCanvas.getContext('2d') : null;

  function resizeCanvas(){
    if(!fxCanvas) return;
    fxCanvas.width = window.innerWidth * devicePixelRatio;
    fxCanvas.height = window.innerHeight * devicePixelRatio;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // --- Drawer
  const drawer = el('drawer');
  const menuBtn = el('menuBtn');
  const closeDrawer = el('closeDrawer');
  function openDrawer(){
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden','false');
  }
  function hideDrawer(){
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden','true');
  }
  menuBtn?.addEventListener('click', openDrawer);
  closeDrawer?.addEventListener('click', hideDrawer);
  drawer?.addEventListener('click', (e)=>{
    if(e.target.classList.contains('drawer-link')) hideDrawer();
  });

  // Smooth scroll for anchors
  document.querySelectorAll('a[href^="#"]').forEach(a=>{
    a.addEventListener('click', (e)=>{
      const href = a.getAttribute('href');
      if(!href || href === '#') return;
      const t = document.querySelector(href);
      if(t){
        e.preventDefault();
        t.scrollIntoView({behavior:'smooth', block:'start'});
      }
    });
  });

  // Reveal sections
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(en=>{
      if(en.isIntersecting) en.target.classList.add('in');
    });
  }, {threshold: 0.12});
  document.querySelectorAll('.reveal').forEach(s=>io.observe(s));

  // --- Confetti / sparkles (simple particles)
  let particles = [];
  let fxRunning = false;
  function burstFx(count=120){
    if(!ctx) return;
    const w = fxCanvas.width;
    const h = fxCanvas.height;
    const cx = w*0.5;
    const cy = h*0.25;
    const colors = ['#F3E9DD','#EFD6D2','#D7E2D5','#D7E3F2','#E3D7F2','#F7F2E8','#FFFFFF'];
    for(let i=0;i<count;i++){
      const ang = Math.random()*Math.PI*2;
      const sp = 2 + Math.random()*7;
      particles.push({
        x: cx, y: cy,
        vx: Math.cos(ang)*sp*devicePixelRatio,
        vy: (Math.sin(ang)*sp - 4)*devicePixelRatio,
        g: 0.22*devicePixelRatio,
        r: (2+Math.random()*4)*devicePixelRatio,
        a: 1,
        rot: Math.random()*Math.PI,
        vr: (Math.random()-0.5)*0.25,
        c: colors[(Math.random()*colors.length)|0]
      });
    }
    if(!fxRunning){
      fxRunning = true;
      requestAnimationFrame(tickFx);
    }
  }
  function tickFx(){
    if(!ctx) return;
    ctx.clearRect(0,0,fxCanvas.width,fxCanvas.height);
    particles = particles.filter(p=>p.a>0.02 && p.y < fxCanvas.height*1.2);
    for(const p of particles){
      p.vy += p.g;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.a *= 0.985;
      ctx.save();
      ctx.globalAlpha = p.a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.r, -p.r, p.r*2, p.r*2);
      ctx.restore();
    }
    if(particles.length){
      requestAnimationFrame(tickFx);
    }else{
      fxRunning = false;
      ctx.clearRect(0,0,fxCanvas.width,fxCanvas.height);
    }
  }

  // --- Helpers
  const pad2 = (n) => String(n).padStart(2,'0');

  function makeYandexSrc(center, zoom, markers){
    const pts = markers.map(m => `${m.lon},${m.lat},${m.marker}`).join('~');
    return `https://yandex.ru/map-widget/v1/?ll=${encodeURIComponent(center.lon + ',' + center.lat)}&z=${zoom}&pt=${encodeURIComponent(pts)}`;
  }
  function makeYandexLink(center, zoom, marker){
    return `https://yandex.ru/maps/?ll=${encodeURIComponent(center.lon + ',' + center.lat)}&z=${zoom}&pt=${encodeURIComponent(marker.lon + ',' + marker.lat + ',' + marker.marker)}`;
  }

  // --- Offline storage
  const LS_KEY = (t) => `wedding_v4_${t || 'guest'}`;
  function offlineLoad(t){
    try{ return JSON.parse(localStorage.getItem(LS_KEY(t)) || '{}'); }catch(e){ return {}; }
  }
  function offlineSave(t, data){
    localStorage.setItem(LS_KEY(t), JSON.stringify(data));
  }

  // --- UI bind
  const greetingEl = el('greeting');
  const tgBtn = el('tgBtn');
  const timelineEl = el('timeline');
  const mapFrame = el('mapFrame');
  const mapLabel = el('mapLabel');
  const openMapsBtn = el('openMapsBtn');
  const swatchesEl = el('swatches');

  const tokenNotice = el('tokenNotice');
  const rsvpForm = el('rsvpForm');
  const savedBadge = el('savedBadge');
  const rsvpToast = el('rsvpToast');

  const dietSel = el('diet');
  const dietOther = el('dietOther');
  const alcoholSel = el('alcohol');
  const commentTa = el('comment');
  const saveRsvpBtn = el('saveRsvpBtn');
  const resetRsvpBtn = el('resetRsvpBtn');

  const noReasonBlock = el('noReasonBlock');
  const noReasonSel = el('noReason');
  const noReasonOtherWrap = el('noReasonOtherWrap');
  const noReasonOther = el('noReasonOther');

  const cdDays = el('cdDays');
  const cdHours = el('cdHours');
  const cdMins = el('cdMins');
  const cdSecs = el('cdSecs');

  const wishName = el('wishName');
  const wishMessage = el('wishMessage');
  const wishPhoto = el('wishPhoto');
  const sendWishBtn = el('sendWishBtn');
  const wishesList = el('wishesList');

  const emojiBar = el('emojiBar');
  const stickersModal = el('stickersModal');
  const openStickersBtn = el('openStickersBtn');
  const closeStickers = el('closeStickers');
  const closeStickersBtn = el('closeStickersBtn');
  const stickersGrid = el('stickersGrid');

  const stickerPreview = el('stickerPreview');
  const stickerPreviewImg = el('stickerPreviewImg');
  const clearStickerBtn = el('clearSticker');
  let selectedSticker = '';

  const photosLocked = el('photosLocked');
  const photosOpen = el('photosOpen');
  const eventPhoto = el('eventPhoto');
  const uploadPhotoBtn = el('uploadPhotoBtn');
  const photoGrid = el('photoGrid');

  function showToast(msg){
    if(!rsvpToast) return;
    rsvpToast.textContent = msg;
    rsvpToast.hidden = false;
    setTimeout(()=>{ rsvpToast.hidden = true; }, 1400);
  }

  function setGreeting(guest){
    if(!greetingEl) return;
    if(!guest){
      greetingEl.textContent = 'Дорогие гости!';
      return;
    }
    const name = guest.display_name || 'гости';
    const sal = guest.salutation || 'plural';
    if(sal === 'male') greetingEl.textContent = `Дорогой ${name}!`;
    else if(sal === 'female') greetingEl.textContent = `Дорогая ${name}!`;
    else if(sal === 'neutral') greetingEl.textContent = `Здравствуйте, ${name}!`;
    else greetingEl.textContent = `Дорогие ${name}!`;
  }

  function setTg(url){
    if(!tgBtn) return;
    tgBtn.href = url || 'https://t.me/';
  }

  function buildSwatches(palette){
    if(!swatchesEl) return;
    swatchesEl.innerHTML = '';
    (palette||[]).forEach(p=>{
      const div = document.createElement('div');
      div.className = 'swatch';
      div.innerHTML = `
        <div class="swatch-color" style="--c:${p.hex}"></div>
        <div class="swatch-name">${p.name}</div>
        <div class="swatch-hex">${p.hex}</div>
      `;
      swatchesEl.appendChild(div);
    });
  }

  function buildTimeline(schedule){
    if(!timelineEl) return;
    timelineEl.innerHTML = '';
    (schedule||[]).forEach((e, idx)=>{
      const item = document.createElement('div');
      item.className = 'timeline-item';
      item.dataset.idx = String(idx);
      item.dataset.lat = String(e.lat);
      item.dataset.lon = String(e.lon);
      item.dataset.marker = e.marker;
      item.dataset.color = e.color;
      item.dataset.title = e.title;
      item.dataset.place = e.place;
      item.dataset.address = e.address;
      item.innerHTML = `
        <div class="dot" style="--dot:${e.color}"></div>
        <div class="tl-time">${e.time}</div>
        <div class="tl-main">
          <div class="tl-title">${e.title}</div>
          <div class="tl-sub">${e.place} · ${e.address}</div>
        </div>
      `;
      item.addEventListener('click', ()=> selectSchedule(idx));
      timelineEl.appendChild(item);
    });
  }

  let state = {
    site: null,
    guest: null,
    rsvp: null,
    wishes: [],
    photos: [],
    map: null,
    event_started: false
  };

  function selectSchedule(idx){
    const schedule = state.site?.schedule || [];
    const ev = schedule[idx];
    if(!ev) return;

    // highlight
    document.querySelectorAll('.timeline-item').forEach(n=>n.classList.remove('active'));
    const node = document.querySelector(`.timeline-item[data-idx="${idx}"]`);
    node?.classList.add('active');

    // Update map
    const markers = schedule.map(s=>({lat:s.lat, lon:s.lon, marker:s.marker}));
    const center = {lon: ev.lon, lat: ev.lat};
    const src = makeYandexSrc(center, 16, markers);
    if(mapFrame) mapFrame.src = src;
    if(mapLabel) mapLabel.textContent = `${ev.title}: ${ev.address}`;
    if(openMapsBtn) openMapsBtn.href = makeYandexLink(center, 16, {lat:ev.lat, lon:ev.lon, marker:ev.marker});
  }

  function bindRsvp(rsvp){
    // prefill without "thanks"
    if(!rsvpForm) return;
    if(rsvp){
      savedBadge.hidden = false;
      // set radios
      const radio = rsvpForm.querySelector(`input[name="attending"][value="${rsvp.attending}"]`);
      if(radio) radio.checked = true;
      dietSel.value = rsvp.diet || '';
      alcoholSel.value = rsvp.alcohol || '';
      commentTa.value = rsvp.comment || '';
      if(dietSel.value === 'other'){
        dietOther.hidden = false;
        dietOther.value = rsvp.diet_other || '';
      } else {
        dietOther.hidden = true;
        dietOther.value = rsvp.diet_other || '';
      }

      if((rsvp.attending||'') === 'no'){
        noReasonBlock.hidden = false;
        noReasonSel.value = rsvp.no_reason || '';
        if(noReasonSel.value === 'other'){
          noReasonOtherWrap.hidden = false;
          noReasonOther.value = rsvp.no_reason_other || '';
        } else {
          noReasonOtherWrap.hidden = true;
          noReasonOther.value = rsvp.no_reason_other || '';
        }
      }else{
        noReasonBlock.hidden = true;
        noReasonSel.value = '';
        noReasonOtherWrap.hidden = true;
        noReasonOther.value = '';
      }
    }else{
      savedBadge.hidden = true;
    }
  }

  function getRsvpPayload(){
    const attending = (rsvpForm.querySelector('input[name="attending"]:checked')?.value || '').trim();
    const diet = (dietSel.value || '').trim();
    const diet_other = diet === 'other' ? (dietOther.value || '').trim() : '';
    const alcohol = (alcoholSel.value || '').trim();
    const comment = (commentTa.value || '').trim();
    const no_reason = (noReasonSel.value || '').trim();
    const no_reason_other = (no_reason === 'other') ? (noReasonOther.value || '').trim() : '';
    return { token, attending, diet, diet_other, alcohol, comment, no_reason, no_reason_other };
  }

  function resetRsvp(){
    rsvpForm.querySelectorAll('input[name="attending"]').forEach(i=>i.checked=false);
    dietSel.value='';
    dietOther.value=''; dietOther.hidden=true;
    alcoholSel.value='';
    commentTa.value='';
    noReasonBlock.hidden = true;
    noReasonSel.value='';
    noReasonOtherWrap.hidden=true;
    noReasonOther.value='';
  }

  function setRsvpEnabled(enabled){
    if(!rsvpForm) return;
    rsvpForm.querySelectorAll('input,textarea,select,button').forEach(x=>x.disabled = !enabled);
    if(!enabled){
      tokenNotice.hidden = false;
    } else {
      tokenNotice.hidden = true;
    }
  }

  // RSVP interactions
  rsvpForm?.addEventListener('change', (e)=>{
    if(e.target && e.target.name === 'attending'){
      const v = e.target.value;
      if(v === 'no'){
        noReasonBlock.hidden = false;
      } else {
        noReasonBlock.hidden = true;
        noReasonSel.value='';
        noReasonOtherWrap.hidden=true;
        noReasonOther.value='';
      }
    }
    if(e.target === dietSel){
      if(dietSel.value === 'other'){
        dietOther.hidden = false;
        dietOther.focus();
      } else {
        dietOther.hidden = true;
        dietOther.value='';
      }
    }
    if(e.target === noReasonSel){
      if(noReasonSel.value === 'other'){
        noReasonOtherWrap.hidden = false;
        noReasonOther.focus();
      } else {
        noReasonOtherWrap.hidden = true;
        noReasonOther.value='';
      }
    }
  });

  saveRsvpBtn?.addEventListener('click', async ()=>{
    if(!token){
      showToast('Нужна персональная ссылка');
      return;
    }
    const payload = getRsvpPayload();
    if(!payload.attending){
      showToast('Выберите вариант');
      return;
    }
    if(payload.attending === 'no' && payload.no_reason === 'other' && !payload.no_reason_other){
      showToast('Уточните причину');
      return;
    }

    if(OFFLINE){
      const data = offlineLoad(token);
      data.rsvp = payload;
      offlineSave(token, data);
      state.rsvp = payload;
      savedBadge.hidden = false;
      showToast('Ответ сохранён');
      burstFx(120);
      return;
    }

    try{
      const r = await fetch('/api/rsvp', {
        method:'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify(payload)
      });
      const j = await r.json();
      if(!j.ok){
        showToast('Ошибка');
        return;
      }
      state.rsvp = payload;
      savedBadge.hidden = false;
      showToast('Ответ сохранён');
      burstFx(120);
    }catch(e){
      showToast('Нет связи');
    }
  });

  resetRsvpBtn?.addEventListener('click', ()=>{
    resetRsvp();
    if(OFFLINE && token){
      const data = offlineLoad(token);
      delete data.rsvp;
      offlineSave(token, data);
    }
    savedBadge.hidden = true;
    showToast('Сброшено');
  });

  // --- Countdown
  function startCountdown(eventIso){
    const eventDate = new Date(eventIso + 'T00:00:00');
    function tick(){
      const now = new Date();
      let diff = Math.floor((eventDate - now)/1000);
      if(diff < 0) diff = 0;
      const days = Math.floor(diff / 86400); diff -= days*86400;
      const hours = Math.floor(diff / 3600); diff -= hours*3600;
      const mins = Math.floor(diff / 60); diff -= mins*60;
      const secs = diff;
      if(cdDays) cdDays.textContent = String(days);
      if(cdHours) cdHours.textContent = pad2(hours);
      if(cdMins) cdMins.textContent = pad2(mins);
      if(cdSecs) cdSecs.textContent = pad2(secs);
    }
    tick();
    setInterval(tick, 1000);
  }

  // Confetti on countdown section in-view once
  let countdownBurstDone = false;
  const cdSection = document.querySelector('#countdown');
  const cdIo = new IntersectionObserver((entries)=>{
    entries.forEach(en=>{
      if(en.isIntersecting && !countdownBurstDone){
        countdownBurstDone = true;
        burstFx(220);
      }
    });
  }, {threshold: 0.4});
  if(cdSection) cdIo.observe(cdSection);

  // --- Emoji bar
  const EMOJIS = ['💛','🤍','💐','✨','🎉','🥂','🌿','🌸','💍','🕊️','🎶','🎊','🧡','💜','💙','🩵','🩷','😄','🥰','😍'];
  function buildEmojiBar(){
    if(!emojiBar) return;
    emojiBar.innerHTML = '';
    EMOJIS.forEach(e=>{
      const b = document.createElement('button');
      b.type='button';
      b.className='emoji';
      b.textContent = e;
      b.addEventListener('click', ()=>{
        if(!wishMessage) return;
        const start = wishMessage.selectionStart || 0;
        const end = wishMessage.selectionEnd || 0;
        const t = wishMessage.value;
        wishMessage.value = t.slice(0,start) + e + t.slice(end);
        wishMessage.focus();
        wishMessage.selectionStart = wishMessage.selectionEnd = start + e.length;
      });
      emojiBar.appendChild(b);
    });
  }

  // Stickers
  function openStickers(){
    stickersModal.hidden = false;
  }
  function closeStickersModal(){
    stickersModal.hidden = true;
  }
  openStickersBtn?.addEventListener('click', openStickers);
  closeStickers?.addEventListener('click', closeStickersModal);
  closeStickersBtn?.addEventListener('click', closeStickersModal);

  function setSticker(src){
    selectedSticker = src;
    stickerPreview.hidden = false;
    stickerPreviewImg.src = src;
  }
  function clearSticker(){
    selectedSticker = '';
    stickerPreview.hidden = true;
    stickerPreviewImg.removeAttribute('src');
  }
  clearStickerBtn?.addEventListener('click', clearSticker);

  function buildStickers(){
    if(!stickersGrid) return;
    stickersGrid.innerHTML = '';
    const count = 20;
    for(let i=1;i<=count;i++){
      const n = String(i).padStart(2,'0');
      const src = OFFLINE ? `static/stickers/sticker_${n}.gif` : `/static/stickers/sticker_${n}.gif`;
      const btn = document.createElement('button');
      btn.type='button';
      btn.className='sticker-btn';
      btn.innerHTML = `<img src="${src}" alt="sticker ${n}">`;
      btn.addEventListener('click', ()=>{
        setSticker(src);
        closeStickersModal();
        burstFx(90);
      });
      stickersGrid.appendChild(btn);
    }
  }

  function renderWish(w){
    const wrap = document.createElement('div');
    wrap.className = 'wish';
    const stickerSrc = w.sticker || '';
    const left = document.createElement('div');
    left.className = 'wish-left';
    if(stickerSrc){
      const img = document.createElement('img');
      img.src = stickerSrc;
      img.alt = 'sticker';
      left.appendChild(img);
    } else {
      left.innerHTML = `<div style="width:52px;height:52px;border-radius:16px;border:1px solid rgba(31,31,32,0.12);background:rgba(255,255,255,0.65);display:flex;align-items:center;justify-content:center;">💐</div>`;
    }

    const main = document.createElement('div');
    main.className = 'wish-main';
    const name = w.name || 'Гость';
    main.innerHTML = `
      <div class="wish-name">${escapeHtml(name)}</div>
      <div class="wish-msg">${escapeHtml(w.message || '')}</div>
    `;
    if(w.photo_url){
      const ph = document.createElement('div');
      ph.className = 'wish-photo';
      ph.innerHTML = `<img src="${w.photo_url}" alt="photo">`;
      main.appendChild(ph);
    }
    wrap.appendChild(left);
    wrap.appendChild(main);
    return wrap;
  }

  function escapeHtml(s){
    return (s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  }

  function refreshWishes(){
    if(!wishesList) return;
    wishesList.innerHTML = '';
    (state.wishes||[]).forEach(w=>{
      wishesList.appendChild(renderWish(w));
    });
  }

  async function sendWish(){
    const name = (wishName.value || '').trim();
    const message = (wishMessage.value || '').trim();
    if(!message){
      burstFx(20);
      return;
    }

    if(OFFLINE){
      const data = offlineLoad(token);
      data.wishes = data.wishes || [];
      const photoFile = wishPhoto?.files?.[0];
      let photo_url = '';
      if(photoFile){
        photo_url = await fileToDataUrl(photoFile);
      }
      data.wishes.unshift({
        token, name, message,
        sticker: selectedSticker,
        photo_url
      });
      offlineSave(token, data);
      state.wishes = data.wishes;
      refreshWishes();
      wishMessage.value='';
      if(wishPhoto) wishPhoto.value='';
      clearSticker();
      burstFx(180);
      return;
    }

    try{
      const fd = new FormData();
      fd.append('token', token);
      fd.append('name', name);
      fd.append('message', message);
      if(selectedSticker) fd.append('sticker', selectedSticker);
      const photoFile = wishPhoto?.files?.[0];
      if(photoFile) fd.append('photo', photoFile);
      const r = await fetch('/api/wish', {method:'POST', body: fd});
      const j = await r.json();
      if(!j.ok){ burstFx(40); return; }
      // refresh list
      await loadWishesOnline();
      wishMessage.value='';
      if(wishPhoto) wishPhoto.value='';
      clearSticker();
      burstFx(220);
    }catch(e){
      burstFx(30);
    }
  }

  sendWishBtn?.addEventListener('click', sendWish);

  function fileToDataUrl(file){
    return new Promise((resolve)=>{
      const fr = new FileReader();
      fr.onload = ()=> resolve(fr.result);
      fr.readAsDataURL(file);
    });
  }

  async function uploadEventPhoto(){
    const f = eventPhoto?.files?.[0];
    if(!f) return;
    if(OFFLINE){
      const data = offlineLoad(token);
      data.photos = data.photos || [];
      const url = await fileToDataUrl(f);
      data.photos.unshift({filename:'local', url});
      offlineSave(token, data);
      state.photos = data.photos;
      renderPhotos();
      burstFx(140);
      return;
    }
    try{
      const fd = new FormData();
      fd.append('token', token);
      fd.append('photo', f);
      const r = await fetch('/api/photo', {method:'POST', body: fd});
      if(r.status === 403){
        burstFx(20);
        return;
      }
      const j = await r.json();
      if(!j.ok) return;
      await loadPhotosOnline();
      if(eventPhoto) eventPhoto.value='';
      burstFx(160);
    }catch(e){}
  }
  uploadPhotoBtn?.addEventListener('click', uploadEventPhoto);

  function renderPhotos(){
    if(!photoGrid) return;
    photoGrid.innerHTML='';
    (state.photos||[]).forEach(p=>{
      const div = document.createElement('div');
      div.className='photo';
      const src = p.url || p.photo_url || '';
      div.innerHTML = `<img src="${src}" alt="photo"/>`;
      photoGrid.appendChild(div);
    });
  }

  async function loadWishesOnline(){
    const r = await fetch('/api/wishes');
    const j = await r.json();
    if(!j.ok) return;
    state.wishes = (j.wishes||[]).map(w=>{
      const out = {...w};
      // normalize server fields
      if(out.photo_filename){
        out.photo_url = `/uploads/wishes/${out.photo_filename}`;
      }
      return out;
    });
    refreshWishes();
  }

  async function loadPhotosOnline(){
    const r = await fetch('/api/photos');
    const j = await r.json();
    if(!j.ok) return;
    state.event_started = !!j.event_started;
    state.photos = (j.photos||[]).map(p=>({url:`/uploads/photos/${p.filename}`}));
    setPhotosOpen(state.event_started);
    renderPhotos();
  }

  function setPhotosOpen(open){
    if(photosLocked) photosLocked.hidden = !!open;
    if(photosOpen) photosOpen.hidden = !open;
  }

  async function bootstrapOnline(){
    const r = await fetch(`/api/bootstrap?t=${encodeURIComponent(token)}`);
    const j = await r.json();
    state.site = j.site;
    state.guest = j.guest;
    state.rsvp = j.rsvp;
    state.wishes = (j.wishes||[]).map(w=>{
      const out = {...w};
      if(out.photo_filename){
        out.photo_url = `/uploads/wishes/${out.photo_filename}`;
      }
      // For sticker - keep as stored (may be absolute /static...)
      return out;
    });
    state.photos = (j.photos||[]).map(p=>({url:`/uploads/photos/${p.filename}`}));
    state.map = j.map;
    state.event_started = !!j.event_started;

    setGreeting(state.guest);
    setTg(state.site.telegram_url);
    buildSwatches(state.site.palette);
    buildTimeline(state.site.schedule);
    startCountdown(state.site.event_date_iso);

    // Map default
    if(mapFrame) mapFrame.src = state.map.src;
    if(openMapsBtn) openMapsBtn.href = state.map.link;
    if(mapLabel) mapLabel.textContent = 'Точки торжества';

    // rsvp
    setRsvpEnabled(!!state.guest);
    bindRsvp(state.rsvp);

    // wishes/photos
    if(wishName) wishName.value = state.guest?.display_name || '';
    refreshWishes();
    setPhotosOpen(state.event_started);
    renderPhotos();

    // select first schedule item
    selectSchedule(0);
  }

  function bootstrapOffline(){
    // Use embedded config when offline file defines __OFFLINE_BOOTSTRAP__
    const boot = window.__OFFLINE_BOOTSTRAP__ || null;
    const data = offlineLoad(token);
    state.site = boot?.site || boot?.SITE || null;
    state.guest = null;
    if(token && boot?.guests){
      state.guest = boot.guests[token] || null;
    }
    state.rsvp = data.rsvp || null;
    state.wishes = (data.wishes || []).slice();
    state.photos = (data.photos || []).map(p=>({url: p.url}));

    const started = boot?.event_started ?? false;
    state.event_started = started;

    setGreeting(state.guest);
    setTg(state.site?.telegram_url);
    buildSwatches(state.site?.palette);
    buildTimeline(state.site?.schedule);
    startCountdown(state.site?.event_date_iso);

    if(mapFrame){
      const schedule = state.site?.schedule || [];
      const markers = schedule.map(s=>({lat:s.lat, lon:s.lon, marker:s.marker}));
      const center = schedule[0] || {lon:37.618423, lat:55.751244};
      mapFrame.src = makeYandexSrc({lon:center.lon, lat:center.lat}, 15, markers);
    }
    if(openMapsBtn){
      const s0 = state.site?.schedule?.[0];
      if(s0) openMapsBtn.href = makeYandexLink({lon:s0.lon, lat:s0.lat}, 15, {lon:s0.lon, lat:s0.lat, marker:s0.marker});
    }
    if(mapLabel) mapLabel.textContent = 'Точки торжества';

    setRsvpEnabled(!!state.guest);
    bindRsvp(state.rsvp);

    if(wishName) wishName.value = state.guest?.display_name || '';
    refreshWishes();
    // Offline: allow photo upload only after event in offline boot
    setPhotosOpen(state.event_started);
    renderPhotos();

    selectSchedule(0);
  }

  buildEmojiBar();
  buildStickers();

  // Kickoff
  if(OFFLINE){
    bootstrapOffline();
  }else{
    bootstrapOnline().catch(()=>{ /* ignore */ });
  }
})();
