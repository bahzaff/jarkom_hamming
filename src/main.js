import './styles.css';

(function () {
  'use strict';

  // =======================================================================
  // 1. KONSTANTA & MATEMATIKA HAMMING (7,4)
  // =======================================================================
  // Posisi bit 1..7: 1=P1, 2=P2, 3=D1, 4=P4, 5=D2, 6=D3, 7=D4
  const POS_NAMES = { 1: 'P1', 2: 'P2', 3: 'D1', 4: 'P4', 5: 'D2', 6: 'D3', 7: 'D4' };
  const PARITY_SET = new Set([1, 2, 4]);

  // 16 Codeword valid Hamming (7,4) dengan paritas genap
  const VALID_CODEWORDS = [];
  for (let m = 0; m < 16; m++) {
    const d1 = (m >> 3) & 1;
    const d2 = (m >> 2) & 1;
    const d3 = (m >> 1) & 1;
    const d4 = m & 1;
    const p1 = (d1 + d2 + d4) % 2;
    const p2 = (d1 + d3 + d4) % 2;
    const p4 = (d2 + d3 + d4) % 2;
    VALID_CODEWORDS.push([null, p1, p2, d1, p4, d2, d3, d4]);
  }

  function evaluateHamming(bits) {
    const sum1 = bits[1] + bits[3] + bits[5] + bits[7]; // L1 (S1): P1, D1, D2, D4
    const sum2 = bits[2] + bits[3] + bits[6] + bits[7]; // L2 (S2): P2, D1, D3, D4
    const sum3 = bits[4] + bits[5] + bits[6] + bits[7]; // L3 (S4): P4, D2, D3, D4
    const s1 = sum1 % 2;
    const s2 = sum2 % 2;
    const s4 = sum3 % 2;
    const syndrome = s4 * 4 + s2 * 2 + s1 * 1;
    return { sum1, sum2, sum3, s1, s2, s4, syndrome };
  }

  function hammingDistance(a, b) {
    let d = 0;
    for (let i = 1; i <= 7; i++) {
      if (a[i] !== b[i]) d++;
    }
    return d;
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  // =======================================================================
  // 2. STATE APLIKASI
  // =======================================================================
  const state = {
    level: 0, // 0 = materi | 1 | 2 | 3
    mat: 1,
    score: 0,
    benar: 0,
    attempts: 0,
    streak: 0,

    // Status soal aktif
    solved: false,
    revealed: false, // TRUE hanya setelah user menekan Cek Jawaban / memilih kandidat

    // Level 1 & 2
    bits: [null, 0, 0, 0, 0, 0, 0, 0],
    lv2ErrorPos: null,
    lv2SelectedPos: null,
    scratch: { s4: 0, s2: 0, s1: 0 },

    // Level 3
    lv3Received: null,
    lv3Candidates: [],
    lv3PickedIdx: null,

    // Feedback box
    feedbackTone: 'neutral', // 'neutral' | 'success' | 'error'
    feedbackMsg: '',
  };

  // =======================================================================
  // 3. REFERENSI DOM
  // =======================================================================
  const dom = {
    score: document.getElementById('ui-score'),
    missionTitle: document.getElementById('ui-mission-title'),
    accuracy: document.getElementById('ui-accuracy'),
    statBenar: document.getElementById('stat-benar'),
    statStreak: document.getElementById('stat-streak'),
    statRounds: document.getElementById('stat-rounds'),
    btnNewQuestion: document.getElementById('btn-new-question'),

    tabs: {
      0: document.getElementById('tab-lv0'),
      1: document.getElementById('tab-lv1'),
      2: document.getElementById('tab-lv2'),
      3: document.getElementById('tab-lv3'),
    },

    arenaHeading: document.getElementById('arena-heading'),
    arenaSubheading: document.getElementById('arena-subheading'),
    arenaPillBadge: document.getElementById('arena-pill-badge'),

    viewVenn: document.getElementById('view-venn'),
    viewDistance: document.getElementById('view-distance'),

    svgCircles: {
      1: document.getElementById('svg-c1'),
      2: document.getElementById('svg-c2'),
      3: document.getElementById('svg-c3'),
    },
    badges: {
      1: document.getElementById('badge-l1'),
      2: document.getElementById('badge-l2'),
      3: document.getElementById('badge-l3'),
    },
    nodes: {},
    nodeVals: {},

    lv2Scratchpad: document.getElementById('lv2-scratchpad'),
    scratchDecimal: document.getElementById('scratch-decimal'),
    scratchBtns: {
      s4: document.getElementById('scratch-s4'),
      s2: document.getElementById('scratch-s2'),
      s1: document.getElementById('scratch-s1'),
    },

    vennSelectionInfo: document.getElementById('venn-selection-info'),
    btnPrimaryAction: document.getElementById('btn-primary-action'),
    viewMateri: document.getElementById('view-materi'),
    gameMain: document.getElementById('game-main'),
    materiBody: document.getElementById('materi-body'),
    materiCta: document.getElementById('materi-cta'),

    lv3ReceivedRow: document.getElementById('lv3-received-row'),
    lv3CandidatesList: document.getElementById('lv3-candidates-list'),
    lv3RevealNote: document.getElementById('lv3-reveal-note'),

    rulesLevelPill: document.getElementById('rules-level-pill'),
    rulesList: document.getElementById('rules-list'),

    feedbackBox: document.getElementById('feedback-box'),
    feedbackText: document.getElementById('feedback-text'),
    btnNextRound: document.getElementById('btn-next-round'),
  };

  for (let pos = 1; pos <= 7; pos++) {
    const btn = document.getElementById(`node-${pos}`);
    dom.nodes[pos] = btn;
    dom.nodeVals[pos] = btn.querySelector('.node-val');
  }

  // =======================================================================
  // 4. GENERATOR SOAL ACAK (100% CLUELESS)
  // =======================================================================
  function generateLevel1() {
    state.solved = false;
    state.revealed = false;

    // Acak penuh 4 bit data dan 3 bit paritas awal
    const d1 = randInt(0, 1);
    const d2 = randInt(0, 1);
    const d3 = randInt(0, 1);
    const d4 = randInt(0, 1);
    const p1 = randInt(0, 1);
    const p2 = randInt(0, 1);
    const p4 = randInt(0, 1);

    const bits = [null, p1, p2, d1, p4, d2, d3, d4];
    // Pastikan minimal ada 1 lingkaran ganjil di awal agar pemain harus berpikir
    if (evaluateHamming(bits).syndrome === 0) {
      const flipParity = [1, 2, 4][randInt(0, 2)];
      bits[flipParity] = 1 - bits[flipParity];
    }

    state.bits = bits;
    state.feedbackTone = 'neutral';
    state.feedbackMsg = 'Ubah P1, P2, P4 sampai jumlah angka 1 di L1, L2, L3 semuanya genap. Lalu tekan "Cek Jawaban".';
    renderAll();
  }

  function generateLevel2() {
    state.solved = false;
    state.revealed = false;
    state.lv2SelectedPos = null;
    state.scratch = { s4: 0, s2: 0, s1: 0 };

    // Ambil 1 codeword valid acak dari semua 16 kemungkinan
    const cw = VALID_CODEWORDS[randInt(0, 15)].slice();
    // Balik tepat 1 bit secara acak merata di semua 7 posisi (1..7)
    const errPos = randInt(1, 7);
    cw[errPos] = 1 - cw[errPos];

    state.bits = cw;
    state.lv2ErrorPos = errPos;
    state.feedbackTone = 'neutral';
    state.feedbackMsg = 'Ada 1 bit yang salah. Hitung syndrome di Coretan, klik bit yang kamu curigai, lalu tekan "Perbaiki Bit Terpilih".';
    renderAll();
  }

  function generateLevel3() {
    state.solved = false;
    state.revealed = false;
    state.lv3PickedIdx = null;

    // Pilih 1 codeword valid acak sebagai kode asli
    const trueIdx = randInt(0, 15);
    const trueCode = VALID_CODEWORDS[trueIdx].slice();

    // Balik 1 bit acak -> Sinyal Rusak (jarak = 1 dari kode asli)
    const errPos = randInt(1, 7);
    const received = trueCode.slice();
    received[errPos] = 1 - received[errPos];

    // Pilih 2 codeword valid acak lainnya (pasti jarak >= 2 karena d_min = 3)
    const others = [];
    for (let i = 0; i < VALID_CODEWORDS.length; i++) {
      if (i === trueIdx) continue;
      const cw = VALID_CODEWORDS[i];
      others.push({ bits: cw.slice(), distance: hammingDistance(received, cw) });
    }
    const shuffledOthers = shuffle(others);
    // Prioritaskan pengecoh yang dekat (jarak 2) dan sedang (jarak 3-4) agar menantang
    const d2 = shuffledOthers.find((c) => c.distance === 2) || shuffledOthers[0];
    const dOther = shuffledOthers.find((c) => c !== d2 && c.distance >= 3) || shuffledOthers[1];

    const labels = ['Opsi A', 'Opsi B', 'Opsi C'];
    const cands = shuffle([
      { bits: trueCode, distance: 1, isCorrect: true },
      { bits: d2.bits, distance: d2.distance, isCorrect: false },
      { bits: dOther.bits, distance: dOther.distance, isCorrect: false },
    ]).map((c, idx) => ({ ...c, label: labels[idx] }));

    state.lv3Received = received;
    state.lv3Candidates = cands;
    state.feedbackTone = 'neutral';
    state.feedbackMsg = 'Bandingkan sinyal rusak dengan Opsi A, B, C bit demi bit. Pilih opsi yang hanya beda 1 bit.';
    renderAll();
  }

  function switchLevel(lv) {
    state.level = lv;
    if (lv === 0) renderAll();
    else if (lv === 1) generateLevel1();
    else if (lv === 2) generateLevel2();
    else generateLevel3();
  }

  // =======================================================================
  // 5. MATERI
  // =======================================================================
  const bitsRow = (vals, hl) => `<div class="grid grid-cols-7 gap-1 sm:gap-1.5">${vals.map((v, i) => {
    const pos = i + 1;
    let c = PARITY_SET.has(pos) ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-white border-slate-200 text-slate-900';
    if (hl && hl.includes(pos)) c = 'bg-rose-100 border-rose-400 text-rose-800';
    return `<div class="rounded-xl border py-1.5 text-center ${c}"><div class="text-[9px] font-mono text-slate-400">${pos}</div><div class="font-mono font-bold text-base leading-tight">${v}</div><div class="text-[9px] font-mono font-bold opacity-70">${POS_NAMES[pos]}</div></div>`;
  }).join('')}</div>`;
  const mCard = (t, body) => `<div class="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-3.5 sm:p-4 space-y-2"><div class="text-sm font-bold text-slate-900">${t}</div><div class="text-xs sm:text-[13px] text-slate-700 leading-relaxed space-y-2">${body}</div></div>`;
  const mono = (t) => `<code class="font-mono font-bold bg-white border border-slate-200 rounded-md px-1.5 py-0.5 text-[12px]">${t}</code>`;

  const MATERI = {
    1: () => [
      mCard('Intinya', `<p>Tambahkan <b>3 bit pengaman (paritas)</b> ke <b>4 bit data</b>. Totalnya 7 bit. Dengan bit pengaman, penerima bisa tahu kalau ada bit yang berubah.</p>`),
      mCard('Aturannya', `<p>Posisi <b>1, 2, 4</b> = paritas (P). Posisi <b>3, 5, 6, 7</b> = data (D).</p>
        <p>Tiap paritas menjaga satu lingkaran. Isi paritas supaya <b>jumlah angka 1 di lingkarannya GENAP</b>.</p>
        <div class="space-y-1"><div>${mono('P1')} menjaga posisi ${mono('1 3 5 7')}</div><div>${mono('P2')} menjaga posisi ${mono('2 3 6 7')}</div><div>${mono('P4')} menjaga posisi ${mono('4 5 6 7')}</div></div>`),
      mCard('Contoh: kirim data 1011', `<p>Data: D1=1, D2=0, D3=1, D4=1.</p>
        ${bitsRow(['?', '?', 1, '?', 0, 1, 1])}
        <p>P1: D1, D2, D4 = 1+0+1 = 2 (genap) → <b>P1 = 0</b></p>
        <p>P2: D1, D3, D4 = 1+1+1 = 3 (ganjil) → <b>P2 = 1</b> supaya jadi 4</p>
        <p>P4: D2, D3, D4 = 0+1+1 = 2 (genap) → <b>P4 = 0</b></p>
        <p>Hasil yang dikirim:</p>${bitsRow([0, 1, 1, 0, 0, 1, 1])}`),
    ].join(''),
    2: () => [
      mCard('Intinya', `<p><b>Syndrome</b> = angka 3 digit yang menunjuk <b>posisi bit yang salah</b>. Kalau hasilnya <b>000</b>, tidak ada yang salah.</p>`),
      mCard('Cara cari bit yang salah', `<p>1. Hitung angka 1 di tiap lingkaran. <b>Genap tulis 0, ganjil tulis 1.</b></p>
        <p>2. Susun jadi <b>S4 S2 S1</b> (urutan ini), ubah ke desimal.</p>
        <p>3. Angka itu = posisi bit yang salah. Balik bit itu (0↔1).</p>
        <div class="space-y-1"><div>${mono('S1')} = posisi 1, 3, 5, 7</div><div>${mono('S2')} = posisi 2, 3, 6, 7</div><div>${mono('S4')} = posisi 4, 5, 6, 7</div></div>`),
      mCard('Contoh: diterima 0110111', `${bitsRow([0, 1, 1, 0, 1, 1, 1], [5])}
        <p>S1: 0+1+1+1 = 3 (ganjil) → <b>1</b></p>
        <p>S2: 1+1+1+1 = 4 (genap) → <b>0</b></p>
        <p>S4: 0+1+1+1 = 3 (ganjil) → <b>1</b></p>
        <p>S4 S2 S1 = 101₂ = <b>5</b>. Bit posisi 5 salah. Balik jadi 0 → <b>0110011</b>.</p>`),
      mCard('Catatan', `<p>Hamming (7,4) hanya bisa memperbaiki <b>1 bit salah</b>. Kalau 2 bit salah, syndrome menunjuk posisi yang keliru.</p>`),
    ].join(''),
    3: () => [
      mCard('Intinya', `<p><b>Hamming distance</b> = jumlah bit yang <b>berbeda</b> antara dua kode.</p>`),
      mCard('Cara hitung', `<p>Bandingkan bit demi bit, hitung yang beda.</p>
        <div class="font-mono text-[13px] space-y-0.5"><div>a = 1011010</div><div>b = 1001011</div></div>
        <p>Beda di posisi 3 dan 7, jadi <b>jarak = 2</b>.</p>`),
      mCard('Kenapa penting?', `<p>Dua kode valid Hamming (7,4) selalu beda <b>minimal 3 bit</b> (d_min = 3). Contoh: ${mono('0000000')} dan ${mono('1110000')} beda 3 bit.</p>
        <p>Jadi kalau 1 bit rusak, kode itu <b>masih paling dekat dengan kode aslinya</b> (jarak 1). Itu sebabnya 1 error bisa diperbaiki.</p>
        <p>Analogi: kode valid itu kota-kota yang berjarak minimal 3 langkah. Salah 1 langkah, kota terdekatmu tetap kota asal.</p>
        <p><b>d_min = 3</b> artinya: bisa <b>mendeteksi 2 error</b> dan <b>memperbaiki 1 error</b>.</p>`),
    ].join(''),
  };

  function renderMateri() {
    document.querySelectorAll('.mat-tab').forEach((b) => {
      const on = Number(b.dataset.mat) === state.mat;
      b.className = 'mat-tab smooth-btn px-2 py-2 rounded-xl text-[11px] sm:text-[13px] cursor-pointer leading-tight ' +
        (on ? 'bg-[#111111] text-white font-bold' : 'text-slate-600 font-semibold hover:bg-white/70');
    });
    dom.materiBody.innerHTML = MATERI[state.mat]();
    const btn = (go, label, dark) => `<button type="button" data-go="${go}" class="smooth-btn px-4 py-2 rounded-full text-xs sm:text-[13px] font-bold cursor-pointer ${dark ? 'bg-[#111111] hover:bg-slate-800 text-white' : 'bg-white/90 hover:bg-white border border-slate-200 text-slate-800'}">${label}</button>`;
    dom.materiCta.innerHTML = btn(state.mat, `Uji di Misi ${state.mat} →`, true);
  }

  // =======================================================================
  // 6. RENDER UI
  // =======================================================================
  function renderStatsAndNav() {
    dom.score.textContent = String(state.score);
    dom.statBenar.textContent = String(state.benar);
    dom.statStreak.textContent = String(state.streak);
    dom.statRounds.textContent = String(state.attempts);

    const acc = state.attempts === 0 ? 100 : Math.round((state.benar / state.attempts) * 100);
    dom.accuracy.textContent = `${acc}%`;

    [0, 1, 2, 3].forEach((lv) => {
      const active = state.level === lv;
      dom.tabs[lv].className = active
        ? 'smooth-btn px-2 sm:px-4 py-1.5 rounded-xl md:rounded-full text-[11px] sm:text-[13px] font-bold cursor-pointer text-center leading-tight bg-[#111111] text-white shadow-xs'
        : 'smooth-btn px-2 sm:px-4 py-1.5 rounded-xl md:rounded-full text-[11px] sm:text-[13px] font-semibold cursor-pointer text-center leading-tight text-slate-600 hover:text-slate-900 hover:bg-white/70';
    });

    const titles = {
      0: { bar: 'Materi: Hamming Code', heading: 'Materi', sub: '', badge: '' },
      1: { bar: 'Misi 1: Hamming (7,4)', heading: 'Hamming (7,4)', sub: 'Tujuan: ubah P1, P2, P4 sampai jumlah angka 1 di tiap lingkaran GENAP.', badge: '+100 Poin' },
      2: { bar: 'Misi 2: Syndrome', heading: 'Syndrome', sub: 'Tujuan: 1 bit di sini salah. Temukan bit itu, lalu perbaiki.', badge: '+150 Poin' },
      3: { bar: 'Misi 3: Hamming Distance', heading: 'Hamming Distance', sub: 'Tujuan: pilih kode asli, yaitu opsi yang hanya beda 1 bit dari sinyal rusak.', badge: '+200 Poin' },
    };

    const t = titles[state.level];
    dom.missionTitle.textContent = t.bar;
    dom.arenaHeading.textContent = t.heading;
    dom.arenaSubheading.textContent = t.sub;
    dom.arenaPillBadge.textContent = t.badge;
  }

  function renderRules() {
    const pillNames = { 0: 'Materi', 1: 'Hamming (7,4)', 2: 'Syndrome', 3: 'Hamming Distance' };
    dom.rulesLevelPill.textContent = pillNames[state.level];

    const rulesByLevel = {
      0: ['Baca materi, lalu tekan tombol "Uji di Misi".'],
      1: ['Klik P1, P2, P4 untuk mengubah 0 ↔ 1. Bit data terkunci.', 'Hitung angka 1 di tiap lingkaran. Hasilnya harus genap.', 'Yakin? Tekan "Cek Jawaban".'],
      2: ['Hitung angka 1 di tiap lingkaran. Genap tulis 0, ganjil tulis 1 di Coretan.', 'Ubah angka S4 S2 S1 jadi desimal. Itu posisi bit yang salah.', 'Klik bit itu, lalu tekan "Perbaiki Bit Terpilih".'],
      3: ['Sinyal rusak hanya beda 1 bit dari kode aslinya.', 'Bandingkan sinyal rusak dengan Opsi A, B, C. Hitung bit yang beda.', 'Pilih opsi yang beda 1 bit.'],
    };

    dom.rulesList.innerHTML = rulesByLevel[state.level]
      .map(
        (text) => `
          <li class="py-2.5 first:pt-1 last:pb-0 flex items-start justify-between gap-2">
            <span>${text}</span>
            <span class="text-slate-400 text-[10px] mt-0.5 shrink-0">▸</span>
          </li>
        `
      )
      .join('');
  }

  function renderVennArena() {
    const isLv1 = state.level === 1;
    const ev = evaluateHamming(state.bits);

    // Tampilkan / sembunyikan papan coretan Syndrome (hanya Level 2)
    if (isLv1) {
      dom.lv2Scratchpad.classList.add('hidden');
    } else {
      dom.lv2Scratchpad.classList.remove('hidden');
      renderScratchpad();
    }

    // Warna 3 Lingkaran Venn:
    // - Sebelum dicek (revealed = false): NETRAL PASTEL (biru lembut, ungu lembut, toska lembut) — TANPA SPOILER!
    // - Setelah dicek (revealed = true): Tampilkan status asli Genap (hijau) / Ganjil (merah)
    const neutralStyles = {
      1: { stroke: '#38bdf8', fill: 'rgba(56, 189, 248, 0.13)', badge: 'bg-white/95 border-sky-200 text-sky-800', label: 'L1 (S1)' },
      2: { stroke: '#a78bfa', fill: 'rgba(167, 139, 250, 0.13)', badge: 'bg-white/95 border-violet-200 text-violet-800', label: 'L2 (S2)' },
      3: { stroke: '#2dd4bf', fill: 'rgba(45, 212, 191, 0.13)', badge: 'bg-white/95 border-teal-200 text-teal-800', label: 'L3 (S4)' },
    };

    const sums = { 1: ev.sum1, 2: ev.sum2, 3: ev.sum3 };
    const odds = { 1: ev.s1 === 1, 2: ev.s2 === 1, 3: ev.s4 === 1 };

    [1, 2, 3].forEach((idx) => {
      const c = dom.svgCircles[idx];
      const b = dom.badges[idx];

      if (!state.revealed) {
        const ns = neutralStyles[idx];
        c.setAttribute('stroke', ns.stroke);
        c.setAttribute('fill', ns.fill);
        c.setAttribute('stroke-width', '2.5');
        b.textContent = ns.label;
        b.className = `venn-badge px-2.5 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-bold whitespace-nowrap shadow-xs ${ns.badge}`;
      } else {
        if (odds[idx]) {
          c.setAttribute('stroke', '#f43f5e');
          c.setAttribute('fill', 'rgba(244, 63, 94, 0.14)');
          c.setAttribute('stroke-width', '3.2');
          b.textContent = `L${idx}: Ganjil (${sums[idx]}) ✗`;
          b.className = 'venn-badge px-2.5 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-bold whitespace-nowrap bg-rose-50 border-rose-300 text-rose-700 shadow-xs';
        } else {
          c.setAttribute('stroke', '#10b981');
          c.setAttribute('fill', 'rgba(16, 185, 129, 0.12)');
          c.setAttribute('stroke-width', '2.8');
          b.textContent = `L${idx}: Genap (${sums[idx]}) ✓`;
          b.className = 'venn-badge px-2.5 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-bold whitespace-nowrap bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs';
        }
      }
    });

    // Render 7 Tombol Bit HTML
    for (let pos = 1; pos <= 7; pos++) {
      const btn = dom.nodes[pos];
      const isParity = PARITY_SET.has(pos);
      dom.nodeVals[pos].textContent = String(state.bits[pos]);

      const sizeCls = isParity
        ? 'bit-node w-11 h-11 sm:w-[52px] sm:h-[52px] rounded-full border-2 flex flex-col items-center justify-center leading-none'
        : 'bit-node w-11 h-11 sm:w-[50px] sm:h-[50px] rounded-full border-2 flex flex-col items-center justify-center leading-none';

      if (isLv1) {
        if (isParity) {
          const cur = state.solved ? 'cursor-default' : 'cursor-pointer hover:bg-amber-100 hover:border-amber-500';
          btn.className = `${sizeCls} bg-amber-50 border-amber-400 text-amber-950 shadow-sm ${cur}`;
        } else {
          btn.className = `${sizeCls} bg-white/95 border-slate-300 text-slate-700 cursor-not-allowed`;
        }
      } else {
        // Level 2: Semua 7 bit bisa dipilih sebagai tersangka
        const isSelected = state.lv2SelectedPos === pos;
        const isFixedTarget = state.solved && state.lv2ErrorPos === pos;
        const isRevealedTrueError = state.revealed && !state.solved && state.lv2ErrorPos === pos;

        if (isFixedTarget) {
          btn.className = `${sizeCls} bg-emerald-500 border-emerald-700 text-white shadow-[0_0_0_4px_rgba(16,185,129,0.28)] cursor-default`;
        } else if (isRevealedTrueError) {
          btn.className = `${sizeCls} bg-rose-500 border-rose-700 text-white shadow-[0_0_0_4px_rgba(244,63,94,0.25)] cursor-pointer`;
        } else if (isSelected) {
          btn.className = `${sizeCls} bg-[#111111] border-[#111111] text-white shadow-[0_0_0_4px_rgba(17,17,17,0.18)] ${state.solved ? 'cursor-default' : 'cursor-pointer'}`;
        } else if (isParity) {
          btn.className = `${sizeCls} bg-amber-50/95 border-amber-300 text-amber-950 ${state.solved ? 'cursor-default' : 'cursor-pointer hover:border-slate-900 hover:bg-amber-100/80'}`;
        } else {
          btn.className = `${sizeCls} bg-white/95 border-slate-300 text-slate-900 ${state.solved ? 'cursor-default' : 'cursor-pointer hover:border-slate-900 hover:bg-sky-50'}`;
        }
      }
    }

    // Info & Tombol Aksi Utama
    if (isLv1) {
      dom.vennSelectionInfo.innerHTML = state.solved
        ? '<span class="text-emerald-700 font-bold">Kode 7-bit valid tersusun ✓</span>'
        : 'Klik <strong class="text-slate-900">P1, P2, P4</strong> untuk ubah 0 ↔ 1.';
      dom.btnPrimaryAction.textContent = 'Cek Jawaban';
      dom.btnPrimaryAction.disabled = state.solved;
      dom.btnPrimaryAction.className = state.solved
        ? 'smooth-btn ml-auto px-5 py-2.5 rounded-full bg-slate-200 text-slate-400 text-xs sm:text-sm font-bold cursor-not-allowed'
        : 'smooth-btn ml-auto px-5 py-2.5 rounded-full bg-[#111111] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer';
    } else {
      if (state.solved) {
        dom.vennSelectionInfo.innerHTML = `<span class="text-emerald-700 font-bold">${state.lv2ErrorPos ? `Bit ${POS_NAMES[state.lv2ErrorPos]} (Pos ${state.lv2ErrorPos}) diperbaiki` : 'Sinyal bersih, tidak ada error'} ✓</span>`;
      } else if (state.lv2SelectedPos) {
        dom.vennSelectionInfo.innerHTML = `Bit dipilih: <strong class="text-slate-900 font-mono">${POS_NAMES[state.lv2SelectedPos]} (Pos ${state.lv2SelectedPos})</strong>`;
      } else {
        dom.vennSelectionInfo.innerHTML = 'Klik <strong class="text-slate-900">1 bit yang kamu curigai salah</strong>.';
      }

      dom.btnPrimaryAction.textContent = 'Perbaiki Bit Terpilih';
      dom.btnPrimaryAction.disabled = state.solved || !state.lv2SelectedPos;
      dom.btnPrimaryAction.className =
        !state.solved && state.lv2SelectedPos
          ? 'smooth-btn ml-auto px-5 py-2.5 rounded-full bg-[#111111] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer'
          : 'smooth-btn ml-auto px-5 py-2.5 rounded-full bg-slate-200 text-slate-400 text-xs sm:text-sm font-bold cursor-not-allowed';
    }
  }

  function renderScratchpad() {
    const { s4, s2, s1 } = state.scratch;
    const dec = s4 * 4 + s2 * 2 + s1 * 1;
    dom.scratchDecimal.textContent = `${s4}${s2}${s1}₂ = Pos ${dec}`;

    ['s4', 's2', 's1'].forEach((k) => {
      const btn = dom.scratchBtns[k];
      const val = state.scratch[k];
      btn.querySelector('.scratch-val').textContent = String(val);
      if (val === 1) {
        btn.className = 'smooth-btn rounded-xl border py-2 px-2 flex flex-col items-center justify-center cursor-pointer bg-[#111111] border-[#111111] text-white';
        btn.querySelector('span:first-child').className = 'text-[10px] font-semibold text-slate-300';
        btn.querySelector('.scratch-val').className = 'scratch-val font-mono text-lg font-extrabold text-amber-300 leading-tight mt-0.5';
      } else {
        btn.className = 'smooth-btn rounded-xl border py-2 px-2 flex flex-col items-center justify-center cursor-pointer bg-white border-slate-200 hover:border-slate-400 text-slate-900';
        btn.querySelector('span:first-child').className = 'text-[10px] font-semibold text-slate-500';
        btn.querySelector('.scratch-val').className = 'scratch-val font-mono text-lg font-extrabold text-slate-900 leading-tight mt-0.5';
      }
    });
  }

  function renderDistanceArena() {
    // Sinyal Rusak 7-bit (Netral)
    const recBoxes = [];
    for (let pos = 1; pos <= 7; pos++) {
      recBoxes.push(`
        <div class="rounded-xl bg-white border border-slate-200 py-2 flex flex-col items-center justify-center">
          <span class="text-[9px] font-mono text-slate-400">${POS_NAMES[pos]}</span>
          <span class="font-mono text-base sm:text-lg font-bold text-slate-900 leading-tight">${state.lv3Received[pos]}</span>
        </div>
      `);
    }
    dom.lv3ReceivedRow.innerHTML = recBoxes.join('');

    dom.lv3RevealNote.textContent = state.revealed
      ? 'Kotak oranye = bit yang beda'
      : 'Hitung bit yang beda';

    // 3 Kartu Kandidat (Opsi A, B, C)
    dom.lv3CandidatesList.innerHTML = '';
    state.lv3Candidates.forEach((cand, idx) => {
      const card = document.createElement('button');
      card.type = 'button';

      let cardCls = 'bg-white/95 border-slate-200 hover:border-slate-900 hover:bg-white cursor-pointer';
      let pillText = 'Pilih Opsi';
      let pillCls = 'bg-slate-100 text-slate-600';

      if (state.revealed) {
        if (cand.isCorrect) {
          cardCls = 'bg-emerald-50/90 border-emerald-400 cursor-default shadow-xs';
          pillText = `d = ${cand.distance} ✓ Asli`;
          pillCls = 'bg-emerald-600 text-white';
        } else if (state.lv3PickedIdx === idx) {
          cardCls = 'bg-rose-50/90 border-rose-400 cursor-default';
          pillText = `d = ${cand.distance} ✗ Salah`;
          pillCls = 'bg-rose-600 text-white';
        } else {
          cardCls = 'bg-slate-50/80 border-slate-200 opacity-85 cursor-default';
          pillText = `d = ${cand.distance}`;
          pillCls = 'bg-slate-200 text-slate-700';
        }
      }

      card.className = `smooth-btn w-full text-left rounded-2xl border p-3.5 space-y-2.5 ${cardCls}`;

      const bitHtml = [];
      for (let pos = 1; pos <= 7; pos++) {
        const val = cand.bits[pos];
        const isDiff = val !== state.lv3Received[pos];

        // MODE CLUELESS: Tidak ada sorotan oranye sebelum user memilih!
        let boxCls = 'bg-slate-50 border-slate-200/90 text-slate-800';
        if (state.revealed && isDiff) {
          boxCls = 'bg-amber-100 border-amber-400 text-amber-950 font-extrabold';
        }

        bitHtml.push(`
          <div class="rounded-xl border py-1.5 flex flex-col items-center justify-center ${boxCls}">
            <span class="font-mono text-sm sm:text-base font-bold leading-tight">${val}</span>
          </div>
        `);
      }

      card.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs sm:text-sm font-bold text-slate-900">${cand.label}</span>
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold ${pillCls}">${pillText}</span>
        </div>
        <div class="grid grid-cols-7 gap-1.5 sm:gap-2">
          ${bitHtml.join('')}
        </div>
      `;

      card.addEventListener('click', () => handleLevel3Pick(idx));
      dom.lv3CandidatesList.appendChild(card);
    });
  }

  function renderFeedbackBox() {
    dom.feedbackText.textContent = state.feedbackMsg;

    const tones = {
      neutral: 'bg-slate-50/90 border-slate-200/85 text-slate-700',
      success: 'bg-emerald-50/95 border-emerald-300 text-emerald-900 font-medium',
      error: 'bg-rose-50/95 border-rose-300 text-rose-900 font-medium',
    };
    dom.feedbackBox.className = `min-h-[84px] sm:min-h-[76px] rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 smooth-btn ${tones[state.feedbackTone]}`;

    const canNext = state.solved || (state.level === 3 && state.revealed);
    dom.btnNextRound.disabled = !canNext;
    dom.btnNextRound.className = canNext
      ? 'smooth-btn shrink-0 px-4 py-2 rounded-full text-xs sm:text-[13px] font-bold cursor-pointer bg-[#111111] hover:bg-slate-800 text-white shadow-sm'
      : 'smooth-btn shrink-0 px-4 py-2 rounded-full text-xs sm:text-[13px] font-bold cursor-not-allowed bg-slate-200/80 text-slate-400';
  }

  function renderAll() {
    renderStatsAndNav();
    renderRules();

    const isMat = state.level === 0;
    dom.viewMateri.classList.toggle('hidden', !isMat);
    dom.gameMain.classList.toggle('hidden', isMat);
    if (isMat) {
      renderMateri();
      return;
    }

    if (state.level === 3) {
      dom.viewVenn.classList.add('hidden');
      dom.viewDistance.classList.remove('hidden');
      renderDistanceArena();
    } else {
      dom.viewVenn.classList.remove('hidden');
      dom.viewDistance.classList.add('hidden');
      renderVennArena();
    }

    renderFeedbackBox();
  }

  // =======================================================================
  // 7. INTERAKSI PEMAIN
  // =======================================================================
  function handleNodeClick(pos) {
    if (state.solved) return;

    if (state.level === 1) {
      if (!PARITY_SET.has(pos)) {
        state.feedbackTone = 'neutral';
        state.feedbackMsg = `${POS_NAMES[pos]} adalah bit data dan tidak bisa diubah. Klik P1, P2, atau P4.`;
        renderFeedbackBox();
        return;
      }
      // Ubah paritas tanpa membocorkan warna lingkaran
      state.bits[pos] = 1 - state.bits[pos];
      state.revealed = false;
      renderVennArena();
    } else if (state.level === 2) {
      state.lv2SelectedPos = state.lv2SelectedPos === pos ? null : pos;
      renderVennArena();
    }
  }

  function handlePrimaryAction() {
    if (state.solved) return;

    if (state.level === 1) {
      state.attempts += 1;
      state.revealed = true;
      const ev = evaluateHamming(state.bits);

      if (ev.syndrome === 0) {
        state.solved = true;
        state.score += 100;
        state.benar += 1;
        state.streak += 1;
        state.feedbackTone = 'success';
        state.feedbackMsg = `Benar! Ketiga lingkaran genap (L1=${ev.sum1}, L2=${ev.sum2}, L3=${ev.sum3}), jadi kode ini valid. (+100 poin)`;
      } else {
        state.streak = 0;
        const oddNames = [];
        if (ev.s1) oddNames.push('L1');
        if (ev.s2) oddNames.push('L2');
        if (ev.s4) oddNames.push('L3');
        state.feedbackTone = 'error';
        state.feedbackMsg = `Belum. Lingkaran ${oddNames.join(', ')} masih ganjil. Ubah P1/P2/P4, lalu cek lagi.`;
      }
      renderAll();
    } else if (state.level === 2) {
      if (!state.lv2SelectedPos) return;
      state.attempts += 1;
      state.revealed = true;
      const ev = evaluateHamming(state.bits);
      const trueBin = ev.syndrome.toString(2).padStart(3, '0');

      if (state.lv2SelectedPos === state.lv2ErrorPos) {
        // Benar! Balik bit yang rusak agar codeword kembali valid
        state.bits[state.lv2ErrorPos] = 1 - state.bits[state.lv2ErrorPos];
        state.solved = true;
        state.score += 150;
        state.benar += 1;
        state.streak += 1;
        state.feedbackTone = 'success';
        state.feedbackMsg = `Benar! Syndrome ${trueBin}₂ = posisi ${state.lv2ErrorPos} (${POS_NAMES[state.lv2ErrorPos]}). Bit sudah diperbaiki. (+150 poin)`;
      } else {
        state.streak = 0;
        state.feedbackTone = 'error';
        state.feedbackMsg = `Bukan ${POS_NAMES[state.lv2SelectedPos]}. Lihat lingkaran yang ganjil (merah), lalu coba lagi.`;
      }
      renderAll();
    }
  }

  function handleLevel3Pick(idx) {
    if (state.revealed) return;
    state.attempts += 1;
    state.revealed = true;
    state.lv3PickedIdx = idx;

    const picked = state.lv3Candidates[idx];
    const correct = state.lv3Candidates.find((c) => c.isCorrect);

    if (picked.isCorrect) {
      state.solved = true;
      state.score += 200;
      state.benar += 1;
      state.streak += 1;
      state.feedbackTone = 'success';
      state.feedbackMsg = `Benar! ${picked.label} hanya beda 1 bit dari sinyal rusak. Kode valid lain pasti beda minimal 2 bit. (+200 poin)`;
    } else {
      state.streak = 0;
      state.feedbackTone = 'error';
      state.feedbackMsg = `Salah. ${picked.label} beda ${picked.distance} bit. Jawaban yang benar ${correct.label} (beda 1 bit). Lihat kotak oranye.`;
    }
    renderAll();
  }

  // =======================================================================
  // 8. EVENT LISTENERS
  // =======================================================================
  dom.tabs[0].addEventListener('click', () => switchLevel(0));
  dom.viewMateri.addEventListener('click', (e) => {
    const m = e.target.closest('[data-mat]');
    const g = e.target.closest('[data-go]');
    if (m) {
      state.mat = Number(m.dataset.mat);
      renderAll();
    }
    if (g) switchLevel(Number(g.dataset.go));
  });
  dom.tabs[1].addEventListener('click', () => switchLevel(1));
  dom.tabs[2].addEventListener('click', () => switchLevel(2));
  dom.tabs[3].addEventListener('click', () => switchLevel(3));

  dom.btnNewQuestion.addEventListener('click', () => switchLevel(state.level));
  dom.btnPrimaryAction.addEventListener('click', handlePrimaryAction);
  dom.btnNextRound.addEventListener('click', () => switchLevel(state.level));

  for (let pos = 1; pos <= 7; pos++) {
    dom.nodes[pos].addEventListener('click', () => handleNodeClick(pos));
  }

  ['s4', 's2', 's1'].forEach((k) => {
    dom.scratchBtns[k].addEventListener('click', () => {
      state.scratch[k] = 1 - state.scratch[k];
      renderScratchpad();
    });
  });

  // Mulai dari Materi
  switchLevel(0);
})();
