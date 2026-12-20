/* Shared private game records. Only authenticated allowlisted players can use the RPCs. */
(() => {
  'use strict';
  const games = {
    memory: { collection: 'moon-treasures', title: ['Memory Laboratory', 'مختبر الذاكرة'], difficulties: [['easy','Easy','سهل'],['intermediate','Intermediate','متوسط'],['hard','Hard','صعب'],['nightmare','Nightmare','الكابوس']] },
    pipe: { collection: 'standard', title: ['Moonstream','تيار القمر'], difficulties: [['easy','Easy','سهل'],['intermediate','Intermediate','متوسط'],['hard','Hard','صعب'],['expert','Expert','خبير'],['legendary','Legendary','أسطوري']] }
  };
  let db, uid, bindPromise, local = {}, profile = '', boards = {}, queues = {};
  const valid = n => Number.isInteger(n) && n > 0 && n <= 86400000;
  const key = (game, difficulty) => game + ':' + games[game].collection + ':' + difficulty;
  const format = n => valid(n) ? (n / 1000).toFixed(1) + 's' : '—';
  const storageKey = () => 'moon-competitive-v2-' + uid;
  function persist() { if (uid) try { localStorage.setItem(storageKey(), JSON.stringify(local)); } catch {} }
  function bind(client, userId) {
    if (uid === userId && db) return;
    db = client; uid = userId; profile = ''; boards = {}; queues = {}; local = {};
    try { const data = JSON.parse(localStorage.getItem(storageKey()) || '{}'); if (data && typeof data === 'object') {local = data;if(['Firemoon','M11'].includes(data._profile))profile=data._profile;} } catch {}
  }
  async function connect() {
    if (db && uid) return;
    if (!bindPromise) bindPromise = (async () => {
      const client = window.supabase.createClient(window.MOON_CONFIG.url, window.MOON_CONFIG.key, {auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true}});
      const {data,error} = await client.auth.getUser();
      if (error || !data?.user) throw Error('Authentication required');
      bind(client,data.user.id);
    })().finally(() => {bindPromise = null});
    return bindPromise;
  }
  function best(game, difficulty) {
    const row = boards[game]?.records?.find(r => r.player === profile && r.difficulty === difficulty);
    const stored = local[key(game,difficulty)]?.ms;
    return Math.min(valid(stored) ? stored : Infinity, valid(row?.best_ms) ? row.best_ms : Infinity);
  }
  async function sync(game) {
    if (!games[game]) throw Error('Unknown game');
    await connect();
    const currentUid = uid;
    const operation = (queues[game] || Promise.resolve()).catch(()=>{}).then(async () => {
      const conf = games[game];
      for (const [difficulty] of conf.difficulties) {
        const k = key(game,difficulty), entry = local[k];
        if (!entry?.pending || !valid(entry.ms)) continue;
        const sent = entry.ms;
        const {error} = await db.rpc('moon_game_submit', {p_game:game,p_collection:conf.collection,p_difficulty:difficulty,p_ms:sent});
        if (error) throw error;
        if (uid !== currentUid) throw Error('Account changed');
        if (local[k]?.ms === sent) local[k].pending = false;
        persist();
      }
      const {data,error} = await db.rpc('moon_game_board',{p_game:game,p_collection:conf.collection});
      if (error || !data?.player || !Array.isArray(data.players) || !Array.isArray(data.records)) throw error || Error('Leaderboard unavailable');
      if (uid !== currentUid) throw Error('Account changed');
      profile = data.player;local._profile=profile;
      boards[game] = data;
      for (const r of data.records) {
        if (r.player !== profile || !valid(r.best_ms) || !conf.difficulties.some(d=>d[0]===r.difficulty)) continue;
        const k = key(game,r.difficulty), old = local[k];
        if (!valid(old?.ms) || r.best_ms <= old.ms) local[k] = {ms:r.best_ms,pending:false};
      }
      persist();
      return data;
    });
    queues[game] = operation;
    return operation;
  }
  function record(game,difficulty,ms) {
    if (!uid || !games[game]?.difficulties.some(d=>d[0]===difficulty) || !valid(ms)) return false;
    const previous = best(game,difficulty), isBest = ms < previous;
    if (isBest) {local[key(game,difficulty)]={ms,pending:true};persist()}
    sync(game).catch(()=>{});
    return isBest && !!boards[game];
  }
  const node=(tag,cls,parent)=>{const n=document.createElement(tag);if(cls)n.className=cls;parent?.append(n);return n};
  function bilingual(el,en,ar){el.replaceChildren(document.createTextNode(en));const s=node('small','',el);s.lang='ar';s.dir='rtl';s.textContent=ar;return el}
  function playerLabel(el){const apply=()=>{if(!el.isConnected)return; const p=profile; bilingual(el,p||'Player',p==='Firemoon'?'فاير مون':p==='M11'?'إم ١١':'اللاعب')};apply();return apply}
  function showBoard(container,game,onBack) {
    const conf=games[game];
    container.replaceChildren();
    const wrap=node('section','shared-board',container);
    const head=node('h3','',wrap);bilingual(head,'Leaderboard','لوحة المتصدرين');
    const status=node('p','shared-board-status',wrap);status.setAttribute('role','status');
    const table=node('table','shared-board-table',wrap);
    const actions=node('div','shared-board-actions',wrap);
    const back=node('button','',actions);bilingual(back,'Back','رجوع');back.onclick=onBack;
    const refresh=node('button','',actions);bilingual(refresh,'Refresh','تحديث');refresh.onclick=()=>load();
    let loading=false, timer;
    function draw(data){
      table.replaceChildren();
      const players=data?.players?.length ? data.players : ['Firemoon','M11'];
      const header=node('tr','',node('thead','',table));
      const th=node('th','',header);th.scope='col';bilingual(th,'Difficulty','الصعوبة');
      for(const p of players){const cell=node('th','',header);cell.scope='col';bilingual(cell,p,p==='Firemoon'?'فاير مون':'إم ١١')}
      const body=node('tbody','',table);
      for (const [diff,en,ar] of conf.difficulties) {
        const tr=node('tr','',body);const label=node('th','',tr);label.scope='row';bilingual(label,en,ar);
        const scores=players.map(p=>data?.records?.find(r=>r.player===p&&r.difficulty===diff)?.best_ms);
        const fastest=Math.min(...scores.map(s=>valid(s)?s:Infinity));
        scores.forEach(s=>{const c=node('td','',tr);const winner=valid(s)&&s===fastest;
          c.textContent=format(s)+(winner?' ♛':'');if(winner)c.classList.add('record-holder')});
      }
    }
    async function load(){
      if(!wrap.isConnected||loading)return;
      clearTimeout(timer);loading=true;refresh.disabled=true;
      bilingual(status,'Updating records…','جارٍ تحديث الأرقام…');
      try{const data=await sync(game);if(!wrap.isConnected)return;draw(data);bilingual(status,'Fastest time wins','أسرع وقت يفوز')}
      catch{if(!wrap.isConnected)return;draw(boards[game]);bilingual(status,'Shared records unavailable. Try again.','النتائج المشتركة غير متاحة. حاول مجدداً.')}
      finally{loading=false;refresh.disabled=false;if(wrap.isConnected)timer=setTimeout(load,12000)}
    }
    draw(boards[game]);load();
  }
  window.MoonGameRecords={games,bind,connect,sync,record,best,format,bilingual,playerLabel,showBoard};
})();
