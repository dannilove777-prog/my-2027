'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const MON = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const MONG = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const WD = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
const WS = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const SPH = [['Здоровье','#98384a'],['Деньги','#a98548'],['Карьера','#4b616e'],['Отношения','#bb8282'],['Семья','#6d4854'],['Саморазвитие','#6b7758'],['Отдых','#86a096'],['Окружение','#85745d']];
const QS = ['Чем я горжусь в 2026 году?','Что получилось лучше, чем я ожидала?','Чему меня научил этот год?','Что я отпускаю и не беру в 2027?','Кому и за что хочется сказать спасибо?','Каким будет 2027, если всё сложится?'];
const MIN = '2026-12-28', MAX = '2028-01-02', OPEN = '2027-12-31';

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const add = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const wd = s => (dt(s).getDay() + 6) % 7;
const monday = s => add(s, -wd(s));
const clamp = s => s < MIN ? MIN : s > MAX ? MAX : s;
const today = () => iso(new Date());
const human = s => `${dt(s).getDate()} ${MONG[dt(s).getMonth()]}`;

const blank = () => ({ v: 1, name: '', word: '', review: {}, feed: {}, wins: {}, wheel: { now: {}, want: {} }, goals: {}, wishes: [], months: {}, weeks: {}, days: {}, habits: [], letter: { text: '', date: '', sealed: false } });
let S = blank();
let R = { tab: 'day', page: '', date: clamp(today()), cal: 'year', month: Math.min(11, Math.max(0, today().startsWith('2027') ? new Date().getMonth() : 0)), wheel: 'now' };
let photoAt = null, loaded = false;

/* --- данные --- */
const get = p => p.split('.').reduce((o, k) => o?.[k], S);
const put = (p, v) => {
  const ks = p.split('.'), last = ks.pop(); let o = S;
  ks.forEach((k, i) => o = o[k] ??= /^(todos|tasks|steps)$/.test(k) ? [] : {});
  o[last] = v; save();
};
let timer, chain = Promise.resolve();
const flush = () => {
  clearTimeout(timer); timer = null;
  if (!loaded) return;
  chain = chain.then(() => Store.save(S)).catch(() => toast('Не удалось сохранить. Сделайте резервную копию в разделе «Год».'));
  return chain;
};
const save = () => { clearTimeout(timer); timer = setTimeout(flush, 250); };
addEventListener('pagehide', () => timer && flush());
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (timer) flush(); } else dayRoll(); });
let seen = today();
const dayRoll = () => { const t = today(); if (t !== seen) { if (R.date === clamp(seen)) R.date = clamp(t); seen = t; draw(); } };

const stepsOn = d => {
  const r = [];
  for (const g in S.goals) (S.goals[g].tasks || []).forEach((t, i) => (t.steps || []).forEach((s, j) => { if (s.d === d && s.t) r.push({ s, g, p: `goals.${g}.tasks.${i}.steps.${j}` }); }));
  return r;
};
const prog = g => {
  let n = 0, k = 0;
  (g?.tasks || []).forEach(t => { const st = (t.steps || []).filter(s => s.t); if (st.length) { n += st.length; k += st.filter(s => s.done).length; } else if (t.t) { n++; if (t.done) k++; } });
  return [k, n];
};
const filled = o => Object.values(o || {}).filter(x => String(x).trim()).length;

