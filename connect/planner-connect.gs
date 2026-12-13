/**
 * Activity Planner — Apps Script backend (v1.0, 2026-12-12)
 * For https://cap136.github.io/ActivityPlanner/
 * Does two things:
 *  1. Sends the site the planner's library, read live from the Craft & Activity Planner sheet (PLANNER_ID):
 *     Activities, Supplies Key, Lessons & Resources, SEL & EF Skills, Safety Lookup and Participation by Item.
 *     It never sends Survey Responses, Participation Summary or the "Kids to check" column, so no child or
 *     family information leaves the sheet.
 *  2. Saves each person's plans and templates, and runs Shared rooms (same as Timeline Builder).
 *
 * SETUP (about 5 minutes, once)
 * 1. Make a Google Sheet named "Activity Planner - Plans" (plans are saved here, not in the planner sheet).
 *    Go to script.new, paste this whole file as Code.gs, and put that sheet's ID in SHEET_ID below.
 * 2. Run setup() once and allow it. It makes the tabs.
 * 3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Copy the Web app URL.
 * 4. Put the URL in config.js on GitHub (api: '...'), or paste it in Settings on the site.
 *
 * UPDATING: paste the whole file over Code.gs, then Deploy → Manage deployments → edit (pencil) → Version: New version → Deploy.
 */
const SHEET_ID = '';
const PLANNER_ID = '1SyN41LphifbpE2-Qhae98UjGw03HaOubdRO3QuTzO1I';

function book_() { return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActive(); }

const TABS = {
  Timelines: ['Id', 'Owner', 'Room', 'Name', 'Updated', 'Data', 'Data2', 'Data3', 'Data4'],
  Users: ['Code', 'Name', 'Prefs', 'Prefs2', 'Updated'],
  Rooms: ['Join', 'Name', 'Owner', 'Created'],
  RoomMembers: ['Join', 'Code', 'Name', 'Joined']
};
const CHUNK = 45000;

function setup() {
  const ss = book_();
  Object.keys(TABS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const head = TABS[name];
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  const s1 = ss.getSheetByName('Sheet1');
  if (s1 && ss.getSheets().length > 1 && s1.getLastRow() === 0) ss.deleteSheet(s1);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.fn === 'data') {
    try { return out_({ ok: true, result: plannerData_(p.fresh === '1') }); }
    catch (err) { return out_({ ok: false, error: String(err && err.message || err) }); }
  }
  return out_({ ok: true, result: 'Activity Planner is running.' });
}

/* ---------- planner library (read only, no family or child information) ---------- */
const PLANNER_TABS = {
  activities: 'Activities',
  supplies: 'Supplies Key',
  lessons: 'Lessons & Resources',
  skills: 'SEL & EF Skills',
  safety: 'Safety Lookup',
  byItem: 'Participation by Item'
};
const PRIVATE_HEADS = ['Kids to check (parent survey)'];
function plannerData_(fresh) {
  const cache = CacheService.getScriptCache();
  if (!fresh) {
    const n = cache.get('pd:n');
    if (n) {
      const keys = []; for (let i = 0; i < +n; i++) keys.push('pd:' + i);
      const got = cache.getAll(keys);
      if (keys.every(k => got[k] != null)) { try { return JSON.parse(keys.map(k => got[k]).join('')); } catch (x) {} }
    }
  }
  const ss = SpreadsheetApp.openById(PLANNER_ID), outp = { updated: new Date().toISOString() };
  Object.keys(PLANNER_TABS).forEach(k => {
    const sh = ss.getSheetByName(PLANNER_TABS[k]);
    if (!sh || sh.getLastRow() < 1) { outp[k] = []; return; }
    let v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
    const head = v[0].map(h => String(h).trim());
    let keep = head.map((h, i) => i).filter(i => PRIVATE_HEADS.indexOf(head[i]) < 0 && !(k !== 'byItem' && /kids to check|child|guardian|email|phone/i.test(head[i])));
    if (k === 'skills') keep = keep.filter(i => head[i] !== '' && i < 6);
    v = v.filter((r, i) => i === 0 || r.some(c => c !== ''));
    outp[k] = v.map(r => keep.map(i => r[i]));
  });
  const s = JSON.stringify(outp), parts = {};
  for (let i = 0; i * 90000 < s.length; i++) parts['pd:' + i] = s.slice(i * 90000, (i + 1) * 90000);
  try { parts['pd:n'] = String(Object.keys(parts).length); cache.putAll(parts, 600); } catch (x) {}
  return outp;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const req = JSON.parse(e.postData.contents);
    const fns = { pull, saveTimeline, deleteTimeline, savePrefs, createRoom, joinRoom, roomGet, roomSave, roomDelete };
    if (!fns[req.fn]) throw new Error('Unknown request');
    return out_({ ok: true, result: fns[req.fn].apply(null, req.args || []) });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- sheet helpers ---------- */
function sh_(name) {
  const ss = book_();
  let sh = ss.getSheetByName(name);
  if (!sh) { setup(); sh = ss.getSheetByName(name); }
  return sh;
}
function rows_(name) {
  const sh = sh_(name), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, TABS[name].length).getValues().map((r, i) => ({ row: i + 2, v: r }));
}
function code_(c) {
  c = String(c || '').trim();
  if (!/^[\w-]{6,40}$/.test(c)) throw new Error('That sync code does not look right.');
  return c;
}
function split_(s) { const a = []; for (let i = 0; i < 4; i++) a.push(s.slice(i * CHUNK, (i + 1) * CHUNK)); if (s.length > CHUNK * 4) throw new Error('That plan is too big to save. Try parking or deleting some activities.'); return a; }
function join_(v, from) { return [v[from], v[from + 1], v[from + 2], v[from + 3]].join(''); }
function clean_(tl) {
  if (!tl || typeof tl !== 'object' || !tl.id) throw new Error('No plan sent.');
  return tl;
}

