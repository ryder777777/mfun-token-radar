/* Pre-Token Radar — dashboard app. Reads window.RADAR (data.js), renders board, detail, model doc.
   Static: no network, no framework. Farm plans are generated here from each row's own snapshot fields. */
'use strict';
const R = window.RADAR;
const $ = (id) => document.getElementById(id);
const fmtUSD = (n) => {
  if (n === null || n === undefined) return '—';
  if (n >= 1e9) return '$' + (n / 1e9).toFixed(n >= 1e10 ? 0 : 1) + 'B';
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(n >= 1e8 ? 0 : 1) + 'M';
  if (n >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
  return '$' + Math.round(n);
};
const fmtPct = (n) => (n === null || n === undefined) ? '—' : (n >= 0 ? '+' : '') + n.toFixed(1) + '%';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- farm-plan generator (mirrors lib/model.ts farmSteps, from row fields only) ---------- */
function chainOf(row) { return row.chains.length > 0 ? row.chains[0] : 'its main chain'; }
function gasFor(chain) {
  const c = chain.toLowerCase();
  if (c === 'solana') return 0.05;
  if (['arbitrum','optimism','base','scroll','linea','zksync'].includes(c)) return 0.4;
  if (['bnb','polygon','avalanche'].includes(c)) return 0.3;
  if (c === 'ethereum') return 8;
  return 2;
}
function capitalFor(row) {
  const sized = Math.round(row.tvl_usd * 0.0004 / 10) * 10;
  return Math.round(Math.min(Math.max(sized, 50), 400));
}
function holdDaysFor(age) {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}
function actionFor(row, capital, chain) {
  const c = (row.category || '').toLowerCase();
  const name = row.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}
function farmPlan(row) {
  const chain = chainOf(row);
  const capital = capitalFor(row);
  const gas = gasFor(chain);
  const hold = holdDaysFor(row.age_days);
  const action = actionFor(row, capital, chain);
  const tvlM = Math.round(row.tvl_usd / 1e6).toLocaleString('en-US');
  return [
    { t: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', c: 'under $3 of gas for the first transaction', tm: '5 minutes' },
    { t: action, c: `$${capital} of capital and about $${gas} of gas on ${chain}`, tm: '15 minutes to set up' },
    { t: `Make one qualifying action each week on ${chain}, such as a deposit, a borrow, a swap or a vote.`, c: `about $${Math.max(0.02, Math.round(gas * 25) / 100)} of gas a week`, tm: '10 minutes a week' },
    { t: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot. Your $${capital} is under 0.05% of ${row.name}'s $${tvlM}M TVL, so your exit will not move its market.`, c: `the $${capital} stays in the position`, tm: `${hold} days` },
    { t: `Watch the protocol's points or rewards page for the token launch, and claim only from links it publishes itself.`, c: 'no fee to check, and never pay to claim', tm: '10 minutes a week' },
    { t: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`, c: 'nothing but the log', tm: '5 minutes' },
  ];
}

/* ---------- board state ---------- */
const state = { sort: 'rank', dir: 1, q: '', cat: '', chain: '', band: '' };
const tvlBand = (row) => {
  if (state.band === 'g1') return row.tvl_usd >= 1e9;
  if (state.band === 'g100') return row.tvl_usd >= 1e8;
  if (state.band === 'watchlist') return row.watchlisted;
  if (state.band === 'fresh') return row.age_days !== null && row.age_days < 90;
  return true;
};
function visible() {
  const q = state.q.trim().toLowerCase();
  let rows = R.rows.filter((r) =>
    tvlBand(r) &&
    (!state.cat || r.category === state.cat) &&
    (!state.chain || r.chains.includes(state.chain)) &&
    (!q || r.name.toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q) || r.chains.some((c) => c.toLowerCase().includes(q))));
  const key = state.sort;
  rows = rows.slice().sort((a, b) => {
    let va = a[key], vb = b[key];
    if (key === 'name' || key === 'category') { va = String(va || '').toLowerCase(); vb = String(vb || '').toLowerCase(); return va < vb ? -state.dir : va > vb ? state.dir : 0; }
    va = va === null || va === undefined ? -Infinity : va; vb = vb === null || vb === undefined ? -Infinity : vb;
    return (va - vb) * state.dir;
  });
  return rows;
}
function chainsHTML(row) {
  return '<div class="chips">' + row.chains.slice(0, 3).map((c) => `<span class="chip">${esc(c)}</span>`).join('') + (row.chains.length > 3 ? `<span class="chip">+${row.chains.length - 3}</span>` : '') + '</div>';
}
function renderBoard() {
  const rows = visible();
  $('count').textContent = `${rows.length} of ${R.rows.length} rows`;
  $('board-body').innerHTML = rows.map((r) => `
    <tr data-slug="${esc(r.slug)}" class="${r.watchlisted ? 'watch' : ''}">
      <td class="num">${r.rank}</td>
      <td class="name">${esc(r.name)}</td>
      <td class="cat">${esc(r.category || '—')}</td>
      <td>${chainsHTML(r)}</td>
      <td class="num">${fmtUSD(r.tvl_usd)}</td>
      <td class="num ${r.change_7d >= 0 ? 'pos' : 'neg'}">${fmtPct(r.change_7d)}</td>
      <td class="num ${r.age_days !== null && r.age_days >= 730 ? 'age-old' : ''}">${r.age_days === null ? '—' : Math.round(r.age_days) + 'd'}</td>
      <td class="num implied">${fmtUSD(r.implied_value_usd)}</td>
      <td class="num"><span class="flag ${r.watchlisted ? 'w' : 'e'}">${r.watchlisted ? 'WATCH' : 'early'}</span></td>
    </tr>`).join('');
}
function renderLive() {
  $('live-body').innerHTML = R.live.map((r, i) => `
    <tr><td class="num">${i + 1}</td><td class="name">${esc(r.name)}</td><td class="cat">${esc(r.category || '—')}</td>
    <td>${chainsHTML(r)}</td><td class="num">${fmtUSD(r.tvl_usd)}</td><td class="num">${fmtUSD(r.mcap_usd)}</td>
    <td class="num ${r.change_7d >= 0 ? 'pos' : 'neg'}">${fmtPct(r.change_7d)}</td></tr>`).join('');
}
/* ---------- detail ---------- */
function whyText(row) {
  const bits = [];
  bits.push(`<b>TVL $${fmtUSD(row.tvl_usd)}</b> puts it ${row.watchlisted ? 'on the house watchlist' : 'just below the watchlist floor'} (floor ${fmtUSD(R.floor_usd)}).`);
  bits.push(row.change_7d === null ? 'No 7-day growth recorded.' : `<b>7d ${fmtPct(row.change_7d)}</b> ${row.change_7d >= 0 ? 'growing' : 'contracting'} — growth multiplier ${row.growth_multiplier}.`);
  if (row.age_days !== null) bits.push(`It has run <b>${Math.round(row.age_days)} days</b> with no token — maturity multiplier ${row.maturity_multiplier}.`);
  if (row.chains.length > 1) bits.push(`<b>${row.chains.length} chains</b> of distribution — reach multiplier ${row.reach_multiplier}.`);
  if (row.category) bits.push(`Category <b>${esc(row.category)}</b> — launch prior ${row.launch_multiplier}.`);
  bits.push(`No <code>gecko_id</code> and no <code>symbol</code> in the snapshot: pre-token by the sealed definition.`);
  return bits.join(' ');
}
function openDetail(slug) {
  const row = R.rows.find((r) => r.slug === slug);
  if (!row) return;
  const plan = farmPlan(row);
  $('detail-body').innerHTML = `
    <div class="card">
      <h2>${esc(row.name)} <span class="cat">${esc(row.category || '—')}</span></h2>
      <div class="sub">#${row.rank} on the board · ${esc(row.chains.join(', '))} · listed ${row.listed_at || 'unknown'} ${row.watchlisted ? '· <span style="color:var(--amber)">HOUSE WATCHLIST</span>' : ''}</div>
      <div class="cards">
        <div class="kcard"><div class="k">TVL</div><div class="v dim2">${fmtUSD(row.tvl_usd)}</div></div>
        <div class="kcard"><div class="k">7d growth</div><div class="v ${row.change_7d >= 0 ? 'green' : ''}" style="${row.change_7d < 0 ? 'color:var(--red)' : ''}">${fmtPct(row.change_7d)}</div></div>
        <div class="kcard"><div class="k">Age no-token</div><div class="v dim2">${row.age_days === null ? 'unknown' : Math.round(row.age_days) + ' days'}</div></div>
        <div class="kcard"><div class="k">Implied value</div><div class="v green">${fmtUSD(row.implied_value_usd)}</div></div>
      </div>
      <div class="why">${whyText(row)}</div>
      <h3 style="font-family:var(--mono);font-size:13px;color:var(--amber);margin:18px 0 4px">HOW TO FARM IT — ${plan.length} steps</h3>
      <ol class="farm">
        ${plan.map((s) => `<li>${esc(s.t)}<div class="meta2">Cost: ${esc(s.c)} · Time: ${esc(s.tm)}</div></li>`).join('')}
      </ol>
    </div>`;
  $('detail').classList.remove('hidden');
}
/* ---------- model doc ---------- */
function renderModelDoc() {
  const m = R.model;
  const tiers = m.tier_multiples.map(([f, x]) => `<tr><td class="num">≥ ${fmtUSD(f)}</td><td class="num">${x}×</td></tr>`).join('');
  $('model-doc').innerHTML = `
    <h2>MODEL ${esc(R.model_version)} — implied launch value</h2>
    <p>Every figure comes from the sealed snapshot itself. No protocol name is special-cased anywhere in the code; the same function scores every row.</p>
    <p><code>implied = tvl × tierMultiple × growthMult × maturityMult × reachMult × launchPrior</code></p>
    <h2>Tier multiple (launch value compresses with scale)</h2>
    <table><thead><tr><th>TVL band</th><th>Multiple</th></tr></thead><tbody>${tiers}</tbody></table>
    <h2>Growth multiplier</h2>
    <p><code>1 + ${m.growth_weight} × clamp(change_7d, ${m.growth_floor}, ${m.growth_cap}) / 100</code> — unknown growth is neutral (1.0).</p>
    <h2>Maturity (days with no token)</h2>
    <p>Climbs from ${m.maturity_floor} to ${m.maturity_floor + m.maturity_range} over ${m.maturity_sweet} days, then decays toward ${m.maturity_decay_floor} for protocols that have stayed tokenless for years. Unknown age scores 0.85.</p>
    <h2>Reach (chains) and launch prior (category)</h2>
    <p>Reach: <code>1 + ${m.reach_weight} × (chains − 1)</code>, capped at +${Math.round(m.reach_cap * 100)}%. Launch prior: category keywords, bounded 0.85–1.15 (RWA 1.15, lending 1.12, dexs 1.10 … gambling 0.85).</p>
    <h2>What the board is not</h2>
    <p>It is not a price prediction and not financial advice. It ranks pre-token protocols by an implied launch value derived from the snapshot, so a reader can decide where farming effort is worth placing first.</p>`;
}
/* ---------- wiring ---------- */
function wire() {
  $('model-version').textContent = 'MODEL ' + R.model_version + ' · snapshot ' + R.as_of;
  $('headline').innerHTML = `watchlist <b>${R.watchlist_size}</b> · board <b>${R.board_size}</b> rows · early <b>${R.early_size}</b> · floor <b>${fmtUSD(R.floor_usd)}</b>`;
  $('foot').textContent = `${R.source} · floor $${R.floor_usd.toLocaleString('en-US')} · ${R.board_size} rows ranked by implied launch value`;
  const cats = [...new Set(R.rows.map((r) => r.category).filter(Boolean))].sort();
  for (const c of cats) $('filter-category').insertAdjacentHTML('beforeend', `<option value="${esc(c)}">${esc(c)}</option>`);
  const chains = [...new Set(R.rows.flatMap((r) => r.chains))].sort();
  for (const c of chains) $('filter-chain').insertAdjacentHTML('beforeend', `<option value="${esc(c)}">${esc(c)}</option>`);
  $('search').addEventListener('input', (e) => { state.q = e.target.value; renderBoard(); });
  $('filter-category').addEventListener('change', (e) => { state.cat = e.target.value; renderBoard(); });
  $('filter-chain').addEventListener('change', (e) => { state.chain = e.target.value; renderBoard(); });
  $('filter-band').addEventListener('change', (e) => { state.band = e.target.value; renderBoard(); });
  document.querySelectorAll('thead th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const k = th.dataset.sort;
      if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = 1; }
      document.querySelectorAll('thead th').forEach((t) => t.classList.remove('sorted', 'asc'));
      th.classList.add('sorted'); if (state.dir === -1) th.classList.add('asc');
      renderBoard();
    });
  });
  $('board-body').addEventListener('click', (e) => {
    const tr = e.target.closest('tr');
    if (tr && tr.dataset.slug) openDetail(tr.dataset.slug);
  });
  $('detail-close').addEventListener('click', () => $('detail').classList.add('hidden'));
  $('detail').addEventListener('click', (e) => { if (e.target === $('detail')) $('detail').classList.add('hidden'); });
  document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    for (const v of ['board', 'live', 'model']) $('view-' + v).classList.toggle('hidden', v !== tab.dataset.view);
  }));
  renderModelDoc();
  // default sort: implied desc (rank asc is the same order); show it
  document.querySelector('th[data-sort="implied_value_usd"]').classList.add('sorted');
}
wire();
renderBoard();
renderLive();