/* --- кирпичики --- */
const head = (a, b, back) => `<div class="top">${back ? `<button class="link" data-a="back">‹ ${back}</button>` : '<span class="cap">Мой 2027</span>'}</div><h1>${a} <i>${b}</i></h1>`;
const ta = (p, ph = '', cls = '', label = '') => `<textarea rows="1" class="${cls}" data-b="${p}" placeholder="${esc(ph)}" aria-label="${esc(label || ph || 'Запись')}">${esc(get(p))}</textarea>`;
const chk = (p, on, c) => `<button class="chk" role="checkbox" aria-checked="${!!on}" aria-label="Выполнено" data-a="tog" data-p="${p}" ${c ? `style="--c:${c}"` : ''}></button>`;
const list = (p, ph) => (get(p) || []).map((t, i) => `<div class="row ${t.done ? 'done' : ''}">${chk(`${p}.${i}.done`, t.done)}${ta(`${p}.${i}.t`, ph, 'li')}<button class="x" aria-label="Удалить" data-a="del" data-p="${p}" data-i="${i}">×</button></div>`).join('') + `<button class="link" data-a="add" data-p="${p}">+ Добавить</button>`;
const stepRow = ({ s, g, p }) => `<div class="row ${s.done ? 'done' : ''}">${chk(p + '.done', s.done, SPH[g][1])}<button class="txt" style="text-align:left" data-a="goal" data-i="${g}">${esc(s.t)}<span class="sub">${SPH[g][0]}</span></button></div>`;
const scale = (p, n) => `<div class="scale"><span class="cap">${n}</span><div>${[1, 2, 3, 4, 5].map(i => `<button data-a="set" data-p="${p}" data-v="${i}" aria-label="${n}: ${i}" aria-pressed="${get(p) === i}"><span>${i}</span></button>`).join('')}</div></div>`;