/* ---------- my timelines ---------- */
function pull(code) {
  code = code_(code);
  const tls = rows_('Timelines').filter(r => r.v[1] === code && !r.v[2]).map(r => { try { return JSON.parse(join_(r.v, 5)); } catch (x) { return null; } }).filter(Boolean);
  const u = rows_('Users').filter(r => r.v[0] === code)[0];
  let prefs = null;
  if (u) { try { prefs = JSON.parse(u.v[2] + u.v[3]); } catch (x) {} }
  return { timelines: tls, prefs: prefs, name: u ? u.v[1] : '' };
}
function putTimeline_(tl, owner, room) {
  const sh = sh_('Timelines'), data = JSON.stringify(tl), parts = split_(data);
  const row = [tl.id, owner, room || '', String(tl.name || '').slice(0, 200), tl.updated || new Date().toISOString()].concat(parts);
  const hit = rows_('Timelines').filter(r => r.v[0] === tl.id)[0];
  if (hit) sh.getRange(hit.row, 1, 1, row.length).setValues([row]);
  else sh.appendRow(row);
  return true;
}
function saveTimeline(code, tl) {
  code = code_(code); clean_(tl);
  const hit = rows_('Timelines').filter(r => r.v[0] === tl.id)[0];
  if (hit && (hit.v[1] !== code || hit.v[2])) throw new Error('That plan belongs to someone else.');
  tl.shared = '';
  return putTimeline_(tl, code, '');
}
function deleteTimeline(code, id) {
  code = code_(code);
  const hit = rows_('Timelines').filter(r => r.v[0] === id && r.v[1] === code && !r.v[2])[0];
  if (hit) sh_('Timelines').deleteRow(hit.row);
  return true;
}
function savePrefs(code, name, prefs) {
  code = code_(code);
  const s = JSON.stringify(prefs || {});
  if (s.length > CHUNK * 2) throw new Error('Too many templates to save.');
  const row = [code, String(name || '').slice(0, 80), s.slice(0, CHUNK), s.slice(CHUNK), new Date().toISOString()];
  const sh = sh_('Users'), hit = rows_('Users').filter(r => r.v[0] === code)[0];
  if (hit) sh.getRange(hit.row, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
  rows_('RoomMembers').filter(r => r.v[1] === code && name && r.v[2] !== name).forEach(r => sh_('RoomMembers').getRange(r.row, 3).setValue(name));
  return true;
}

/* ---------- shared rooms ---------- */
function room_(join) {
  join = String(join || '').trim().toUpperCase();
  const r = rows_('Rooms').filter(x => x.v[0] === join)[0];
  if (!r) throw new Error('No room has that code.');
  return { join: join, name: r.v[1] };
}
function member_(join, code, name) {
  const hit = rows_('RoomMembers').filter(r => r.v[0] === join && r.v[1] === code)[0];
  if (!hit) sh_('RoomMembers').appendRow([join, code, String(name || '').slice(0, 80), new Date()]);
}
function isMember_(join, code) { return rows_('RoomMembers').some(r => r.v[0] === join && r.v[1] === code); }
function createRoom(name, code, myName) {
  code = code_(code);
  name = String(name || '').trim().slice(0, 80);
  if (!name) throw new Error('Give the room a name.');
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', used = rows_('Rooms').map(r => r.v[0]);
  let join;
  do { join = ''; for (let i = 0; i < 6; i++) join += abc[Math.floor(Math.random() * abc.length)]; } while (used.indexOf(join) >= 0);
  sh_('Rooms').appendRow([join, name, code, new Date()]);
  member_(join, code, myName);
  return { join: join, name: name };
}
function joinRoom(join, code, myName) {
  code = code_(code);
  const r = room_(join);
  member_(r.join, code, myName);
  return r;
}
function roomGet(join, code) {
  code = code_(code);
  const r = room_(join);
  if (!isMember_(r.join, code)) throw new Error('Join this room with its code first.');
  const members = rows_('RoomMembers').filter(x => x.v[0] === r.join).map(x => x.v[2] || 'A teacher');
  const tls = rows_('Timelines').filter(x => x.v[2] === r.join).map(x => { try { return JSON.parse(join_(x.v, 5)); } catch (e) { return null; } }).filter(Boolean);
  return { room: r, members: members, timelines: tls };
}
function roomSave(join, code, name, tl) {
  code = code_(code); clean_(tl);
  const r = room_(join);
  if (!isMember_(r.join, code)) throw new Error('Join this room with its code first.');
  const hit = rows_('Timelines').filter(x => x.v[0] === tl.id)[0];
  if (hit && hit.v[2] !== r.join) throw new Error('That plan is not in this room.');
  tl.shared = r.join;
  tl.lastEditedBy = String(name || '').slice(0, 80);
  return putTimeline_(tl, hit ? hit.v[1] : code, r.join);
}
function roomDelete(join, code, id) {
  code = code_(code);
  const r = room_(join);
  if (!isMember_(r.join, code)) throw new Error('Join this room with its code first.');
  const hit = rows_('Timelines').filter(x => x.v[0] === id && x.v[2] === r.join)[0];
  if (hit) sh_('Timelines').deleteRow(hit.row);
  return true;
}