/* --- экраны --- */
const V = {
  day() {
    const d = R.date, p = `days.${d}`, st = stepsOn(d), hb = S.habits.map((h, i) => [h, i]).filter(([h]) => h.name && h.start <= d && (h.marks.length < 21 || h.marks.includes(d)));
    return (Store.preview ? '<div class="note">Это предпросмотр: записи исчезнут после закрытия страницы.</div>' : '') +
      head('День', human(d)) +
      `<div class="nav"><button data-a="shift" data-v="-1" aria-label="Предыдущий день" ${d <= MIN ? 'disabled' : ''}>‹</button><span class="mid">${WD[wd(d)]}${d === today() ? ', сегодня' : ''}</span><button data-a="shift" data-v="1" aria-label="Следующий день" ${d >= MAX ? 'disabled' : ''}>›</button></div>` +
      (d !== clamp(today()) ? '<button class="link" data-a="today">Вернуться к сегодня</button>' : '') +
      `<h3>Топ-3 на ${d === today() ? 'сегодня' : 'день'}</h3>` +
      [0, 1, 2].map(i => `<div class="row ${get(`${p}.top.${i}.done`) ? 'done' : ''}"><span class="n">${i + 1}.</span>${ta(`${p}.top.${i}.t`, '', '', 'Главное дело ' + (i + 1))}${chk(`${p}.top.${i}.done`, get(`${p}.top.${i}.done`))}</div>`).join('') +
      (st.length ? '<h3>Шаги к целям</h3>' + st.map(stepRow).join('') : '') +
      '<h3>Дела</h3>' + list(p + '.todos', 'Дело') +
      (hb.length ? '<h3>Привычки</h3>' + hb.map(([h, i]) => `<div class="row"><button class="chk" role="checkbox" aria-checked="${h.marks.includes(d)}" aria-label="${esc(h.name)}" data-a="mark" data-i="${i}" data-d="${d}" ${d > today() ? 'disabled' : ''}></button><span class="txt">${esc(h.name)}<span class="sub">${h.marks.length} из 21</span></span></div>`).join('') : '') +
      '<h3>Расписание</h3>' + Array.from({ length: 16 }, (_, i) => i + 7).map(h => `<div class="row"><span class="hr">${String(h).padStart(2, '0')}:00</span>${ta(`${p}.hours.${h}`, '', '', h + ':00')}</div>`).join('') +
      '<h3>Как я сегодня</h3>' + scale(p + '.energy', 'Энергия') + scale(p + '.mood', 'Настроение') +
      '<h3>Благодарность</h3>' + ta(p + '.thanks', '', 'area', 'Благодарность') +
      '<h3>Заметки</h3>' + ta(p + '.notes', '', 'area', 'Заметки');
  },
  cal() {
    const seg = `<div class="seg">${[['year', 'Год'], ['month', 'Месяц'], ['week', 'Неделя']].map(([k, n]) => `<button data-a="cal" data-v="${k}" aria-pressed="${R.cal === k}">${n}</button>`).join('')}</div>`;
    return V['c_' + R.cal](seg);
  },
  c_year(seg) {
    const t = today();
    return head('Календарь', '2027') + seg + '<div class="year">' + MON.map((m, i) => {
      const f = `2027-${String(i + 1).padStart(2, '0')}-01`, n = new Date(2027, i + 1, 0).getDate();
      return `<button class="mm" data-a="month" data-v="${i}" aria-label="${m}"><b>${m}</b><span class="mg">${'<span></span>'.repeat(wd(f))}${Array.from({ length: n }, (_, k) => { const d = add(f, k); return `<span class="${d === t ? 'td' : wd(d) > 4 ? 'we' : ''}">${k + 1}</span>`; }).join('')}</span></button>`;
    }).join('') + '</div>';
  },
  c_month(seg) {
    const key = `2027-${String(R.month + 1).padStart(2, '0')}`, p = `months.${key}`, f = monday(key + '-01'), last = iso(new Date(2027, R.month + 1, 0)), t = today();
    let cells = '';
    for (let d = f; d <= last || wd(d); d = add(d, 1)) {
      const o = S.days[d] || {}, has = (o.todos || []).some(x => x.t) || Object.values(o.top || {}).some(x => x.t) || filled(o.hours) || o.notes, g = stepsOn(d).length;
      cells += `<button class="${d.startsWith(key) ? '' : 'out'} ${d === t ? 'td' : ''} ${wd(d) > 4 && d.startsWith(key) ? 'we' : ''}" data-a="open" data-d="${d}" aria-label="${human(d)}"><em>${dt(d).getDate()}</em><span class="dots">${has ? '<s></s>' : ''}${g ? '<s class="g"></s>' : ''}</span></button>`;
    }
    return head('Месяц', MON[R.month].toLowerCase()) + seg +
      `<div class="nav"><button data-a="mshift" data-v="-1" aria-label="Предыдущий месяц" ${R.month ? '' : 'disabled'}>‹</button><span class="mid">${MON[R.month]} 2027</span><button data-a="mshift" data-v="1" aria-label="Следующий месяц" ${R.month < 11 ? '' : 'disabled'}>›</button></div>` +
      `<div class="cal">${WS.map(w => `<span class="h">${w}</span>`).join('')}${cells}</div><p class="sub" style="margin:10px 0 0">Чёрная точка: есть записи. Бордовая: шаг к цели.</p>` +
      '<h3>Фокус месяца</h3>' + ta(p + '.focus', '', 'area', 'Фокус месяца') + '<h3>Задачи месяца</h3>' + list(p + '.tasks', 'Задача');
  },
  c_week(seg) {
    const m = monday(R.date), e = add(m, 6), t = today();
    return head('Неделя', `с ${human(m)} по ${human(e)}`) + seg +
      `<div class="nav"><button data-a="shift" data-v="-7" aria-label="Предыдущая неделя" ${m <= MIN ? 'disabled' : ''}>‹</button><span class="mid">${t >= m && t <= e ? 'Текущая неделя' : ''}</span><button data-a="shift" data-v="7" aria-label="Следующая неделя" ${e >= MAX ? 'disabled' : ''}>›</button></div>` +
      WD.map((w, i) => { const d = add(m, i); return `<section class="day ${d === t ? 'td' : ''}"><button data-a="open" data-d="${d}"><span class="cap" style="color:inherit">${w}</span><span>${human(d)} ›</span></button>${stepsOn(d).map(stepRow).join('')}${list(`days.${d}.todos`, 'Дело')}</section>`; }).join('') +
      '<h3>Заметки</h3>' + ta(`weeks.${m}`, '', 'area', 'Заметки недели');
  },
  goals() {
    return head('Цели', 'по сферам') + '<p class="lead">Выбери сферу, запиши цель и раздели её на задачи и шаги. Шаг с датой сам появится в этом дне.</p>' +
      SPH.map(([n, c], i) => { const g = S.goals[i], [k, a] = prog(g); return `<button class="card" style="--c:${c}" data-a="goal" data-i="${i}"><h2>${n}</h2><p>${g?.goal ? esc(g.goal) : 'Записать цель'}</p>${a ? `<div class="bar"><div style="width:${k / a * 100}%"></div></div><span class="sub" style="margin-top:6px">${k} из ${a}</span>` : ''}</button>`; }).join('');
  },
  goal() {
    const i = R.goal, p = `goals.${i}`, ts = get(p + '.tasks') || [];
    return head(SPH[i][0], 'шаг за шагом', 'Цели') +
      `<details class="ex"><summary>Как разбить цель на шаги</summary><p>Начни с конца: что должно быть готово, чтобы цель сбылась? Это задачи, на каждую уходит примерно месяц. Задачу дели на шаги по 15–60 минут. Шаг начинается с глагола, и у него сразу есть свой день.</p><p>Цель: запустить небольшой онлайн-курс к лету. Задача: программа курса, к концу января. Шаги: написать 5 тем для уроков, 12.01; выбрать платформу, 14.01; записать первый урок, 18.01.</p></details>` +
      [['goal', 'Цель'], ['why', 'Зачем мне это'], ['result', 'Результат']].map(([k, n]) => `<label class="lbl"><span class="cap">${n}</span>${ta(`${p}.${k}`, '', '', n)}</label>`).join('') +
      `<label class="lbl"><span class="cap">Срок</span><input type="date" data-b="${p}.due" value="${esc(get(p + '.due'))}" min="2027-01-01"></label>` +
      ts.map((t, j) => { const q = `${p}.tasks.${j}`; return `<section class="task"><div class="row ${t.done ? 'done' : ''}">${chk(q + '.done', t.done, SPH[i][1])}${ta(q + '.t', `Задача ${j + 1}`)}<button class="x" aria-label="Удалить задачу" data-a="del" data-p="${p}.tasks" data-i="${j}">×</button></div>
        <label class="meta">К месяцу <select data-b="${q}.month"><option value="">не выбран</option>${MON.map((m, k) => `<option value="${k}" ${String(t.month) === String(k) ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
        ${(t.steps || []).map((s, k) => `<div class="row step ${s.done ? 'done' : ''}">${chk(`${q}.steps.${k}.done`, s.done, SPH[i][1])}${ta(`${q}.steps.${k}.t`, 'Шаг')}<button class="x" aria-label="Удалить шаг" data-a="del" data-p="${q}.steps" data-i="${k}">×</button><label class="dt">День <input type="date" data-b="${q}.steps.${k}.d" value="${esc(s.d)}" min="${MIN}" max="${MAX}"></label></div>`).join('')}
        <button class="link" data-a="add" data-p="${q}.steps">+ Шаг</button></section>`; }).join('') +
      `<button class="btn" data-a="add" data-p="${p}.tasks">Добавить задачу</button>`;
  },
  habits() {
    const t = today();
    return head('Привычки', 'круг 21 день') + '<p class="lead">Отмечай дни, когда получилось. 21 закрашенный кружок — привычка закреплена. Один пропуск не страшен, главное не пропускать два дня подряд.</p>' +
      S.habits.map((h, i) => {
        const n = h.marks.length, risk = n < 21 && h.start < t && !h.marks.includes(t) && !h.marks.includes(add(t, -1)) && add(t, -1) >= h.start;
        return `<section class="habit"><div class="row">${ta(`habits.${i}.name`, 'Название привычки')}<button class="x" aria-label="Удалить привычку" data-a="del" data-p="habits" data-i="${i}">×</button></div>
        <label class="meta">Старт <input type="date" data-b="habits.${i}.start" data-r="1" value="${esc(h.start)}" min="2026-12-01" max="${MAX}"></label>
        <div class="circ" aria-label="Отмечено ${n} из 21">${Array.from({ length: 21 }, (_, k) => `<span class="${k < n ? 'on' : ''}">${k + 1}</span>`).join('')}</div>
        ${n >= 21 ? '<p class="dear" style="font-size:30px;margin:0 0 10px">Привычка закреплена</p>' : risk ? '<p style="margin:0 0 10px;color:var(--wine)">Вчера был пропуск, сегодня важно отметить.</p>' : ''}
        <div class="last">${[-6, -5, -4, -3, -2, -1, 0].map(k => { const d = add(t, k), on = h.marks.includes(d); return `<button data-a="mark" data-i="${i}" data-d="${d}" aria-pressed="${on}" aria-label="${human(d)}" ${d < h.start || (n >= 21 && !on) ? 'disabled' : ''}>${k ? WS[wd(d)] + ' ' + dt(d).getDate() : 'Сегодня'}</button>`; }).join('')}</div></section>`;
      }).join('') + '<button class="btn" data-a="habit">Добавить привычку</button>';
  },
  year() {
    const it = [['review', 'Итоги 2026', `${filled(S.review)} из 6`], ['feed', 'Лента 2026', `${filled(S.feed)} из 12`], ['wins', 'Победы 2026', `${filled(S.wins)} из 30`], ['wheel', 'Колесо баланса', filled(S.wheel.now) ? `${filled(S.wheel.now)} из 8` : ''], ['wish', 'Карта желаний', S.wishes.length || ''], ['letter', 'Письмо себе', S.letter.sealed ? 'запечатано' : ''], ['copy', 'Резервная копия', '']];
    return `<div class="cover"><div class="my">мой</div><div class="yr">2027</div><div class="sl">год, который я выбираю</div></div>` +
      `<label class="lbl"><span class="cap">Этот планер принадлежит</span>${ta('name', '', '', 'Имя')}</label><label class="lbl"><span class="cap">Слово года</span>${ta('word', '', '', 'Слово года')}</label>` +
      `<div class="menu">${it.map(([k, n, s]) => `<button data-a="page" data-v="${k}"><b>${n}</b><span>${s} ›</span></button>`).join('')}</div>`;
  },
  review: () => head('Итоги', '2026 года', 'Год') + QS.map((q, i) => `<div class="q"><h2>${q}</h2>${ta('review.' + i, '', 'area', q)}</div>`).join(''),
  feed: () => head('Лента', '2026 года', 'Год') + '<p class="lead">Пролистай галерею и календарь в телефоне. Для каждого месяца запиши одно-два события: так вспомнится весь год, а не только последние недели.</p>' + MON.map((m, i) => `<div class="q"><h2>${m}</h2>${ta('feed.' + i, '', 'area', m)}</div>`).join(''),
  wins: () => head('Победы', '2026 года', 'Год') + '<p class="lead">Выпиши всё, чем гордишься, даже мелочи: записалась к врачу, закончила курс, впервые сказала нет. Попробуй дойти до 30. Обычно к двадцатой победе уже улыбаешься.</p>' + Array.from({ length: 30 }, (_, i) => `<div class="row"><span class="n ${(i + 1) % 10 ? '' : 'r'}">${i + 1}.</span>${ta('wins.' + i, '', '', 'Победа ' + (i + 1))}</div>`).join(''),
  wheel() {
    const C = 190, r = 13, pt = (a, q) => [C + q * Math.sin(a), C - q * Math.cos(a)].map(x => x.toFixed(1)).join(' '), A = Math.PI / 4;
    const sec = (i, v) => `M${C} ${C}L${pt(i * A, v * r)}A${v * r} ${v * r} 0 0 1 ${pt((i + 1) * A, v * r)}Z`;
    const svg = `<svg class="wheel" viewBox="0 0 380 380" role="img" aria-label="Колесо баланса">` +
      SPH.map(([, c], i) => S.wheel.now[i] ? `<path d="${sec(i, S.wheel.now[i])}" fill="${c}" opacity=".78"/>` : '').join('') +
      Array.from({ length: 10 }, (_, k) => `<circle cx="${C}" cy="${C}" r="${(k + 1) * r}" fill="none" stroke="${k === 9 ? '#1a1a1a' : '#cfccc4'}"/>`).join('') +
      SPH.map((_, i) => `<path d="M${C} ${C}L${pt(i * A, 130)}" stroke="#cfccc4"/>`).join('') +
      SPH.map(([, c], i) => S.wheel.want[i] ? `<path d="${sec(i, S.wheel.want[i])}" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="5 4"/>` : '').join('') +
      SPH.map(([n], i) => { const a = (i + .5) * A, x = C + 142 * Math.sin(a), y = C - 145 * Math.cos(a) + 4, side = i % 4 === 1 || i % 4 === 2; return side ? `<text transform="translate(${(C + 143 * Math.sin(a)).toFixed(1)} ${(C - 143 * Math.cos(a)).toFixed(1)}) rotate(${i < 4 ? (i === 1 ? 67.5 : -67.5 + 180) : (i === 5 ? 67.5 : -67.5)})" text-anchor="middle" dy="4" fill="#1a1a1a">${n}</text>` : `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" fill="#1a1a1a">${n}</text>`; }).join('') + '</svg>';
    const stp = (k, i) => `<span class="stp"><button data-a="wh" data-k="${k}" data-i="${i}" data-v="-1" aria-label="${SPH[i][0]}, меньше">−</button><output>${S.wheel[k][i] || '·'}</output><button data-a="wh" data-k="${k}" data-i="${i}" data-v="1" aria-label="${SPH[i][0]}, больше">+</button></span>`;
    return head('Колесо', 'баланса', 'Год') + `<div class="seg"><button data-a="wmode" data-v="now" aria-pressed="${R.wheel === 'now'}">Сейчас</button><button data-a="wmode" data-v="want" aria-pressed="${R.wheel === 'want'}">Хочу</button></div>` + svg +
      '<p class="lead">Коснись сферы на нужной высоте. 1 — совсем плохо, 10 — лучше не бывает. Пунктир показывает, сколько хочется к концу года.</p>' +
      '<div class="sph" style="margin-top:14px"><span></span><span class="cap" style="width:94px;text-align:center">сейчас</span><span class="cap" style="width:94px;text-align:center">хочу</span></div>' +
      SPH.map(([n, c], i) => `<div class="sph"><b><span style="color:${c}">●</span> ${n}</b>${stp('now', i)}${stp('want', i)}</div>`).join('') +
      `<label class="lbl"><span class="cap">Слово года</span>${ta('word', '', '', 'Слово года')}</label>`;
  },
  wish: () => head('Карта', 'желаний', 'Год') + '<p class="lead">Добавь фото того, что зажигает. Подпиши коротко, в настоящем времени.</p><div class="wish">' +
    S.wishes.map((w, i) => `<div><button class="ph" data-a="photo" data-i="${i}" aria-label="Заменить фото"><img src="${/^data:image\//.test(w.img) ? esc(w.img) : ''}" alt="${esc(w.cap || 'Желание')}"></button><button class="del" aria-label="Удалить" data-a="del" data-p="wishes" data-i="${i}">×</button>${ta(`wishes.${i}.cap`, 'Подпись')}</div>`).join('') +
    '<div><button class="ph" data-a="photo">+ Фото</button></div></div>',
  letter() {
    const L = S.letter;
    if (L.sealed) return head('Письмо', 'себе в декабрь 2027', 'Год') + `<div class="sealed"><div class="dear">Дорогая я,</div><p>Письмо запечатано ${L.date ? human(L.date) : ''}.<br>Открыть 31 декабря 2027.</p><button class="btn ${today() >= OPEN ? 'p' : ''}" data-a="unseal">${today() >= OPEN ? 'Открыть письмо' : 'Открыть раньше срока'}</button></div>`;
    return head('Письмо', 'себе в декабрь 2027', 'Год') + '<p class="lead">Напиши пару абзацев себе через год. Какой ты хочешь встретить декабрь 2027? Что будет в жизни, рядом с кем ты, как себя чувствуешь? Через год будет интересно перечитать.</p><div class="dear">Дорогая я,</div>' + ta('letter.text', '', 'area', 'Текст письма') + '<button class="btn p" data-a="seal">Запечатать до 31 декабря</button>';
  },
  copy: () => head('Копия', 'на всякий случай', 'Год') + `<p class="lead">${Store.preview ? 'В предпросмотре записи не сохраняются.' : 'Записи хранятся только в этом телефоне.'} Если удалить приложение с экрана «Домой», они пропадут. Раз в неделю сохраняй копию в «Файлы» или iCloud Drive.</p><button class="btn p" data-a="export">Сохранить копию</button><button class="btn" data-a="import">Восстановить из копии</button>`
};

/* --- отрисовка --- */
const ICON = { day: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>', cal: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>', goals: '<path d="M6 21V4h12l-3 4 3 4H6"/>', habits: '<circle cx="6" cy="7" r="3"/><circle cx="18" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/>', year: '<path d="M5 3h14v18H5zM9 3v18"/>' };
const TABS = [['day', 'День'], ['cal', 'Календарь'], ['goals', 'Цели'], ['habits', 'Привычки'], ['year', 'Год']];
const grow = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; };
function draw(top) {
  const y = scrollY;
  $('#view').innerHTML = V[R.page || R.tab]();
  $('#tabs').innerHTML = TABS.map(([k, n]) => `<button data-a="tab" data-v="${k}" ${R.tab === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${n}</button>`).join('');
  document.querySelectorAll('textarea').forEach(grow);
  scrollTo(0, top ? 0 : y);
}
let tt;
function toast(msg, undo) {
  clearTimeout(tt); const el = $('#toast');
  el.textContent = ''; el.append(Object.assign(document.createElement('span'), { textContent: msg }));
  if (undo) { const b = document.createElement('button'); b.textContent = 'Вернуть'; b.onclick = () => { undo(); el.className = ''; }; el.append(b); }
  el.className = 'on'; tt = setTimeout(() => el.className = '', 6000);
}
const ask = (title, text, yes) => new Promise(ok => {
  const d = $('#dlg'); d.innerHTML = `<h2>${title}</h2><p>${text}</p><button class="btn p" value="1">${yes}</button><button class="btn" value="">Отмена</button>`;
  d.onclose = () => ok(d.returnValue === '1'); d.returnValue = '';
  d.querySelectorAll('button').forEach(b => b.onclick = () => d.close(b.value)); d.showModal();
});
const focusB = p => { const e = document.querySelector(`[data-b="${p}"]`); e?.focus(); };

/* --- действия --- */
const A = {
  tab(b) { R.tab = b.dataset.v; R.page = ''; if (R.tab === 'day') R.date = clamp(today()); draw(1); },
  back() { R.page = ''; draw(1); },
  page(b) { R.page = b.dataset.v; draw(1); },
  goal(b) { R.tab = 'goals'; R.page = 'goal'; R.goal = +b.dataset.i; draw(1); },
  today() { R.date = clamp(today()); draw(1); },
  shift(b) { R.date = clamp(add(R.date, +b.dataset.v)); draw(); },
  open(b) { R.tab = 'day'; R.page = ''; R.date = clamp(b.dataset.d); draw(1); },
  cal(b) { R.cal = b.dataset.v; draw(1); },
  month(b) { R.month = +b.dataset.v; R.cal = 'month'; draw(1); },
  mshift(b) { R.month = Math.min(11, Math.max(0, R.month + +b.dataset.v)); draw(); },
  tog(b) { put(b.dataset.p, !get(b.dataset.p)); draw(); },
  set(b) { const v = +b.dataset.v, p = b.dataset.p; put(p, get(p) === v ? null : v); draw(); },
  add(b) { const p = b.dataset.p, n = [...(get(p) || []), { t: '' }]; put(p, n); draw(); focusB(`${p}.${n.length - 1}.t`); },
  del(b) {
    const p = b.dataset.p, i = +b.dataset.i, arr = get(p), [old] = arr.splice(i, 1); save(); draw();
    toast('Удалено', () => { arr.splice(i, 0, old); save(); draw(); });
  },
  habit() { S.habits.push({ name: '', start: today(), marks: [] }); save(); draw(); focusB(`habits.${S.habits.length - 1}.name`); },
  mark(b) {
    const h = S.habits[b.dataset.i], d = b.dataset.d, k = h.marks.indexOf(d);
    k < 0 ? h.marks.push(d) : h.marks.splice(k, 1); save(); draw();
    if (k < 0 && h.marks.length === 21) toast('21 день. Привычка закреплена.');
  },
  wmode(b) { R.wheel = b.dataset.v; draw(); },
  wh(b) { const { k, i, v } = b.dataset, n = Math.min(10, Math.max(0, (S.wheel[k][i] || 0) + +v)); if (n) S.wheel[k][i] = n; else delete S.wheel[k][i]; save(); draw(); },
  photo(b) { photoAt = b.dataset.i ?? null; $('#photo').click(); },
  async seal() {
    if (!S.letter.text.trim()) return toast('Сначала напиши письмо.');
    if (await ask('Запечатать письмо?', 'Текст скроется до 31 декабря 2027. Открыть раньше можно, но потребуется подтверждение.', 'Запечатать')) { S.letter.sealed = true; S.letter.date = today(); save(); draw(1); }
  },
  async unseal() { if (today() >= OPEN || await ask('Открыть раньше?', 'До 31 декабря 2027 ещё есть время.', 'Открыть')) { S.letter.sealed = false; save(); draw(1); } },
  async export() {
    const name = `my-2027-copy-${today()}.json`, file = new File([JSON.stringify(S)], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
  },
  import() { $('#restore').click(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b) return A[b.dataset.a](b);
  const w = e.target.closest('.wheel');
  if (w) {
    const q = w.getBoundingClientRect(), x = (e.clientX - q.left) / q.width * 380 - 190, y = (e.clientY - q.top) / q.height * 380 - 190, r = Math.hypot(x, y);
    if (r > 136) return;
    S.wheel[R.wheel][Math.floor(((Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8] = Math.min(10, Math.max(1, Math.ceil(r / 13))); save(); draw();
  }
});
document.addEventListener('input', e => { const p = e.target.dataset.b; if (!p) return; if (e.target.tagName === 'TEXTAREA') grow(e.target); if (e.target.dataset.r && !e.target.value) return; put(p, e.target.value); });
document.addEventListener('change', e => { if (e.target.dataset.r) draw(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || e.target.tagName !== 'TEXTAREA' || e.target.classList.contains('area')) return;
  e.preventDefault(); const m = e.target.dataset.b.match(/^(.*\.(?:todos|tasks|steps))\.\d+\.t$/);
  if (m && e.target.value.trim()) A.add({ dataset: { p: m[1] } }); else e.target.blur();
});
const typing = el => /^(TEXTAREA)$/.test(el?.tagName);
document.addEventListener('focusin', e => document.body.classList.toggle('kb', typing(e.target) && matchMedia('(pointer:coarse)').matches));
document.addEventListener('focusout', () => setTimeout(() => { if (!typing(document.activeElement)) document.body.classList.remove('kb'); }, 400));
addEventListener('resize', () => document.querySelectorAll('textarea').forEach(grow));

$('#photo').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const url = URL.createObjectURL(f);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const img = c.toDataURL('image/jpeg', .82);
    if (photoAt === null) S.wishes.push({ img, cap: '' }); else S.wishes[photoAt].img = img;
    save(); draw();
  } catch { toast('Не получилось открыть это фото. Попробуй другое.'); } finally { URL.revokeObjectURL(url); }
};
$('#restore').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const n = JSON.parse(await f.text()); if (n?.v !== 1 || typeof n.days !== 'object' || !Array.isArray(n.habits) || !Array.isArray(n.wishes)) throw 0;
    if (await ask('Заменить записи?', 'Всё, что сейчас в планере, заменится данными из копии.', 'Заменить')) { S = { ...blank(), ...n }; save(); draw(1); toast('Записи восстановлены.'); }
  } catch { toast('Это не похоже на копию планера.'); }
};

(async () => {
  try { const s = await Store.load(); if (s) S = { ...blank(), ...s }; loaded = true; } catch { toast('Память телефона недоступна: записи не сохранятся. Проверь, не включён ли частный доступ.'); }
  draw(1); if (loaded) Store.persist(); document.fonts?.ready.then(() => document.querySelectorAll('textarea').forEach(grow));
})();
