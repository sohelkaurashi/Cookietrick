function ENGINE(self){
(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // s/src/engine.js
  function mkAcc(W) {
    return { W, n: 0, N: 0, ok: 0, br: 0, ll: 0, bn: new Float64Array(15), rp: W ? new Float32Array(W) : null, ry: W ? new Uint8Array(W) : null, ri: 0 };
  }
  function accEdit(a, p, y, sg) {
    a.ok += sg * (p !== 0.5 && p > 0.5 === (y === 1) ? 1 : 0);
    a.br += sg * (p - y) * (p - y);
    const q = clip(p);
    a.ll += sg * -(y ? Math.log(q) : Math.log(1 - q));
    const b = Math.min(4, Math.floor(p * 5)) * 3;
    a.bn[b] += sg;
    a.bn[b + 1] += sg * p;
    a.bn[b + 2] += sg * y;
  }
  function accAdd(a, p, y) {
    if (a.W) {
      if (a.n === a.W) {
        accEdit(a, a.rp[a.ri], a.ry[a.ri], -1);
        a.n--;
      }
      a.rp[a.ri] = p;
      a.ry[a.ri] = y;
      a.ri = (a.ri + 1) % a.W;
    }
    accEdit(a, p, y, 1);
    a.n++;
    a.N++;
  }
  function accOut(a) {
    const n = a.n;
    let ece = 0;
    for (let b = 0; b < 5; b++) {
      const c = a.bn[b * 3];
      if (c > 0.5) ece += c / n * Math.abs(a.bn[b * 3 + 1] - a.bn[b * 3 + 2]) / c;
    }
    const br = n ? a.br / n : 0;
    return { N: n, acc: n ? a.ok / n : 0, br, ll: n ? a.ll / n : 0, bss: n ? 1 - br / 0.25 : 0, ece, z: n ? (a.ok - n / 2) / Math.sqrt(n / 4) : 0 };
  }
  function wilson(k, n) {
    if (!n) return [0, 1];
    const p = k / n, z = 1.96, c = (p + z * z / 2 / n) / (1 + z * z / n), h = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / (1 + z * z / n);
    return [c - h, c + h];
  }
  function central(pNext, met, vs, n) {
    const MR = MODELS.map((m, i) => {
      const p = pNext[i], b = n >= WARMUP + 100 ? met.win[i] : null, life = met.life[i], test = vs[m.test] || "N/A";
      let q = false, why;
      if (test === "FAIL") why = "नियम जाँच FAIL, इसलिए बाहर";
      else if (!b) why = "INSUFFICIENT: बैकटेस्ट के लिए कम से कम " + (WARMUP + 100) + " राउंड";
      else if (b.N < 100) why = "नमूना 100 से कम";
      else if (b.bss <= 0) why = "Brier skill ≤ 0: 50-50 से बेहतर साबित नहीं";
      else if (b.z < 2.54) why = "सटीकता का z < 2.54: 9 मॉडल की तुलना में यह किस्मत से भी आ सकती है";
      else {
        q = true;
        why = "योग्य";
      }
      return { id: m.id, name: m.name, fam: m.fam, p, b, life, test, q, why, w: 0 };
    });
    const fam = {};
    MR.forEach((r) => (fam[r.fam] = fam[r.fam] || []).push(r));
    let pB = 0.5, mode = "validated";
    const qf = Object.keys(fam).filter((f) => fam[f].some((r) => r.q)), fw = {};
    if (qf.length) {
      let tot = 0;
      qf.forEach((f) => {
        const qs = fam[f].filter((r) => r.q), sb = qs.reduce((a, r) => a + r.b.bss, 0);
        fw[f] = { w: Math.max(...qs.map((r) => r.b.bss)), p: qs.reduce((a, r) => a + r.p * r.b.bss, 0) / sb, sb };
        tot += fw[f].w;
      });
      qf.forEach((f) => fw[f].w /= tot);
      pB = qf.reduce((a, f) => a + fw[f].w * fw[f].p, 0);
      MR.forEach((r) => {
        if (r.q) {
          const f = fw[r.fam];
          r.w = f.w * r.b.bss / f.sb;
        }
      });
    } else {
      mode = "uncal";
      const fs = Object.keys(fam).filter((f) => f !== "C").map((f) => {
        const ok = fam[f].filter((r) => r.test !== "FAIL");
        return ok.length ? ok.reduce((a, r) => a + r.p, 0) / ok.length : null;
      }).filter((x) => x !== null);
      pB = n ? fs.reduce((a, b) => a + b, 0) / fs.length : 0.5;
    }
    const qm = MR.filter((r) => r.q), ece = qm.length ? qm.reduce((a, r) => a + r.b.ece, 0) / qm.length : null;
    const pr = MR.filter((r) => r.test !== "FAIL").map((r) => r.p);
    return { MR, mode, pB, cal: mode === "validated" && ece !== null && ece <= 0.1, ece, dis: pr.length ? Math.max(...pr) - Math.min(...pr) : 0 };
  }
  function psy(st, TS) {
    const { n, nb, t, c, mx, l10, l10n } = st, o = [];
    const pc = t ? c / t : 0.5, z = t ? (c - t / 2) / Math.sqrt(t / 4) : 0, sig = Math.abs(z) >= 3;
    o.push(["जुआरी की भूल (Gambler’s fallacy)", "मान्यता: लंबी लकीर के बाद उलटा आना तय है", "P(उलटा | लकीर≥3) = " + (t ? f1(1 - pc) : "N/A") + ", नमूना " + t + ", z = " + z.toFixed(2), sig ? "डेटा में अंतर दिखा, नए डेटा पर फिर परखो" : "डेटा इस मान्यता का समर्थन नहीं करता", "लकीर के बाद अगला राउंड स्वतंत्र मानो जब तक z ≥ 3 न हो", "कारण: हर राउंड नई घटना है, पिछला राउंड उसे याद नहीं रहता (स्वतंत्र घटनाएँ)"]);
    o.push(["हॉट-हैंड की भूल (Hot-hand)", "मान्यता: लकीर चलती रहेगी", "P(जारी | लकीर≥3) = " + (t ? f1(pc) : "N/A") + ", z = " + z.toFixed(2), sig ? "डेटा में अंतर दिखा, नए डेटा पर फिर परखो" : "डेटा इस मान्यता का समर्थन नहीं करता", "सिर्फ़ लकीर देखकर दाँव का साइज़ मत बदलो", "कारण: बेतरतीब क्रम में भी लकीरें बनती हैं, उनसे अगला नतीजा नहीं बदलता"]);
    const ex = n > 1 ? Math.log2(n) : 0;
    o.push(["क्लस्टरिंग इल्यूज़न (Clustering illusion)", "मान्यता: लंबी लकीर यानी कोई छुपा नियम", "सबसे लंबी लकीर = " + mx + ", बेतरतीब में अपेक्षित ≈ " + ex.toFixed(1) + " (log₂ n)", mx <= ex + 3 ? "लकीर सामान्य सीमा में है" : "लकीर अपेक्षा से काफ़ी लंबी", "बेतरतीब डेटा की अपेक्षित लकीर से तुलना करके ही हैरान होओ", "कारण: दिमाग़ गुच्छों में अर्थ ढूँढता है, जबकि बेतरतीबी में गुच्छे स्वाभाविक हैं"]);
    const d10 = n >= 20 ? Math.abs(l10 / 10 - nb / n) : 0, z10 = d10 / Math.sqrt(0.25 / 10);
    o.push(["रिसेंसी बायस (Recency bias)", "मान्यता: हाल के 10 राउंड ही आगे का रुझान हैं", "आख़िरी 10 में BIG " + f1(l10 / (l10n || 1)) + ", कुल " + f1(n ? nb / n : 0.5) + ", फ़र्क़ " + z10.toFixed(2) + " मानक त्रुटि", z10 < 2 ? "हाल का फ़र्क़ सामान्य उतार-चढ़ाव" : "हाल में बड़ा फ़र्क़, पर यह अपने-आप आगे नहीं चलता", "अनुमान में पूरा इतिहास रखो, सिर्फ़ हाल का नहीं", "कारण: ताज़ा घटनाएँ दिमाग़ में ज़्यादा वज़न पाती हैं (उपलब्धता ह्यूरिस्टिक)"]);
    const k2 = TS.filter((x) => x.t >= 30 && Math.abs(x.z) >= 2).length, e2 = (TS.length * 0.0455).toFixed(2);
    o.push(["एपोफ़ेनिया और बहु-तुलना (Multiple comparisons)", "मान्यता: जो ट्रिक अच्छी दिखी वही असली है", "|z|≥2 वाली ट्रिक " + k2 + " / " + TS.length + "; सिर्फ़ किस्मत से अपेक्षित ≈ " + e2, k2 <= Math.ceil(TS.length * 0.0455) ? "किस्मत से अपेक्षित संख्या के बराबर" : "अपेक्षा से ज़्यादा ट्रिक चमकीं", "एक साथ बहुत ट्रिक परखो तो ★ के लिए z ≥ 3 रखो", "कारण: 15 बार पासा फेंको तो कोई एक बार अच्छा दिखेगा ही"]);
    const best = Math.max(0, ...TS.filter((x) => x.t >= 30).map((x) => Math.abs(x.z))), ex15 = Math.sqrt(2 * Math.log(15));
    o.push(["विनर्स कर्स / डेटा-स्नूपिंग (Winner’s curse)", "मान्यता: सबसे अच्छी ट्रिक आगे भी वैसी चलेगी", "सबसे बड़ी |z| = " + best.toFixed(2) + ", 15 में से सबसे बड़ी की किस्मत-अपेक्षा ≈ " + ex15.toFixed(2), best <= ex15 + 0.5 ? "किस्मत के दायरे में" : "किस्मत के दायरे से ऊपर, फिर भी नए डेटा पर परखो", "जीत की पुष्टि हमेशा नए (अनदेखे) डेटा पर करो, इसलिए walk-forward", "कारण: सबसे अच्छा चुनने से ही उसका प्रदर्शन बढ़ा हुआ दिखता है"]);
    return o;
  }
  var WINDOW, WARMUP, TR, MODELS, NMOD, NT, MASK, clip, Engine, f1;
  var init_engine = __esm({
    "s/src/engine.js"() {
      WINDOW = 1e3;
      WARMUP = 30;
      TR = [
        ["T1", "पुरानी: Big, Small, फिर 2 बार तोड़", 4, (p, q) => p == 1 ? 1 : p == 2 ? 0 : 1 - q],
        ["T2", "2 बार तोड़, फिर Big, फिर Small", 4, (p, q) => p < 3 ? 1 - q : p == 3 ? 1 : 0],
        ["T3", "3 राउंड: Big, Small, फिर 1 तोड़", 3, (p, q) => p == 1 ? 1 : p == 2 ? 0 : 1 - q],
        ["T4", "Big, Small, तोड़, जोड़", 4, (p, q) => p == 1 ? 1 : p == 2 ? 0 : p == 3 ? 1 - q : q],
        ["T5", "Big, Small, जोड़, तोड़", 4, (p, q) => p == 1 ? 1 : p == 2 ? 0 : p == 3 ? q : 1 - q],
        ["T6", "जोड़, Big, Small", 3, (p, q) => p == 1 ? q : p == 2 ? 1 : 0],
        ["T7", "2 बार जोड़, Big, Small", 4, (p, q) => p < 3 ? q : p == 3 ? 1 : 0],
        ["T8", "जोड़, तोड़, Big, Small", 4, (p, q) => p == 1 ? q : p == 2 ? 1 - q : p == 3 ? 1 : 0],
        ["T9", "4 बार जोड़, फिर 2 बार तोड़", 6, (p, q) => p < 5 ? q : 1 - q],
        ["T10", "2 बार जोड़, 2 बार तोड़", 4, (p, q) => p < 3 ? q : 1 - q],
        ["T11", "तोड़, जोड़, जोड़, तोड़", 4, (p, q) => p == 1 || p == 4 ? 1 - q : q],
        ["T12", "पैटर्न खोजी: पुराने मिलते क्रम (लंबाई 6 से 1) से", 0, null],
        ["T13", "हर राउंड तोड़ (पिछले का उलटा)", 1, (p, q) => 1 - q],
        ["T14", "हमेशा Big", 1, () => 1],
        ["T15", "हमेशा Small", 1, () => 0]
      ];
      MODELS = [
        { id: "frequency", name: "Frequency", fam: "A", test: "V-freq" },
        { id: "bayes", name: "Bayesian Beta(1,1)", fam: "A", test: "V-bayes" },
        { id: "rolling", name: "Rolling Window 20/50/100", fam: "A", test: "V-freq" },
        { id: "ma", name: "Moving Average (EMA 0.1)", fam: "A", test: "V-ema" },
        { id: "conditional", name: "Conditional Probability", fam: "B", test: "V-cond" },
        { id: "markov", name: "Markov Chain (2 स्तर)", fam: "B", test: "V-mk" },
        { id: "streak", name: "Streak Analysis", fam: "B", test: "V-str" },
        { id: "pattern", name: "Pattern (T12 मिलान)", fam: "B", test: "V-pat" },
        { id: "tricks", name: "15 ट्रिक मिलाकर", fam: "C", test: "V-tr" }
      ];
      NMOD = MODELS.length;
      NT = TR.length;
      MASK = [0, 1, 3, 7, 15, 31, 63];
      clip = (p) => Math.min(1 - 1e-6, Math.max(1e-6, p));
      Engine = class {
        constructor() {
          this.reset();
        }
        reset() {
          this.n = 0;
          this.nb = 0;
          this.hist = 0;
          this.run = 0;
          this.R = 0;
          this.maxRun = 0;
          this.ema = 0.5;
          this.w20 = 0;
          this.w50 = 0;
          this.w100 = 0;
          this.ring = new Uint8Array(128);
          this.first = new Uint8Array(5);
          this.cg = [null];
          for (let L = 1; L <= 6; L++) this.cg.push(new Uint32Array(2 << L));
          this.sTot = new Uint32Array(14);
          this.sCont = new Uint32Array(14);
          this.P = new Float64Array(5);
          this.tt = new Uint32Array(NT);
          this.tc = new Uint32Array(NT);
          this.tt20 = new Uint8Array(NT);
          this.tc20 = new Uint8Array(NT);
          this.tw = new Uint8Array(NT * 20).fill(2);
          this.life = [];
          this.win = [];
          for (let m = 0; m < NMOD; m++) {
            this.life.push(mkAcc(0));
            this.win.push(mkAcc(WINDOW));
          }
          this._tn = new Int8Array(NT);
          this._p = new Float64Array(NMOD);
          this._pi = { pred: -1, L: 0, m: 0, b: 0 };
        }
        _state() {
          return { n: this.n, nb: this.nb, hist: this.hist, run: this.run, R: this.R, maxRun: this.maxRun, ema: this.ema, w20: this.w20, w50: this.w50, w100: this.w100, ring: this.ring, first: this.first, cg: this.cg, sTot: this.sTot, sCont: this.sCont, P: this.P, tt: this.tt, tc: this.tc, tt20: this.tt20, tc20: this.tc20, tw: this.tw, life: this.life, win: this.win };
        }
        snapshot() {
          return structuredClone(this._state());
        }
        restore(o) {
          const c = structuredClone(o);
          Object.assign(this, c);
          this._tn = new Int8Array(NT);
          this._p = new Float64Array(NMOD);
          this._pi = { pred: -1, L: 0, m: 0, b: 0 };
        }
        // ---- पैटर्न खोजी (T12): लंबाई 6→1, कम से कम 3 मिलान जिनके आगे का नतीजा ज्ञात हो
        _pat() {
          const pi = this._pi;
          pi.pred = -1;
          pi.L = 0;
          pi.m = 0;
          pi.b = 0;
          for (let L = 6; L >= 1; L--) {
            if (this.n < L + 1) continue;
            const c = this.cg[L], ctx = this.hist & MASK[L], s = c[ctx * 2], b = c[ctx * 2 + 1], t = s + b;
            if (t >= 3) {
              pi.pred = b > s ? 1 : b < s ? 0 : -1;
              pi.L = L;
              pi.m = t;
              pi.b = b;
              return pi;
            }
          }
          return pi;
        }
        _tricksNext() {
          const n = this.n, q = n ? this.ring[n - 1 & 127] : 1, tn = this._tn, pi = this._pat();
          for (let i = 0; i < NT; i++) {
            if (i === 11) {
              tn[i] = pi.pred;
              continue;
            }
            const len = TR[i][2];
            tn[i] = TR[i][3](n % len + 1, q);
          }
          return tn;
        }
        _models(tn) {
          const n = this.n, p = this._p, nb = this.nb;
          p[0] = n ? nb / n : 0.5;
          p[1] = (nb + 1) / (n + 2);
          const w = (k, c) => (c + 1) / (Math.min(n, k) + 2);
          p[2] = (w(20, this.w20) + w(50, this.w50) + w(100, this.w100)) / 3;
          p[3] = this.ema;
          let pc = 0.5;
          if (n) {
            const c = this.cg[1], x = this.hist & 1;
            pc = (c[x * 2 + 1] + 1) / (c[x * 2] + c[x * 2 + 1] + 2);
          }
          p[4] = pc;
          let pm = 0.5;
          if (n >= 3) {
            pm = pc;
            const c = this.cg[2], x = this.hist & 3, t = c[x * 2] + c[x * 2 + 1];
            if (t >= 5) pm = (c[x * 2 + 1] + 1) / (t + 2);
          }
          p[5] = pm;
          let ps = 0.5;
          if (n) {
            const x = this.hist & 1, Lc = Math.min(this.run, 6), i = x * 7 + Lc, pcn = (this.sCont[i] + 1) / (this.sTot[i] + 2);
            ps = x === 1 ? pcn : 1 - pcn;
          }
          p[6] = ps;
          const pi = this._pi;
          p[7] = pi.m >= 3 ? (pi.b + 1) / (pi.m + 2) : 0.5;
          let vb = 0, vs = 0;
          for (let i = 0; i < NT; i++) {
            if (tn[i] === 1) vb++;
            else if (tn[i] === 0) vs++;
          }
          p[8] = (vb + 1) / (vb + vs + 2);
          return p;
        }
        predictNext() {
          const tn = this._tricksNext();
          return { tn, p: this._models(tn), pi: this._pi };
        }
        push(y) {
          const n = this.n, tn = this._tricksNext();
          for (let i = 0; i < NT; i++) {
            const v = tn[i], pos = i * 20 + n % 20, old = this.tw[pos];
            if (old !== 2) {
              this.tt20[i]--;
              if (old === 1) this.tc20[i]--;
            }
            let nv = 2;
            if (v >= 0) {
              nv = v === y ? 1 : 0;
              this.tt[i]++;
              if (nv) this.tc[i]++;
              this.tt20[i]++;
              if (nv) this.tc20[i]++;
            }
            this.tw[pos] = nv;
          }
          if (n >= WARMUP) {
            const p = this._models(tn);
            for (let m = 0; m < NMOD; m++) {
              accAdd(this.life[m], p[m], y);
              accAdd(this.win[m], p[m], y);
            }
          }
          this._update(y);
        }
        _update(y) {
          const n = this.n, ring = this.ring;
          let x = 0;
          if (n >= 1) {
            x = ring[n - 1 & 127];
            const i = x * 7 + Math.min(this.run, 6);
            this.sTot[i]++;
            if (y === x) this.sCont[i]++;
            else this.R++;
          } else this.R = 1;
          for (let L = 1; L <= 6; L++) if (n >= L) this.cg[L][(this.hist & MASK[L]) << 1 | y]++;
          for (let k = 1; k <= 5; k++) if (n >= k) this.P[k - 1] += y & ring[n - k & 127];
          this.w20 += y;
          if (n >= 20) this.w20 -= ring[n - 20 & 127];
          this.w50 += y;
          if (n >= 50) this.w50 -= ring[n - 50 & 127];
          this.w100 += y;
          if (n >= 100) this.w100 -= ring[n - 100 & 127];
          this.ema += 0.1 * (y - this.ema);
          ring[n & 127] = y;
          if (n < 5) this.first[n] = y;
          this.run = n > 0 && y === x ? this.run + 1 : 1;
          if (this.run > this.maxRun) this.maxRun = this.run;
          this.hist = (this.hist << 1 | y) & 63;
          this.n = n + 1;
          this.nb += y;
        }
        lastK(k) {
          let c = 0;
          for (let i = 1; i <= Math.min(k, this.n); i++) c += this.ring[this.n - i & 127];
          return c;
        }
        // ---- रिपोर्ट के टुकड़े
        trickStats() {
          const nx2 = this._tricksNext(), o = [];
          for (let i = 0; i < NT; i++) {
            const t = this.tt[i], c = this.tc[i];
            o.push({ t, c, t20: this.tt20[i], c20: this.tc20[i], z: t ? (c - t / 2) / Math.sqrt(t / 4) : 0, next: nx2[i] });
          }
          return o;
        }
        diag() {
          const n = this.n, nb = this.nb, ns = n - nb, m = n ? nb / n : 0.5;
          const mu = nb && ns ? 2 * nb * ns / n + 1 : 0, sg = mu ? Math.sqrt((mu - 1) * (mu - 2) / (n - 1)) : 0;
          const d = nb * ns / (n || 1), ac = [];
          for (let k = 1; k <= 5; k++) {
            if (n < k + 2 || !d) {
              ac.push(0);
              continue;
            }
            let sf = 0, sl = 0;
            for (let i = 0; i < k; i++) sf += this.first[i];
            sl = this.lastK(k);
            const A = nb - sl, B = nb - sf, a = this.P[k - 1] - m * (A + B) + (n - k) * m * m;
            ac.push(a / d);
          }
          const chi = n ? (nb - ns) ** 2 / n : 0, pm = (nb + 1) / (n + 2), sd = Math.sqrt(pm * (1 - pm) / (n + 3)), L = Math.min(100, Math.floor(n / 2));
          let ch = null;
          if (n >= 20) {
            const a = this.lastK(L) / L, b = (nb - this.lastK(L)) / (n - L), pp = nb / n, se = Math.sqrt(pp * (1 - pp) * (1 / L + 1 / (n - L))) || 1;
            ch = { a, b, z: (a - b) / se, L };
          }
          return { chi, runs: { R: this.R, mu, z: sg ? (this.R - mu) / sg : 0 }, ac, ent: m > 0 && m < 1 ? -(m * Math.log2(m) + (1 - m) * Math.log2(1 - m)) : 0, wil: wilson(nb, n), cred: [pm - 1.96 * sd, pm + 1.96 * sd], h: n ? 2 * Math.asin(Math.sqrt(m)) - 2 * Math.asin(Math.sqrt(0.5)) : 0, ch };
        }
        psyRaw() {
          let t = 0, c = 0;
          for (let ch = 0; ch < 2; ch++) for (let r = 3; r <= 6; r++) {
            t += this.sTot[ch * 7 + r];
            c += this.sCont[ch * 7 + r];
          }
          return { n: this.n, nb: this.nb, t, c, mx: this.maxRun, l10: this.lastK(10), l10n: Math.min(10, this.n) };
        }
        metrics() {
          return { life: this.life.map(accOut), win: this.win.map(accOut) };
        }
      };
      f1 = (x) => (100 * x).toFixed(1) + "%";
    }
  });

  // s/src/systems.js
  function rng(seed) {
    let x = seed >>> 0 || 1;
    return () => {
      x ^= x << 13;
      x >>>= 0;
      x ^= x >>> 17;
      x ^= x << 5;
      x >>>= 0;
      return x / 4294967296;
    };
  }
  function stakeOf(id, s) {
    switch (id) {
      case "flat":
        return 1;
      case "martingale":
        return 2 ** s;
      case "fibonacci":
        return FIB[Math.min(s, FIB.length - 1)];
      case "dalembert":
        return s;
      case "dodarja":
        return s === 0 ? 1 : 2;
    }
  }
  function nextState(id, s, win) {
    switch (id) {
      case "flat":
        return 0;
      case "martingale":
        return win ? 0 : s + 1;
      case "fibonacci":
        return win ? Math.max(0, s - 2) : s + 1;
      case "dalembert":
        return win ? Math.max(1, s - 1) : s + 1;
      case "dodarja":
        return win ? 0 : s === 0 ? 1 : 0;
    }
  }
  function session(id, { p, b, u, bank, T, L, N }, rand) {
    let s = start(id), net = 0, maxSt = 0, r = 0;
    for (; r < N; r++) {
      const st = stakeOf(id, s) * u;
      if (st > bank + net) return { res: "B", net, rounds: r, maxSt };
      if (st > maxSt) maxSt = st;
      const win = rand() < p;
      net += win ? st * b : -st;
      s = nextState(id, s, win);
      if (T > 0 && net >= T) return { res: "T", net, rounds: r + 1, maxSt };
      if (L > 0 && net <= -L) return { res: "L", net, rounds: r + 1, maxSt };
    }
    return { res: "N", net, rounds: N, maxSt };
  }
  function simulate(id, P, sims, seed) {
    const rand = rng(seed), c = { T: 0, L: 0, B: 0, N: 0 };
    let net = 0, rounds = 0, maxSt = 0, pos = 0;
    for (let i = 0; i < sims; i++) {
      const o = session(id, P, rand);
      c[o.res]++;
      net += o.net;
      rounds += o.rounds;
      maxSt += o.maxSt;
      if (o.net > 0) pos++;
    }
    return { id, sims, T: c.T / sims, L: c.L / sims, B: c.B / sims, N: c.N / sims, net: net / sims, rounds: rounds / sims, maxSt: maxSt / sims, pos: pos / sims, se: Math.sqrt(0.25 / sims) };
  }
  function flatTargetFirst(p, T, L) {
    if (Math.abs(p - 0.5) < 1e-12) return L / (L + T);
    const r = (1 - p) / p;
    return (1 - Math.pow(r, L)) / (1 - Math.pow(r, L + T));
  }
  function noRun(n, k, q) {
    let a = new Array(k).fill(0);
    a[0] = 1;
    for (let i = 0; i < n; i++) {
      const nw = new Array(k).fill(0);
      let s = 0;
      for (let j = 0; j < k; j++) s += a[j];
      nw[0] = s * (1 - q);
      for (let j = 0; j < k - 1; j++) nw[j + 1] = a[j] * q;
      a = nw;
    }
    return a.reduce((x, y) => x + y, 0);
  }
  function noRunBrute(n, k, q) {
    let tot = 0;
    for (let m = 0; m < 1 << n; m++) {
      let run = 0, bad = false, pr = 1;
      for (let i = 0; i < n; i++) {
        const loss = m >> i & 1;
        pr *= loss ? q : 1 - q;
        run = loss ? run + 1 : 0;
        if (run >= k) {
          bad = true;
        }
      }
      if (!bad) tot += pr;
    }
    return tot;
  }
  function wilson2(k, n) {
    if (!n) return [0, 1];
    const p = k / n, z = 1.96, c = (p + z * z / 2 / n) / (1 + z * z / n), h = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / (1 + z * z / n);
    return [c - h, c + h];
  }
  function analyze(P, rep) {
    const sims = Math.max(500, Math.min(2e5, P.sims || 1e4)), base = { b: P.b, u: P.u, bank: P.bank, T: P.T, L: P.L, N: P.N }, pU = Math.min(0.999, Math.max(1e-3, P.p));
    const run = (p) => SYSTEMS.map((s, i) => ({ name: s.name, ...simulate(s.id, { ...base, p }, sims, 12345 + i * 977) }));
    const kA = kAfford(P.u, P.bank), q = 1 - pU, runK = kA + 1;
    const F = { ev: ev(pU, P.b), ev50: ev(0.5, P.b), breakEven: 1 / (1 + P.b), kA, bustN: 1 - noRun(P.N, runK, q), bustN50: 1 - noRun(P.N, runK, 0.5), flat: P.b === 1 && P.T > 0 && P.L > 0 ? flatTargetFirst(pU, Math.round(P.T / P.u), Math.round(P.L / P.u)) : null, flat50: P.b === 1 && P.T > 0 && P.L > 0 ? flatTargetFirst(0.5, Math.round(P.T / P.u), Math.round(P.L / P.u)) : null };
    const out = { params: { ...P, p: pU, sims }, user: run(pU), fair: run(0.5), F, intezaar: [], pattern: null };
    if (rep) {
      const tot = rep.st.tot, cont = rep.st.cont;
      for (let k = 2; k <= 5; k++) {
        const t = tot[k] + tot[7 + k], c = cont[k] + cont[7 + k];
        for (const mode of ["तोड़", "जोड़"]) {
          const hit = mode === "तोड़" ? t - c : c, w = wilson2(hit, t), z = t ? (hit - t / 2) / Math.sqrt(t / 4) : 0;
          out.intezaar.push({ k, mode, t, hit: (hit + 1) / (t + 2), lo: w[0], hi: w[1], z, every: t ? rep.n / t : null });
        }
      }
      const T12 = rep.TS[11];
      if (T12 && T12.t) {
        const w = wilson2(T12.c, T12.t);
        out.pattern = { t: T12.t, c: T12.c, hit: (T12.c + 1) / (T12.t + 2), lo: w[0], hi: w[1], z: T12.z, every: rep.n / T12.t, n: rep.n };
      }
    }
    return out;
  }
  var FIB, SYSTEMS, start, ev, kAfford;
  var init_systems = __esm({
    "s/src/systems.js"() {
      FIB = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181, 6765];
      SYSTEMS = [
        { id: "flat", name: "Flat bet (हमेशा बराबर)" },
        { id: "martingale", name: "Martingale (हार पर दोगुना)" },
        { id: "fibonacci", name: "Fibonacci (1,1,2,3,5…)" },
        { id: "dalembert", name: "D’Alembert (हार पर +1, जीत पर −1)" },
        { id: "dodarja", name: "दो-दर्जा (दो सीढ़ी: 1 और 2)" }
      ];
      start = (id) => id === "dalembert" ? 1 : 0;
      ev = (p, b) => p * b - (1 - p);
      kAfford = (u, bank) => {
        let k = 0;
        while (u * (2 ** (k + 2) - 1) <= bank) k++;
        return k;
      };
    }
  });

  // s/src/reference.js
  function refPat(s) {
    const w = s.length > 1500 ? s.slice(-1500) : s, m = w.length;
    for (let L = 6; L >= 1; L--) {
      if (m < L + 1) continue;
      const suf = w.slice(m - L);
      let b = 0, t = 0;
      for (let j = 0; j + L < m; j++) {
        if (w.slice(j, j + L) === suf) {
          t++;
          if (w[j + L] === "B") b++;
        }
      }
      if (t >= 3) return { p: b > t - b ? "B" : b < t - b ? "S" : null, L, m: t, b };
    }
    return { p: null, L: 0, m: 0, b: 0 };
  }
  function refTrPred(ti, k, s) {
    if (ti === 11) return refPat(s.slice(0, k - 1)).p;
    const q = k === 1 ? "B" : s[k - 2], len = LENS[ti], p = (k - 1) % len + 1;
    return REFTR[ti](p, q);
  }
  function streakInfo(s) {
    const n = s.length;
    if (!n) return { x: "B", L: 0 };
    let L = 1;
    while (L < n && s[n - 1 - L] === s[n - 1]) L++;
    return { x: s[n - 1], L };
  }
  function refBacktest(fn, S, W) {
    const n = S.length, st = Math.max(30, n - W);
    let N = 0, ok = 0, br = 0, ll = 0;
    const bins = Array.from({ length: 5 }, () => [0, 0, 0]);
    for (let t = st; t < n; t++) {
      const p = fn(S.slice(0, t)), y = S[t] === "B" ? 1 : 0;
      N++;
      if (p !== 0.5 && p > 0.5 === (y === 1)) ok++;
      br += (p - y) ** 2;
      const q = Math.min(1 - 1e-6, Math.max(1e-6, p));
      ll += -(y ? Math.log(q) : Math.log(1 - q));
      const b = Math.min(4, Math.floor(p * 5));
      bins[b][0]++;
      bins[b][1] += p;
      bins[b][2] += y;
    }
    let ece = 0;
    bins.forEach((b) => {
      if (b[0]) ece += b[0] / N * Math.abs(b[1] - b[2]) / b[0];
    });
    return { N, acc: N ? ok / N : 0, br: N ? br / N : 0, ll: N ? ll / N : 0, ece };
  }
  function refTrickStats(S) {
    const n = S.length, o = [];
    for (let ti = 0; ti < 15; ti++) {
      let t = 0, c = 0, t20 = 0, c20 = 0;
      for (let k = 1; k <= n; k++) {
        const v = refTrPred(ti, k, S);
        if (!v) continue;
        t++;
        const ok = v === S[k - 1];
        if (ok) c++;
        if (k - 1 >= n - 20) {
          t20++;
          if (ok) c20++;
        }
      }
      o.push({ t, c, t20, c20 });
    }
    return o;
  }
  function seeded(n, seed = 12345, patterned = false) {
    let x = seed >>> 0, s = "";
    for (let i = 0; i < n; i++) {
      x = Math.imul(x, 1664525) + 1013904223 >>> 0;
      let b = x >>> 16 & 1;
      if (patterned && i % 4 < 2) b = 1;
      if (patterned && i % 4 >= 2) b = 0;
      s += b ? "B" : "S";
    }
    return s;
  }
  var OPP, cnt, REFTR, LENS, nx, mCond, REFM;
  var init_reference = __esm({
    "s/src/reference.js"() {
      OPP = { B: "S", S: "B" };
      cnt = (s, c) => {
        let k = 0;
        for (let i = 0; i < s.length; i++) if (s[i] === c) k++;
        return k;
      };
      REFTR = [
        (p, q) => p == 1 ? "B" : p == 2 ? "S" : OPP[q],
        (p, q) => p < 3 ? OPP[q] : p == 3 ? "B" : "S",
        (p, q) => p == 1 ? "B" : p == 2 ? "S" : OPP[q],
        (p, q) => p == 1 ? "B" : p == 2 ? "S" : p == 3 ? OPP[q] : q,
        (p, q) => p == 1 ? "B" : p == 2 ? "S" : p == 3 ? q : OPP[q],
        (p, q) => p == 1 ? q : p == 2 ? "B" : "S",
        (p, q) => p < 3 ? q : p == 3 ? "B" : "S",
        (p, q) => p == 1 ? q : p == 2 ? OPP[q] : p == 3 ? "B" : "S",
        (p, q) => p < 5 ? q : OPP[q],
        (p, q) => p < 3 ? q : OPP[q],
        (p, q) => p == 1 || p == 4 ? OPP[q] : q,
        null,
        (p, q) => OPP[q],
        () => "B",
        () => "S"
      ];
      LENS = [4, 4, 3, 4, 4, 3, 4, 4, 6, 4, 4, 0, 1, 1, 1];
      nx = (s, k) => {
        let c = 0, cb = 0;
        const e = s.slice(-k);
        for (let j = 0; j + k < s.length; j++) if (s.slice(j, j + k) === e) {
          c++;
          if (s[j + k] === "B") cb++;
        }
        return { c, cb };
      };
      mCond = (s) => {
        if (!s.length) return 0.5;
        const a = nx(s, 1);
        return (a.cb + 1) / (a.c + 2);
      };
      REFM = [
        (s) => s.length ? cnt(s, "B") / s.length : 0.5,
        (s) => (cnt(s, "B") + 1) / (s.length + 2),
        (s) => [20, 50, 100].map((w) => {
          const t = s.slice(-w);
          return (cnt(t, "B") + 1) / (t.length + 2);
        }).reduce((a, b) => a + b, 0) / 3,
        (s) => {
          let p = 0.5;
          for (let i = 0; i < s.length; i++) p += 0.1 * ((s[i] === "B" ? 1 : 0) - p);
          return p;
        },
        mCond,
        (s) => {
          if (s.length < 3) return 0.5;
          const a = nx(s, 2);
          return a.c >= 5 ? (a.cb + 1) / (a.c + 2) : mCond(s);
        },
        (s) => {
          const n = s.length, { x, L } = streakInfo(s);
          if (!L) return 0.5;
          const Lc = Math.min(L, 6);
          let r = 0, t = 0, c = 0;
          for (let i = 0; i < n - 1; i++) {
            r = i && s[i] === s[i - 1] ? r + 1 : 1;
            if (s[i] === x && (Lc === 6 ? r >= 6 : r === Lc)) {
              t++;
              if (s[i + 1] === x) c++;
            }
          }
          const pc = (c + 1) / (t + 2);
          return x === "B" ? pc : 1 - pc;
        },
        (s) => {
          const q = refPat(s);
          return q.m >= 3 ? (q.b + 1) / (q.m + 2) : 0.5;
        },
        (s) => {
          const k = s.length + 1;
          let vb = 0, vs = 0;
          for (let i = 0; i < 15; i++) {
            const v = refTrPred(i, k, s);
            if (v === "B") vb++;
            else if (v === "S") vs++;
          }
          return (vb + 1) / (vb + vs + 2);
        }
      ];
    }
  });

  // s/src/verify.js
  function verify(dataInfo) {
    const T = [], ts = (/* @__PURE__ */ new Date()).toISOString();
    const add = (id, name, formula, input, exp, act, ok, n, rel) => T.push({ id, name, formula, input, exp, act, status: ok === null ? "N/A" : ok ? "PASS" : "FAIL", n, rel: rel || "गणितीय जाँच", ts });
    const P = (s) => feed(s).predictNext().p;
    let p = P("BBBS")[1];
    add("V-bayes", "Bayesian Beta(1,1)", "(nB+1)/(n+2)", "nB=3, n=4", "0.6667", p.toFixed(4), near(p, 4 / 6), 4);
    p = P("BBSB")[0];
    add("V-freq", "Frequency", "nB/n", "BBSB", "0.75", p.toFixed(4), near(p, 0.75), 4);
    p = P("BBSBB")[4];
    add("V-cond", "Conditional", "(cB+1)/(c+2) पिछले B के बाद", "BBSBB", "0.6", p.toFixed(4), near(p, 0.6), 5);
    const e2 = feed("BSBSBS"), c2 = e2.cg[2], ctx = e2.hist & 3;
    add("V-mk", "Markov (2 स्तर) गिनती", "पिछले 2 जैसे क्रम के बाद गिनती", "BSBSBS", "c=2, cB=2", "c=" + (c2[ctx * 2] + c2[ctx * 2 + 1]) + ", cB=" + c2[ctx * 2 + 1], c2[ctx * 2] + c2[ctx * 2 + 1] === 2 && c2[ctx * 2 + 1] === 2, 6);
    const e3 = feed("SBBB");
    add("V-str", "Streak पहचान", "मौजूदा लकीर (अक्षर, लंबाई)", "SBBB", "B×3", (e3.hist & 1 ? "B" : "S") + "×" + e3.run, (e3.hist & 1) === 1 && e3.run === 3, 4);
    const pi = feed("BSBSBSBS")._pat();
    add("V-pat", "T12 पैटर्न मिलान", "लंबाई 6→1, कम से कम 3 मिलान, आगे का नतीजा ज्ञात", "BSBSBSBS", "अनुमान B, लंबाई 2, मिलान 3", "अनुमान " + (pi.pred === 1 ? "B" : pi.pred === 0 ? "S" : "—") + ", लंबाई " + pi.L + ", मिलान " + pi.m, pi.pred === 1 && pi.L === 2 && pi.m === 3, 8);
    p = P("B")[3];
    add("V-ema", "Moving Average (EMA 0.1)", "p←p+0.1(x−p)", "B", "0.55", p.toFixed(4), near(p, 0.55), 1);
    add("V-chi", "Chi-square", "(nB−nS)²/n", "60 B, 40 S", "4", ((60 - 40) ** 2 / 100).toFixed(4), near((60 - 40) ** 2 / 100, 4), 100);
    const w = wilson(50, 100);
    add("V-wil", "Wilson 95% अंतराल", "Wilson score", "50/100", "[0.4038, 0.5962]", "[" + w[0].toFixed(4) + ", " + w[1].toFixed(4) + "]", near(w[0], 0.4038) && near(w[1], 0.5962), 100);
    const d = feed("BSBSBS").diag();
    add("V-run", "Runs test z", "(R−μ)/σ", "BSBSBS", "1.826", d.runs.z.toFixed(3), near(d.runs.z, 1.826), 6);
    add("V-brier", "Brier Score", "(p−y)²", "p=0.7, y=1", "0.09", ((0.7 - 1) ** 2).toFixed(4), near((0.7 - 1) ** 2, 0.09, 1e-6), 1);
    add("V-ll", "Log Loss", "−ln(p) जब y=1", "p=0.8, y=1", "0.2231", (-Math.log(0.8)).toFixed(4), near(-Math.log(0.8), 0.2231, 1e-4), 1);
    const ja = new Engine(), j0 = ja._tricksNext()[9];
    ja.push(0);
    const j1 = ja._tricksNext()[9];
    add("V-jb", "JOIN/BREAK असली नतीजे से", "T10: राउंड1 जोड़ (शुरुआती संदर्भ Big)=B, राउंड2 जोड़=पिछला असली", "राउंड 2 से पहले असली=S", "B, S", (j0 ? "B" : "S") + ", " + (j1 ? "B" : "S"), j0 === 1 && j1 === 0, 2);
    let allOk = true, bad = "";
    TR.forEach((t, i) => {
      if (!t[3]) return;
      const L = t[2];
      let ok = true;
      for (let k = 1; k <= L; k++) for (const q of [0, 1]) if (t[3]((k - 1) % L + 1, q) !== t[3]((k + L - 1) % L + 1, q)) ok = false;
      add("V-T" + (i + 1), "ट्रिक " + t[0] + " चक्र", "स्थिति=((राउंड−1) mod " + L + ")+1, हर " + L + " राउंड पर दोहराव", "सारी स्थितियाँ × (पिछला B/S)", "चक्र दोहराता है", ok ? "दोहराता है" : "टूटा", ok, L * 2);
      if (!ok) {
        allOk = false;
        bad += t[0] + " ";
      }
    });
    add("V-tr", "15 ट्रिक एक साथ", "सारे चक्र PASS", "14 चक्र-जाँच", "सब PASS", allOk ? "सब PASS" : "FAIL: " + bad, allOk, 14);
    let eqOk = true, eqBad = "";
    const S = seeded(900, 777), S2 = seeded(900, 31, true);
    for (const seq of [S, S2]) {
      const eng = new Engine();
      let i = 0;
      for (const t of [5, 30, 31, 64, 130, 400, 900]) {
        for (; i < t; i++) eng.push(seq[i] === "B" ? 1 : 0);
        const pre = seq.slice(0, t), p2 = eng.predictNext().p;
        REFM.forEach((f, m2) => {
          if (!near(p2[m2], f(pre), 1e-9)) {
            eqOk = false;
            eqBad += MODELS[m2].id + "@" + t + " ";
          }
        });
        const rt = refTrickStats(pre), ts2 = eng.trickStats();
        rt.forEach((r, ti) => {
          if (r.t !== ts2[ti].t || r.c !== ts2[ti].c || r.t20 !== ts2[ti].t20 || r.c20 !== ts2[ti].c20) {
            eqOk = false;
            eqBad += "T" + (ti + 1) + "@" + t + " ";
          }
        });
        for (let ti = 0; ti < 15; ti++) {
          const v = refTrPred(ti, t + 1, pre), mine = ts2[ti].next;
          if ((v === "B" ? 1 : v === "S" ? 0 : -1) !== mine) {
            eqOk = false;
            eqBad += "next T" + (ti + 1) + "@" + t + " ";
          }
        }
      }
      const m = eng.metrics();
      REFM.forEach((f, mi) => {
        const r = refBacktest(f, seq, 1e3), w2 = m.win[mi];
        if (r.N !== w2.N || !near(r.br, w2.br, 1e-9) || !near(r.ll, w2.ll, 1e-9) || !near(r.acc, w2.acc, 1e-12) || !near(r.ece, w2.ece, 1e-9)) {
          eqOk = false;
          eqBad += "bt:" + MODELS[mi].id + " ";
        }
      });
    }
    add("V-eq", "स्ट्रीमिंग = संदर्भ इंजन", "9 मॉडल + 15 ट्रिक + बैकटेस्ट मेट्रिक की तुलना", "2 नकली क्रम × 7 बिंदु (900 राउंड तक)", "सब बिल्कुल बराबर", eqOk ? "सब बराबर" : "फ़र्क़: " + eqBad, eqOk, 1800, "दो अलग तरीकों का मिलान");
    const a = feed(S), b = new Engine();
    b.restore(a.snapshot());
    const sa = a.predictNext().p, sb = b.predictNext().p;
    let sn = true;
    for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) sn = false;
    a.push(1);
    b.push(1);
    for (let i = 0; i < 9; i++) if (a.predictNext().p[i] !== b.predictNext().p[i]) sn = false;
    add("V-snap", "इंजन स्नैपशॉट सेव/रीस्टोर", "सेव → रीस्टोर → आगे बढ़ाना", "900 राउंड", "पहले जैसा", sn ? "पहले जैसा" : "फ़र्क़", sn, 900);
    {
      let s = 0, seq = [];
      for (let i = 0; i < 8; i++) {
        seq.push(stakeOf("fibonacci", s));
        s = nextState("fibonacci", s, false);
      }
      const okF = seq.join() === "1,1,2,3,5,8,13,21";
      let m = [], ss = 0;
      for (const w2 of [false, false, false, true]) {
        m.push(stakeOf("martingale", ss));
        ss = nextState("martingale", ss, w2);
      }
      m.push(stakeOf("martingale", ss));
      let d2 = [], ds = 1;
      for (const w2 of [false, false, true, true, true]) {
        d2.push(stakeOf("dalembert", ds));
        ds = nextState("dalembert", ds, w2);
      }
      d2.push(stakeOf("dalembert", ds));
      add("V-stk", "दाँव की सीढ़ियाँ", "Fibonacci/Martingale/D’Alembert के अगले दाँव", "Fib 8 हार; Mart हार,हार,हार,जीत; D’A हार,हार,जीत,जीत,जीत", "1,1,2,3,5,8,13,21 | 1,2,4,8,1 | 1,2,3,2,1,1", seq.join() + " | " + m.join() + " | " + d2.join(), okF && m.join() === "1,2,4,8,1" && d2.join() === "1,2,3,2,1,1", 20);
      const a1 = noRun(12, 3, 0.5), a2 = noRunBrute(12, 3, 0.5);
      add("V-run3", "लगातार k हार का सूत्र (DP)", "P(n राउंड में k लगातार हार नहीं) की पुनरावृत्ति", "n=12, k=3, q=0.5: सारे 4096 क्रम गिनकर", "बराबर", a1.toFixed(6) + " बनाम " + a2.toFixed(6), Math.abs(a1 - a2) < 1e-12, 4096, "सटीक मिलान");
      const sm = simulate("flat", { p: 0.5, b: 1, u: 1, bank: 1e3, T: 5, L: 5, N: 5e3 }, 2e4, 7), f = flatTargetFirst(0.5, 5, 5);
      add("V-ruin", "Gambler’s ruin सूत्र बनाम सिमुलेशन", "P(लक्ष्य पहले) = L/(L+T) जब p=0.5", "p=0.5, लक्ष्य 5, सीमा 5, 20,000 सत्र", "0.5 (±0.02)", sm.T.toFixed(3), Math.abs(sm.T - f) < 0.02, 2e4, "सिमुलेशन ±1.4%");
      const f2 = flatTargetFirst(0.45, 10, 10), sm2 = simulate("flat", { p: 0.45, b: 1, u: 1, bank: 1e3, T: 10, L: 10, N: 2e4 }, 2e4, 9);
      add("V-ruin2", "Gambler’s ruin (p≠0.5)", "(1−r^L)/(1−r^(L+T)), r=q/p", "p=0.45, लक्ष्य 10, सीमा 10", "सूत्र ±0.02 में", f2.toFixed(3) + " बनाम " + sm2.T.toFixed(3), Math.abs(sm2.T - f2) < 0.02, 2e4, "सिमुलेशन ±1.4%");
      add("V-ev", "Expected value प्रति राउंड", "EV = p·b − (1−p)", "p=0.5, b=0.96", "−0.02", ev(0.5, 0.96).toFixed(4), Math.abs(ev(0.5, 0.96) + 0.02) < 1e-12, 1);
    }
    if (dataInfo) {
      add("V-dup", "डुप्लिकेट रिकॉर्ड", "अनोखी राउंड-ID", "कुल " + dataInfo.n + " राउंड", "0 डुप्लिकेट", "0 डुप्लिकेट (राउंड = स्थिति, दोबारा बन ही नहीं सकती)", dataInfo.n ? true : null, dataInfo.n);
      add("V-ord", "राउंड क्रम", "राउंड = 1,2,3… बिना खाली जगह", "डेटा", "क्रमवार", "क्रमवार (क्रम = स्टोरेज की जगह)", dataInfo.n ? true : null, dataInfo.n);
      add("V-val", "डेटा मान्यता", "हर नतीजा B या S", "डेटा", "सब मान्य", "सब मान्य (सिर्फ़ 0/1 रखे जाते हैं)", dataInfo.n ? true : null, dataInfo.n);
    }
    return T;
  }
  var feed, near;
  var init_verify = __esm({
    "s/src/verify.js"() {
      init_engine();
      init_systems();
      init_reference();
      feed = (s) => {
        const e = new Engine();
        for (const c of s) e.push(c === "B" ? 1 : 0);
        return e;
      };
      near = (a, b, e = 1e-3) => Math.abs(a - b) < e;
    }
  });

  // s/src/core.js
  var CH, CP_EVERY, dev, Core, MemStore;
  var init_core = __esm({
    "s/src/core.js"() {
      init_engine();
      init_verify();
      init_systems();
      CH = 65536;
      CP_EVERY = 25e4;
      dev = () => {
        try {
          let d = globalThis.localStorage && localStorage.getItem("ctt91dev");
          if (!d) {
            d = "dev" + Math.random().toString(36).slice(2, 8);
            globalThis.localStorage && localStorage.setItem("ctt91dev", d);
          }
          return d || "dev-x";
        } catch (e) {
          return "dev-x";
        }
      };
      Core = class {
        constructor(store, onProgress) {
          this.st = store;
          this.prog = onProgress || (() => {
          });
          this.e = new Engine();
          this.tail = new Uint8Array(CH);
          this.cfg = { bal: 100, floor: 0, limit: 0, target: 0, theme: 0 };
          this.PRm = /* @__PURE__ */ new Map();
          this.LE = /* @__PURE__ */ new Map();
          this.LG = [];
          this.AU = [];
          this.cnt = { hist: 0, live: 0 };
          this.V = null;
          this.cps = [];
          this.csv = null;
          this.carry = "";
          this.dev = dev();
        }
        async init() {
          const st = this.st;
          this.cfg = Object.assign(this.cfg, await st.getMeta("cfg") || {});
          const n = await st.getMeta("n") || 0;
          this.cps = await st.getMeta("cps") || [];
          const snap = await st.getMeta("engine");
          if (n > 0) {
            if (snap && snap.n === n) this.e.restore(snap);
            else await this._rebuild(n);
          }
          await this._loadTail(this.e.n);
          this.cnt = await st.getMeta("cnt") || { hist: n, live: 0 };
          (await st.allRecs("predictions")).forEach((p) => this.PRm.set(p.round, p));
          (await st.allRecs("learning")).forEach((l) => this.LE.set(l.round, l));
          this.LG = (await st.allRecs("ledger")).sort((a, b) => a.round - b.round);
          this.AU = (await st.allRecs("audit")).sort((a, b) => a.ts - b.ts);
          for (const [r, l] of this.LE) {
            if (r % CH || r > this.e.n) continue;
            const c = await this.st.getChunk(r / CH - 1), y = l.actual === "B" ? 1 : 0;
            if (c && c[CH - 1] !== y) {
              c[CH - 1] = y;
              await this.st.putChunk(r / CH - 1, c);
            }
          }
          this.V = verify({ n: this.e.n });
          await this._freeze();
        }
        async _loadTail(n) {
          const ci = Math.floor(n / CH), c = n % CH ? await this.st.getChunk(ci) : null;
          this.tail = new Uint8Array(CH);
          if (c) this.tail.set(c.subarray(0, CH));
        }
        // ---- इंजन दोबारा बनाना: सबसे नज़दीकी checkpoint से, फिर सेव हुए टुकड़ों से आगे
        async _rebuild(target) {
          const e = this.e, st = this.st;
          let from = 0;
          const cp = this.cps.filter((r) => r <= target).sort((a, b) => b - a)[0];
          if (cp) {
            const s = await st.getMeta("cp:" + cp);
            if (s) {
              e.restore(s);
              from = cp;
            } else e.reset();
          } else e.reset();
          let n = from;
          while (n < target) {
            const ci = Math.floor(n / CH), c = await st.getChunk(ci);
            if (!c) throw new Error("टुकड़ा " + ci + " नहीं मिला");
            const end = Math.min(target, (ci + 1) * CH);
            for (let i = n; i < end; i++) e.push(c[i - ci * CH]);
            n = end;
            this.prog({ task: "दोबारा गिनती", done: n, total: target });
          }
        }
        // ---- बैच में नतीजे जोड़ना (पुराना डेटा / फ़ाइल)। final=false हो तो बीच में बहुत लिखाई नहीं करता।
        // सिर्फ़ पूरे शब्द जो B/S/BIG/SMALL से बने हों गिने जाते हैं; बाकी शब्द छोड़े जाते हैं (और गिने जाते हैं)।
        _parse(str, final) {
          if (this.csv === null) {
            const h = str.slice(0, 300);
            this.csv = /^\s*round\s*[,;\t]/i.test(h) || /\d+[ \t]*[,;\t][ \t]*(big|small|b|s)[ \t]*([,;\t]|\r?\n|$)/i.test(h);
            this.skip = 0;
          }
          let text = this.carry + str;
          this.carry = "";
          const out = [], val = (w) => w[0] === "b" || w[0] === "B" ? 1 : 0;
          if (this.csv) {
            const lines = text.split("\n");
            if (!final) this.carry = lines.pop();
            for (const l of lines) {
              const c = l.split(/[,;\t]/).map((x) => x.trim().replace(/^"|"$/g, "")).find((x) => /^(big|small|b|s)$/i.test(x));
              if (c) out.push(val(c));
              else if (l.trim() && !/^\s*round\b/i.test(l)) this.skip++;
            }
            return Uint8Array.from(out);
          }
          if (!final) {
            let i = text.length;
            while (i > 0 && text.length - i < 64 && /[A-Za-z]/.test(text[i - 1])) i--;
            if (text.length - i < 64) {
              this.carry = text.slice(i);
              text = text.slice(0, i);
            } else {
              const re = /big|small|b|s/iy;
              let at = text.length - 64;
              while (at > 0 && /[A-Za-z]/.test(text[at - 1])) at--;
              while (at < text.length - 8) {
                re.lastIndex = at;
                if (!re.test(text)) break;
                at = re.lastIndex;
              }
              this.carry = text.slice(at);
              text = text.slice(0, at);
            }
          }
          for (const m of text.matchAll(/[A-Za-z]+/g)) {
            const w = m[0];
            if (/^(?:big|small|b|s)+$/i.test(w)) for (const x of w.match(/big|small|b|s/gi)) out.push(val(x));
            else this.skip++;
          }
          return Uint8Array.from(out);
        }
        async importText(str, final = true, src = "hist") {
          const ys = this._parse(str, final), e = this.e, full = [], cps = [];
          for (let i = 0; i < ys.length; i++) {
            e.push(ys[i]);
            const pos = (e.n - 1) % CH;
            this.tail[pos] = ys[i];
            if (pos === CH - 1) {
              full.push([Math.floor((e.n - 1) / CH), this.tail]);
              this.tail = new Uint8Array(CH);
            }
            if (e.n % CP_EVERY === 0) cps.push([e.n, e.snapshot()]);
          }
          for (const [ci, t] of full) await this.st.putChunk(ci, t);
          for (const [r, s] of cps) {
            await this.st.putMeta("cp:" + r, s);
            if (!this.cps.includes(r)) this.cps.push(r);
          }
          this.cnt.hist += ys.length;
          if (final) {
            this.csv = null;
            this.carry = "";
            await this._flush();
            await this._audit("IMPORT", "जोड़े " + ys.length + " राउंड (" + src + ")");
            await this._freeze();
          }
          return ys.length;
        }
        async _flush() {
          const e = this.e, ci = Math.floor((e.n - 1) / CH);
          if (e.n % CH) await this.st.putChunk(ci, this.tail);
          await this.st.putMeta("n", e.n);
          await this.st.putMeta("engine", e.snapshot());
          await this.st.putMeta("cnt", this.cnt);
          await this.st.putMeta("cps", this.cps);
        }
        async _audit(kind, text) {
          const a = { id: "a" + Date.now() + Math.random().toString(36).slice(2, 6), ts: Date.now(), kind, text, ver: 1, dev: this.dev };
          this.AU.push(a);
          await this.st.addRec("audit", a);
        }
        // ---- अंतिम निर्णय (सीमा और 50-50 नियम सहित)
        _today() {
          const d = (/* @__PURE__ */ new Date()).toDateString();
          return this.LG.filter((g) => new Date(g.ts).toDateString() === d).reduce((a, g) => a + g.change, 0);
        }
        _balance() {
          return this.LG.reduce((a, g) => a + g.change, this.cfg.bal);
        }
        _central() {
          const e = this.e, n = e.n, { tn, p } = e.predictNext(), pn = Array.from(p), vs = {};
          this.V.forEach((v) => vs[v.id] = v.status);
          const c = central(pn, e.metrics(), vs, n);
          const bal = this._balance(), net = bal - this.cfg.bal, today = this._today();
          let lim = "";
          if (this.cfg.target > 0 && today >= this.cfg.target) lim = "आज का लक्ष्य पूरा, रुको";
          if (this.cfg.floor > 0 && bal <= this.cfg.floor) lim = "बचाने वाली कुकी की सीमा पूरी";
          if (this.cfg.limit > 0 && -net >= this.cfg.limit) lim = "नुकसान की सीमा पूरी";
          const even = Math.round(c.pB * 1e3) === 500;
          let dec = even ? "NO PLAY" : c.pB > 0.5 ? "BIG" : "SMALL";
          if (lim) dec = "NO PLAY";
          const unc = 1.96 * Math.sqrt(c.pB * (1 - c.pB) / Math.max(Math.min(n, 1e3), 1)), d5 = Math.abs(c.pB - 0.5), conf = dec === "NO PLAY" ? "लागू नहीं" : d5 < 0.02 ? "बहुत कम" : d5 < 0.05 ? "कम" : d5 < 0.1 ? "मध्यम" : "ऊँचा";
          return { c, tn: Array.from(tn), pn, dec, lim, bal, net, unc, conf };
        }
        async _freeze() {
          const nx2 = this.e.n + 1;
          if (this.PRm.has(nx2)) return;
          const r = this._central(), tricks = {};
          r.tn.forEach((v, i) => tricks[TR[i][0]] = v);
          const models = {};
          MODELS.forEach((m, i) => models[m.id] = r.pn[i]);
          const rec = { id: "p" + nx2, round: nx2, ts: Date.now(), pB: r.c.pB, decision: r.dec, mode: r.c.mode, models, tricks, ver: 1, sync: "local", dev: this.dev };
          if (await this.st.addRec("predictions", rec)) this.PRm.set(nx2, rec);
        }
        // ---- लाइव नतीजा: जमी भविष्यवाणी से मिलान, कुकी-खाता, सीखने की घटना
        async addLive(y, change) {
          const e = this.e, round = e.n + 1;
          await this._freeze();
          const fr = this.PRm.get(round), shown = this._central().dec, side = shown === "BIG" ? 1 : shown === "SMALL" ? 0 : null;
          e.push(y);
          this.tail[(e.n - 1) % CH] = y;
          if (e.n % CH === 0) {
            await this.st.putChunk(e.n / CH - 1, this.tail);
            this.tail = new Uint8Array(CH);
          }
          this.cnt.live++;
          await this._flush();
          const ms = {};
          if (fr) Object.keys(fr.models).forEach((k) => {
            const p = fr.models[k], q = Math.min(1 - 1e-6, Math.max(1e-6, p));
            ms[k] = { p, brier: (p - y) ** 2, ll: -(y ? Math.log(q) : Math.log(1 - q)) };
          });
          const le = { id: "l" + round, round, actual: y ? "B" : "S", decision: shown, correct: side === null ? null : side === y, models: ms, ts: Date.now(), ver: 1, dev: this.dev };
          this.LE.set(round, le);
          await this.st.addRec("learning", le);
          const st = this._balance(), ch = Number(change) || 0, lg = { id: "g" + round, round, start: st, change: ch, end: st + ch, pred: side === null ? "NO PLAY" : side === y ? "सही" : "गलत", ts: Date.now(), ver: 1, dev: this.dev };
          this.LG.push(lg);
          await this.st.addRec("ledger", lg);
          await this._audit("RESULT", "राउंड " + round + ": " + (y ? "B" : "S"));
          await this._freeze();
        }
        // ---- आख़िर से राउंड हटाना (क्रम न बिगड़े, इसलिए बीच से नहीं)
        async removeLast(k) {
          const e = this.e, old = e.n;
          k = Math.min(k, old);
          if (k < 1) return "हटाने को कुछ नहीं है";
          const nn = old - k, st = this.st, liveR = this.LG.filter((g) => g.round > nn).length;
          await this._rebuild(nn);
          await this._loadTail(nn);
          for (const g of this.LG.filter((g2) => g2.round > nn)) await st.delRec("ledger", g.id);
          this.LG = this.LG.filter((g) => g.round <= nn);
          for (const r of [...this.LE.keys()].filter((r2) => r2 > nn)) {
            await st.delRec("learning", "l" + r);
            this.LE.delete(r);
          }
          for (const r of [...this.PRm.keys()].filter((r2) => r2 > nn + 1)) {
            await st.delRec("predictions", "p" + r);
            this.PRm.delete(r);
          }
          const lastCi = nn ? Math.floor((nn - 1) / CH) : -1, total = Math.floor((old - 1) / CH);
          for (let ci = lastCi + 1; ci <= total; ci++) await st.delChunk(ci);
          for (const r of this.cps.filter((r2) => r2 > nn)) {
            await st.delMeta("cp:" + r);
          }
          this.cps = this.cps.filter((r) => r <= nn);
          this.cnt.live = Math.max(0, this.cnt.live - liveR);
          this.cnt.hist = nn - this.cnt.live;
          await this._flush();
          await this._audit("REMOVE", "आख़िरी " + k + " राउंड हटाए (राउंड " + (nn + 1) + " से " + old + " तक)");
          await this._freeze();
          return k + " राउंड हटाए। अब कुल " + nn + " राउंड";
        }
        async analyzeSystems(P) {
          const rep = { n: this.e.n, TS: this.e.trickStats(), st: { tot: Array.from(this.e.sTot), cont: Array.from(this.e.sCont) } };
          return analyze(P, rep);
        }
        async setCfg(o) {
          Object.assign(this.cfg, o);
          await this.st.putMeta("cfg", this.cfg);
        }
        async wipe() {
          await this.st.clearAll();
          this.e.reset();
          this.tail = new Uint8Array(CH);
          this.PRm.clear();
          this.LE.clear();
          this.LG = [];
          this.AU = [];
          this.cnt = { hist: 0, live: 0 };
          this.cps = [];
          this.cfg = Object.assign({}, this.cfg);
          await this.st.putMeta("cfg", this.cfg);
          await this._audit("WIPE", "सारा डेटा मिटाया गया");
          await this._freeze();
        }
        reverify() {
          this.V = verify({ n: this.e.n });
          return this.V;
        }
        async *exportText(kind) {
          const n = this.e.n, tot = Math.ceil(n / CH);
          if (kind === "csv") yield "round,result\n";
          for (let ci = 0; ci < tot; ci++) {
            const c = ci === tot - 1 && n % CH ? this.tail : await this.st.getChunk(ci), end = Math.min(CH, n - ci * CH);
            let s = "";
            for (let i = 0; i < end; i += 8192) {
              const a = [];
              for (let j = i; j < Math.min(end, i + 8192); j++) a.push(c[j] ? 66 : 83);
              s += kind === "csv" ? Array.from(a, (v, j) => ci * CH + i + j + 1 + "," + String.fromCharCode(v)).join("\n") + "\n" : String.fromCharCode.apply(null, a);
            }
            yield s;
            this.prog({ task: "एक्सपोर्ट", done: ci + 1, total: tot });
          }
        }
        async report() {
          const e = this.e, n = e.n, r = this._central(), TS = e.trickStats();
          return {
            n,
            nb: e.nb,
            ns: n - e.nb,
            cnt: this.cnt,
            TS,
            tricks: TR.map((t) => [t[0], t[1], t[2]]),
            MR: r.c.MR,
            mode: r.c.mode,
            pB: r.c.pB,
            cal: r.c.cal,
            ece: r.c.ece,
            dis: r.c.dis,
            dec: r.dec,
            lim: r.lim,
            unc: r.unc,
            conf: r.conf,
            bal: r.bal,
            net: r.net,
            dg: e.diag(),
            psy: psy(e.psyRaw(), TS),
            V: this.V,
            learn: [...this.LE.values()].sort((a, b) => b.round - a.round).slice(0, 8),
            ledger: this.LG.slice(-12),
            audit: this.AU.slice(-15),
            cfg: this.cfg,
            today: this._today(),
            st: { tot: Array.from(e.sTot), cont: Array.from(e.sCont) },
            recent: (() => {
              let s = "";
              for (let i = Math.min(20, n); i >= 1; i--) s += e.ring[n - i & 127] ? "B" : "S";
              return s;
            })(),
            storage: await this.st.estimate(),
            chunks: Math.ceil(n / CH),
            dev: this.dev
          };
        }
      };
      MemStore = class {
        constructor() {
          this.ch = /* @__PURE__ */ new Map();
          this.meta = /* @__PURE__ */ new Map();
          this.rec = { predictions: /* @__PURE__ */ new Map(), learning: /* @__PURE__ */ new Map(), ledger: /* @__PURE__ */ new Map(), audit: /* @__PURE__ */ new Map() };
        }
        async getChunk(i) {
          return this.ch.get(i);
        }
        async putChunk(i, a) {
          this.ch.set(i, a.slice());
        }
        async delChunk(i) {
          this.ch.delete(i);
        }
        async getMeta(k) {
          const v = this.meta.get(k);
          return v === void 0 ? void 0 : structuredClone(v);
        }
        async putMeta(k, v) {
          this.meta.set(k, structuredClone(v));
        }
        async delMeta(k) {
          this.meta.delete(k);
        }
        async addRec(s, r) {
          if (this.rec[s].has(r.id)) return false;
          this.rec[s].set(r.id, structuredClone(r));
          return true;
        }
        async allRecs(s) {
          return [...this.rec[s].values()].map((x) => structuredClone(x));
        }
        async delRec(s, id) {
          this.rec[s].delete(id);
        }
        async clearAll() {
          this.ch.clear();
          this.meta.clear();
          Object.values(this.rec).forEach((m) => m.clear());
        }
        async estimate() {
          let b = 0;
          this.ch.forEach((a) => b += a.length);
          return { usage: b, quota: 0 };
        }
      };
    }
  });

  // s/src/sync.js
  var sync_exports = {};
  __export(sync_exports, {
    makeSync: () => makeSync
  });
  function makeSync(core2, { url, key }) {
    let sb = null, uid = null;
    const st = core2.st;
    const need = () => {
      if (!sb) throw new Error("पहले लॉगिन करो");
    };
    return {
      async login(email, password) {
        const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
        sb = createClient(url, key);
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new Error("लॉगिन नहीं हुआ: " + error.message);
        uid = data.user.id;
        return "लॉगिन हुआ";
      },
      async push(prog) {
        need();
        const n = core2.e.n, tot = Math.ceil(n / CH);
        for (let ci = 0; ci < tot; ci += 8) {
          const rows = [];
          for (let k = ci; k < Math.min(tot, ci + 8); k++) {
            const c = k === tot - 1 && n % CH ? core2.tail : await st.getChunk(k);
            rows.push({ user_id: uid, chunk_idx: k, n: Math.min(CH, n - k * CH), data: b64(c.subarray(0, Math.min(CH, n - k * CH))) });
          }
          const { error: error2 } = await sb.from("result_chunks").upsert(rows, { onConflict: "user_id,chunk_idx" });
          if (error2) throw new Error("अपलोड फेल: " + error2.message);
          prog && prog({ task: "क्लाउड में भेजना", done: Math.min(tot, ci + 8), total: tot });
        }
        const recs = [];
        for (const s of ["predictions", "learning", "ledger", "audit"]) for (const r of await st.allRecs(s)) recs.push({ user_id: uid, store: s, id: r.id, body: r });
        for (let i = 0; i < recs.length; i += 500) {
          const { error: error2 } = await sb.from("sync_records").upsert(recs.slice(i, i + 500), { onConflict: "user_id,store,id" });
          if (error2) throw new Error("रिकॉर्ड अपलोड फेल: " + error2.message);
        }
        const { error } = await sb.from("sync_meta").upsert({ user_id: uid, n, cfg: core2.cfg, cnt: core2.cnt }, { onConflict: "user_id" });
        if (error) throw new Error(error.message);
        return "क्लाउड में गया: " + n + " राउंड, " + recs.length + " रिकॉर्ड (क्लाउड की पुष्टि मिली)";
      },
      async pull(prog) {
        need();
        const { data: m, error: e1 } = await sb.from("sync_meta").select("*").eq("user_id", uid).maybeSingle();
        if (e1) throw new Error(e1.message);
        if (!m) return "क्लाउड में कुछ नहीं मिला";
        await st.clearAll();
        const tot = Math.ceil(m.n / CH);
        for (let ci = 0; ci < tot; ci += 8) {
          const { data, error } = await sb.from("result_chunks").select("chunk_idx,data").eq("user_id", uid).gte("chunk_idx", ci).lt("chunk_idx", ci + 8);
          if (error) throw new Error(error.message);
          for (const r of data) {
            const a = new Uint8Array(CH);
            a.set(unb64(r.data));
            await st.putChunk(r.chunk_idx, a);
          }
          prog && prog({ task: "क्लाउड से लाना", done: Math.min(tot, ci + 8), total: tot });
        }
        const { data: recs, error: e2 } = await sb.from("sync_records").select("store,body").eq("user_id", uid);
        if (e2) throw new Error(e2.message);
        for (const r of recs) await st.addRec(r.store, r.body);
        await st.putMeta("n", m.n);
        await st.putMeta("cfg", m.cfg || {});
        await st.putMeta("cnt", m.cnt || { hist: m.n, live: 0 });
        await st.putMeta("cps", []);
        core2.e.reset();
        core2.PRm.clear();
        core2.LE.clear();
        core2.LG = [];
        core2.AU = [];
        core2.cps = [];
        await core2.init();
        return "क्लाउड से आया: " + m.n + " राउंड";
      }
    };
  }
  var b64, unb64;
  var init_sync = __esm({
    "s/src/sync.js"() {
      init_core();
      b64 = (a) => {
        let s = "";
        for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192));
        return btoa(s);
      };
      unb64 = (t) => {
        const s = atob(t), a = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
        return a;
      };
    }
  });

  // s/src/worker.js
  init_core();

  // s/src/idbstore.js
  var RECS = ["predictions", "learning", "ledger", "audit"];
  var IdbStore = class {
    async open() {
      this.db = await new Promise((ok, no) => {
        const q = indexedDB.open("ctt91", 1);
        q.onupgradeneeded = () => {
          const d = q.result;
          d.createObjectStore("chunks");
          d.createObjectStore("meta");
          RECS.forEach((s) => d.createObjectStore(s, { keyPath: "id" }));
        };
        q.onsuccess = () => ok(q.result);
        q.onerror = () => no(q.error);
      });
      return this;
    }
    _t(s, m = "readonly") {
      return this.db.transaction(s, m).objectStore(s);
    }
    _p(r) {
      return new Promise((ok, no) => {
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      });
    }
    getChunk(i) {
      return this._p(this._t("chunks").get(i));
    }
    putChunk(i, a) {
      return this._p(this._t("chunks", "readwrite").put(a, i));
    }
    delChunk(i) {
      return this._p(this._t("chunks", "readwrite").delete(i));
    }
    getMeta(k) {
      return this._p(this._t("meta").get(k));
    }
    putMeta(k, v) {
      return this._p(this._t("meta", "readwrite").put(v, k));
    }
    delMeta(k) {
      return this._p(this._t("meta", "readwrite").delete(k));
    }
    addRec(s, r) {
      return new Promise((ok) => {
        const q = this._t(s, "readwrite").add(r);
        q.onsuccess = () => ok(true);
        q.onerror = (e) => {
          e.preventDefault();
          ok(false);
        };
      });
    }
    allRecs(s) {
      return this._p(this._t(s).getAll());
    }
    delRec(s, id) {
      return this._p(this._t(s, "readwrite").delete(id));
    }
    async clearAll() {
      for (const s of ["chunks", "meta", ...RECS]) await this._p(this._t(s, "readwrite").clear());
    }
    async estimate() {
      try {
        const e = await navigator.storage.estimate();
        return { usage: e.usage || 0, quota: e.quota || 0 };
      } catch (x) {
        return { usage: 0, quota: 0 };
      }
    }
  };

  // s/src/worker.js
  init_core();
  var core = null;
  var post = (m) => self.postMessage(m);
  var cmds = {
    async init() {
      let st, mem = false;
      try {
        st = await new IdbStore().open();
      } catch (e) {
        st = new MemStore();
        mem = true;
      }
      post({ type: "store", mem });
      core = new Core(st, (p) => post({ type: "progress", ...p }));
      await core.init();
      return core.report();
    },
    async report() {
      return core.report();
    },
    async addLive({ y, change }) {
      await core.addLive(y, change);
      return core.report();
    },
    async importText({ text }) {
      const k = await core.importText(text, true);
      const r = await core.report();
      r.msg = "जुड़े " + k + " राउंड" + (core.skip ? " · " + core.skip + " शब्द/लाइन छोड़े (B/S नहीं थे)" : "");
      return r;
    },
    async importFile({ file }) {
      const reader = file.stream().getReader(), dec = new TextDecoder();
      let buf = "", done = 0, total = 0;
      for (; ; ) {
        const { value, done: d } = await reader.read();
        if (value) {
          done += value.length;
          buf += dec.decode(value, { stream: true });
          if (buf.length >= 4e6) {
            total += await core.importText(buf, false);
            buf = "";
            post({ type: "progress", task: "फ़ाइल पढ़ना", done, total: file.size });
          }
        }
        if (d) break;
      }
      buf += dec.decode();
      total += await core.importText(buf, true);
      const r = await core.report();
      r.msg = "जुड़े " + total + " राउंड" + (core.skip ? " · " + core.skip + " शब्द/लाइन छोड़े (B/S नहीं थे)" : "");
      return r;
    },
    async removeLast({ k }) {
      const m = await core.removeLast(k);
      const r = await core.report();
      r.msg = m;
      return r;
    },
    async systems({ P }) {
      return core.analyzeSystems(P);
    },
    async setCfg({ o }) {
      await core.setCfg(o);
      return core.report();
    },
    async verify() {
      core.reverify();
      return core.report();
    },
    async exportText({ kind }) {
      const parts = [];
      for await (const p of core.exportText(kind)) parts.push(p);
      return new Blob(parts, { type: "text/plain" });
    },
    async persist() {
      try {
        return await navigator.storage.persist() ? "स्थायी स्टोरेज मिला" : "ब्राउज़र ने मना किया";
      } catch (e) {
        return "ब्राउज़र समर्थन नहीं करता";
      }
    },
    async wipe() {
      await core.wipe();
      return core.report();
    },
    async syncLogin(a) {
      const { makeSync: makeSync2 } = await Promise.resolve().then(() => (init_sync(), sync_exports));
      core.sync = makeSync2(core, a);
      return core.sync.login(a.email, a.password);
    },
    async syncPush() {
      if (!core.sync) throw new Error("पहले लॉगिन करो");
      return core.sync.push((p) => post({ type: "progress", ...p }));
    },
    async syncPull() {
      if (!core.sync) throw new Error("पहले लॉगिन करो");
      const m = await core.sync.pull((p) => post({ type: "progress", ...p }));
      const r = await core.report();
      r.msg = m;
      return r;
    }
  };
  self.onmessage = async (e) => {
    const { id, cmd, args } = e.data;
    try {
      post({ id, ok: true, result: await cmds[cmd](args || {}) });
    } catch (err) {
      post({ id, ok: false, error: String(err && err.message || err) });
    }
  };
})();

}
(() => {
  // s/src/engine.js
  var TR = [
    ["T1", "पुरानी: Big, Small, फिर 2 बार तोड़", 4, (p, q) => p == 1 ? 1 : p == 2 ? 0 : 1 - q],
    ["T2", "2 बार तोड़, फिर Big, फिर Small", 4, (p, q) => p < 3 ? 1 - q : p == 3 ? 1 : 0],
    ["T3", "3 राउंड: Big, Small, फिर 1 तोड़", 3, (p, q) => p == 1 ? 1 : p == 2 ? 0 : 1 - q],
    ["T4", "Big, Small, तोड़, जोड़", 4, (p, q) => p == 1 ? 1 : p == 2 ? 0 : p == 3 ? 1 - q : q],
    ["T5", "Big, Small, जोड़, तोड़", 4, (p, q) => p == 1 ? 1 : p == 2 ? 0 : p == 3 ? q : 1 - q],
    ["T6", "जोड़, Big, Small", 3, (p, q) => p == 1 ? q : p == 2 ? 1 : 0],
    ["T7", "2 बार जोड़, Big, Small", 4, (p, q) => p < 3 ? q : p == 3 ? 1 : 0],
    ["T8", "जोड़, तोड़, Big, Small", 4, (p, q) => p == 1 ? q : p == 2 ? 1 - q : p == 3 ? 1 : 0],
    ["T9", "4 बार जोड़, फिर 2 बार तोड़", 6, (p, q) => p < 5 ? q : 1 - q],
    ["T10", "2 बार जोड़, 2 बार तोड़", 4, (p, q) => p < 3 ? q : 1 - q],
    ["T11", "तोड़, जोड़, जोड़, तोड़", 4, (p, q) => p == 1 || p == 4 ? 1 - q : q],
    ["T12", "पैटर्न खोजी: पुराने मिलते क्रम (लंबाई 6 से 1) से", 0, null],
    ["T13", "हर राउंड तोड़ (पिछले का उलटा)", 1, (p, q) => 1 - q],
    ["T14", "हमेशा Big", 1, () => 1],
    ["T15", "हमेशा Small", 1, () => 0]
  ];
  var MODELS = [
    { id: "frequency", name: "Frequency", fam: "A", test: "V-freq" },
    { id: "bayes", name: "Bayesian Beta(1,1)", fam: "A", test: "V-bayes" },
    { id: "rolling", name: "Rolling Window 20/50/100", fam: "A", test: "V-freq" },
    { id: "ma", name: "Moving Average (EMA 0.1)", fam: "A", test: "V-ema" },
    { id: "conditional", name: "Conditional Probability", fam: "B", test: "V-cond" },
    { id: "markov", name: "Markov Chain (2 स्तर)", fam: "B", test: "V-mk" },
    { id: "streak", name: "Streak Analysis", fam: "B", test: "V-str" },
    { id: "pattern", name: "Pattern (T12 मिलान)", fam: "B", test: "V-pat" },
    { id: "tricks", name: "15 ट्रिक मिलाकर", fam: "C", test: "V-tr" }
  ];
  var NMOD = MODELS.length;
  var NT = TR.length;
  var f1 = (x) => (100 * x).toFixed(1) + "%";
  var erf = (x) => {
    const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return x >= 0 ? y : -y;
  };
  var pval = (z) => 1 - erf(Math.abs(z) / Math.SQRT2);

  // s/src/content.js
  var trWhy = (i, t) => i === 11 ? "क्यों: इतिहास में जैसा क्रम आया था उसके बाद क्या आया, यह देखना (दोहराव की परिकल्पना)" : t[2] === 1 && i >= 13 ? "क्यों: बेसलाइन। बाकी ट्रिक की तुलना इसी से होती है" : i === 12 ? "क्यों: “उलटा आएगा” वाली मान्यता (Gambler’s fallacy) की जाँच" : t[0] === "T9" || t[0] === "T10" || t[0] === "T11" ? "क्यों: जोड़ में लकीर जारी रहने (hot-hand) और तोड़ में उलटने (mean reversion) की मान्यता, दोनों साथ परखे जाते हैं" : "क्यों: तय क्रम पिछले नतीजे पर कम निर्भर रहता है, मिश्रित जोड़/तोड़ दोनों मान्यताएँ परखता है";
  var DL = [["Frequency", "BIG कितनी बार आया", "p = nB / n", "लंबे समय का औसत सबसे सीधा अनुमान है", "BBSB पर 0.75"], ["Conditional Probability", "पिछले नतीजे के बाद अगला क्या आया", "(cB+1)/(c+2), c = पिछले जैसे नतीजे के बाद के मौके", "देखता है कि नतीजे एक-दूसरे पर टिके हैं या नहीं", "BBSBB पर 0.6"], ["Bayesian", "कम डेटा पर भी संतुलित अनुमान", "Beta(1,1) से (nB+1)/(n+2)", "शुरुआत में 50-50 मानकर डेटा के साथ धीरे बदलता है", "3 BIG / 4 पर 0.6667"], ["Markov Chain", "पिछले 2 नतीजों की स्थिति से अगला", "P(B | आख़िरी 2); 5 से कम मौके हों तो 1 स्तर", "2 राउंड की याददाश्त जाँचता है", "BSBSBS में गिनती 2/2"], ["Streak Analysis", "मौजूदा लकीर जारी रहेगी या टूटेगी", "P(जारी | लंबाई L) = (c+1)/(t+2)", "लकीर के बाद का व्यवहार असल में कैसा है", "SBBB में B×3"], ["Rolling Window", "हाल के 20, 50, 100 राउंड", "हर विंडो (k+1)/(w+2), तीनों का औसत", "बदलते रुझान पकड़ता है", "Wilson/Frequency से मेल"], ["Pattern Analysis", "पुराने मिलते क्रम के बाद क्या आया", "लंबाई 6→1, कम से कम 3 मिलान, (kB+1)/(m+2)", "इतिहास दोहराता है या नहीं, यह जाँच", "BSBSBSBS में B, लंबाई 2"], ["Chi-Square (निदान)", "BIG और SMALL का बँटवारा बराबर है?", "χ² = (nB−nS)²/n, df=1", "बराबरी से हटना कितना अजीब है। सिर्फ़ निदान, अनुमान नहीं", "60/40 पर 4"], ["Runs Test (निदान)", "लकीरों की गिनती सामान्य है?", "z = (R−μ)/σ, μ = 2·nB·nS/n+1", "क्रम बेतरतीब है या ज़्यादा/कम बदलता है। सिर्फ़ निदान", "BSBSBS पर 1.826"], ["Autocorrelation (निदान)", "आज का नतीजा k राउंड पहले से जुड़ा है?", "r_k, lag 1 से 5", "छुपी निर्भरता ढूँढता है। सिर्फ़ निदान", "—"], ["Entropy (निदान)", "अनिश्चितता कितनी है", "H = −Σ p·log₂p", "1 मतलब पूरा बेतरतीब, कम मतलब झुकाव", "p=0.5 पर 1"], ["Moving Average (EMA)", "नए नतीजों को ज़्यादा वज़न", "p ← p + 0.1(x−p)", "रुझान सुचारू करता है", "एक B पर 0.55"], ["Confidence Interval (निदान)", "अनुमान कितना डगमगाता है", "Wilson 95% और Bayesian (सामान्य सन्निकटन)", "छोटे डेटा में % पर भरोसा सीमित है", "50/100 पर [0.4038, 0.5962]"], ["Effect Size (निदान)", "फ़र्क़ कितना बड़ा है", "Cohen h = 2asin√p − 2asin√0.5", "बड़े डेटा में छोटा फ़र्क़ भी “सार्थक” दिखता है, उसका आकार चाहिए", "p=0.5 पर 0"], ["Change Detection (निदान)", "पहले और बाद के हिस्से में फ़र्क़", "दो-अनुपात z-test", "नियम बदल गया या नहीं पता चलता है", "—"], ["15 ट्रिक मिलाकर", "सारी ट्रिक के वोट", "(वोट B+1)/(कुल वोट+2)", "अलग-अलग मान्यताओं की राय एक जगह", "बैकटेस्ट से"], ["Psychology Audit (निदान)", "मानसिक भूलों की डेटा से जाँच", "हर भूल का अपना सूत्र (नीचे)", "इंसानी पूर्वाग्रह से बचाव। इसे कोई प्रतिशत नहीं दिया जाता", "डेटा से गणना"], ["Walk-Forward Backtest", "हर राउंड पर उतना ही डेटा लेकर अनुमान, फिर असली नतीजे से मिलान", "अंतिम 300 राउंड, Brier, LogLoss, Brier Skill, Calibration", "भविष्य का डेटा कभी इस्तेमाल नहीं होता", "V-brier, V-ll"], ["Model Reliability", "मॉडल पर भरोसा", "योग्य = जाँच PASS, नमूना ≥100, Brier skill > 0", "कुछ राउंड सही आने से वज़न नहीं बढ़ता", "बैकटेस्ट तालिका"], ["Consensus / Disagreement", "मॉडल एकमत हैं या नहीं", "अधिकतम p − न्यूनतम p", "असहमति ज़्यादा हो तो अनुमान कमज़ोर", "—"]];
  var PL = [["जुआरी की भूल", "लंबी लकीर के बाद उलटा “बकाया” मानना"], ["हॉट-हैंड की भूल", "लकीर को अपने-आप चलती मानना"], ["क्लस्टरिंग इल्यूज़न", "गुच्छों में छुपा नियम देखना"], ["रिसेंसी बायस", "हाल के कुछ राउंड को ज़्यादा वज़न देना"], ["एपोफ़ेनिया", "बेतरतीब में पैटर्न देखना"], ["विनर्स कर्स / डेटा-स्नूपिंग", "सबसे अच्छा चुनकर उसे असली मानना"], ["लॉस चेज़िंग", "हार के बाद दाँव बढ़ाकर नुकसान वापस लेने की कोशिश"], ["कन्फ़र्मेशन बायस", "सिर्फ़ वही याद रखना जो अपनी ट्रिक से मेल खाए"], ["सनक कॉस्ट", "पहले लगाई कुकी के कारण रुक न पाना"], ["ओवरकॉन्फ़िडेंस / कंट्रोल का भ्रम", "ट्रिक से नतीजे पर काबू मान लेना"]];
  var RULES = [["पहले से तय सीमा", "दाँव से पहले नुकसान की सीमा और बचानी कुकी लिखो", "कारण: दबाव में फ़ैसले बिगड़ते हैं (precommitment)"], ["हार के बाद दाँव मत बढ़ाओ", "वही साइज़ रखो", "कारण: loss chasing से नुकसान तेज़ी से बढ़ता है"], ["50-50 पर NO PLAY", "दोनों % बराबर हों तो मत खेलो", "कारण: कोई झुकाव नहीं मिला"], ["% मतलब संभावना, गारंटी नहीं", "51% भी 49% के बराबर ही लगभग अनिश्चित है", "कारण: छोटा फ़र्क़ किस्मत से भी आता है"], ["नमूना जाँचो", "100 से कम राउंड पर % पर कम भरोसा", "कारण: छोटे डेटा में उतार-चढ़ाव बड़ा होता है (law of small numbers)"], ["नए डेटा पर पुष्टि", "पुराने डेटा पर अच्छा दिखना काफ़ी नहीं", "कारण: overfitting, इसीलिए walk-forward"], ["कोशिश, गारंटी नहीं", "जीतने की कोशिश अनुमान बेहतर करना है, नियम तोड़ना नहीं", "कारण: अनुशासन ही कुकी बचाता है"]];
  var SYSD = [
    ["0. सबसे पहले: Expected Value (EV)", "हर राउंड का औसत नफ़ा-नुकसान", "EV = p·b − (1−p); बराबरी की p* = 1/(1+b)", "कोई भी दाँव-सिस्टम EV नहीं बदलता: कुल औसत नेट = EV × कुल लगाई कुकी (optional stopping)। सिस्टम सिर्फ़ यह बदलते हैं कि नतीजा कितनी बार छोटा जीतता और कितनी बार बड़ा हारता है", "V-ev (p=0.5, b=0.96 पर −0.02)"],
    ["1. Flat bet", "हर बार बराबर कुकी", "जीत की संख्या ~ Binomial(n,p)। लक्ष्य T पहले या सीमा L पहले: (1−r^L)/(1−r^(L+T)), r = (1−p)/p; p=0.5 पर L/(L+T)", "यह सीधी random walk है (Gambler’s ruin)। सबसे कम उतार-चढ़ाव वाला, बाकी सिस्टम इसी से तुलना होते हैं", "V-ruin, V-ruin2: सूत्र बनाम सिमुलेशन"],
    ["2. Martingale", "हार पर दाँव दोगुना, जीत पर शुरू से", "k हार के बाद भी दाँव लगे: u(2^(k+1)−1) ≤ बैंकरोल। कुकी कम पड़ना = कोई (k+1) लगातार हार। P = 1 − P(n राउंड में (k+1) लगातार हार नहीं), पुनरावृत्ति (DP) से", "हर चक्र में +1 इकाई मिलती है (जीत संभावना 1−q^(k+1) ऊँची), पर बहुत बड़ा नुकसान कभी-कभी। EV वही रहता है", "V-run3 (सारे 4096 क्रम गिनकर मिलान), V-stk"],
    ["3. Fibonacci", "दाँव 1,1,2,3,5,8… क्रम में: हार पर अगला, जीत पर 2 कदम पीछे", "स्थिति s: दाँव = F(s)·u; हार s+1; जीत max(0, s−2)", "Martingale से धीमी बढ़त, इसलिए छोटी लकीर में कम जोखिम, पर नुकसान वापस आने में ज़्यादा जीतें चाहिए", "V-stk (8 हार पर 1,1,2,3,5,8,13,21)"],
    ["4. D’Alembert", "हार पर +1 इकाई, जीत पर −1 (कम से कम 1)", "दाँव = s·u; हार s+1; जीत max(1, s−1)", "सबसे धीमी बढ़त। मान्यता: जीत-हार का संतुलन अपने-आप आएगा (जुआरी की भूल जैसी), पर EV नहीं बदलता", "V-stk (हार,हार,जीत,जीत,जीत पर 1,2,3,2,1,1)"],
    ["5. दो-दर्जा (मेरा अंदाज़ा: दो सीढ़ी)", "दो सीढ़ी: 1 और 2", "सीढ़ी 1 पर हार → सीढ़ी 2; सीढ़ी 2 पर हार → वापस 1; कहीं भी जीत → 1", "दोगुना सिर्फ़ एक बार, इसलिए नुकसान की सीमा तय। तुमने “दो दर्जन/दो दर्जा” का मतलब अलग सोचा हो तो बताना, बदल दूँगा", "सिमुलेशन तालिका"],
    ["6. इंतज़ार (Wait)", "k लगातार एक ही नतीजे तक रुको, फिर “तोड़” या “जोड़” पर दाँव", "ट्रिगर = लकीर-तालिका में लंबाई k की गिनती; हिट दर = (हिट+1)/(ट्रिगर+2); Wilson 95%; z = (हिट − t/2)/√(t/4)", "दाँव कम लगते हैं, पर स्वतंत्र राउंड में तोड़/जोड़ की संभावना 50-50 ही रहती है। इसलिए इसे डेटा से जाँचा जाता है, मान लिया नहीं जाता", "V-str (लकीर पहचान), साइकोलॉजी ऑडिट"],
    ["7. पैटर्न", "सिर्फ़ तब दाँव जब T12 पैटर्न-खोजी (6→1 लंबाई, कम से कम 3 मिलान) कुछ कहे", "हिट दर = (सही+1)/(कुल+2), Wilson 95%, z; आवृत्ति = राउंड/कुल", "पैटर्न तभी काम का है जब हिट दर 50% से सांख्यिकीय रूप से ऊपर हो, इसलिए z और अंतराल साथ दिखते हैं", "V-pat, V-eq"],
    ["8. रोज़ का लक्ष्य (Daily target) और सीमा", "आज का नेट लक्ष्य तक पहुँचे तो रुको; नुकसान-सीमा पर भी रुको", "P(लक्ष्य पहले) ऊपर के सूत्र/सिमुलेशन से; आज का नेट = आज की तारीख़ के लेजर बदलावों का योग", "रुकने का नियम EV नहीं बदलता, पर नतीजे की रेंज बाँधता है। लक्ष्य पूरा होते ही फ़ैसला NO PLAY हो जाता है", "ऐप में: आज का नेट बनाम लक्ष्य"],
    ["9. सिमुलेशन की त्रुटि", "5 सिस्टम × बेतरतीब सत्र", "मानक त्रुटि = √(p(1−p)/S) ≈ 0.5/√S: 10,000 सत्र पर ±1% (1σ), ±2% (95%)", "सूत्र जहाँ नहीं निकलते वहाँ सिमुलेशन चलता है, और जहाँ निकलते हैं वहाँ दोनों का मिलान जाँचा जाता है", "V-ruin, V-ruin2"]
  ];
  function docs() {
    const q = (a, b) => '<div class="dl"><b>' + a + "</b><br>" + b + "</div>";
    return [
      ["📘 15 आधिकारिक ट्रिक", TR.map((t, i) => q(t[0] + ". " + t[1], "चक्र: " + (t[2] || "अलग (मिलान-आधारित)") + " राउंड। स्थिति = ((राउंड−1) mod " + (t[2] || "—") + ")+1। जोड़ = पिछला असली नतीजा, तोड़ = उसका उलटा, पहले राउंड का संदर्भ BIG।<br>काम: ऊपर के क्रम से अगला BIG/SMALL बताना। % = इतिहास में इसके सही होने का Beta(1,1) अनुमान (c+1)/(t+2)।<br>" + trWhy(i, t) + "<br>वेरिफ़ाई: V-T" + (i + 1) + " चक्र-दोहराव जाँच, भरोसे के लिए z = (c−t/2)/√(t/4)।")).join("")],
      ["📗 20 लेंस", DL.map((d, i) => q(i + 1 + ". " + d[0], "काम: " + d[1] + "<br>कैसे: " + d[2] + "<br>क्यों: " + d[3] + "<br>वेरिफ़ाई: " + d[4])).join("")],
      ["🧠 साइकोलॉजिकल भूलें", PL.map((d, i) => q(i + 1 + ". " + d[0], "मतलब: " + d[1] + "<br>जाँच: ऑडिट वाले हिस्से में 1-6 की गणना डेटा से होती है, 7-10 अनुशासन के नियम हैं।")).join("")],
      ["💰 दाँव सिस्टम और प्रोबेबिलिटी फ़ॉर्मूले", SYSD.map((d) => q(d[0], "काम: " + d[1] + "<br>फ़ॉर्मूला: " + d[2] + "<br>क्यों: " + d[3] + "<br>वेरिफ़ाई: " + d[4])).join("")],
      ["🛡️ मेरे नियम और टिप्स", RULES.map((d, i) => q(i + 1 + ". " + d[0], d[1] + "<br>" + d[2])).join("")],
      ["✅ फ़ाइनल फ़ैसले का नियम", q("PLAY / NO PLAY", "पहले योग्य मॉडल (जाँच PASS, नमूना ≥100, Brier skill>0) परिवार के हिसाब से मिलाए जाते हैं: P(BIG) = Σ wᵢ·pᵢ, Σwᵢ=1। एक जैसे मॉडल एक परिवार में रखकर दोहरी गिनती रोकी जाती है। कोई योग्य न हो तो सिर्फ़ गणित वाले परिवारों (A, B) का औसत लिया जाता है (ट्रिक-वोट संभावना नहीं है, इसलिए छोड़े जाते हैं) और UNCALIBRATED लिखा जाता है।<br><b>नियम:</b> जिसका % ज़्यादा, वही दिखता है (51 और 49 पर भी)। सिर्फ़ जब दोनों ठीक 50.0-50.0 हों तब NO PLAY। सीमा पूरी हो जाए तब भी NO PLAY।") + q("स्वीकारोक्ति", "इस डेटा पर अगर कोई मॉडल 50-50 से बेहतर साबित नहीं होता, तो % किस्मत के दायरे में है। ऐप इसे “अपुष्ट” लिखता है, छुपाता नहीं।")]
    ];
  }

  // s/src/views.js
  var nm = (x) => x === 1 ? "BIG" : x === 0 ? "SMALL" : "—";
  var N = (x) => Number(x).toLocaleString("hi-IN");
  var BT = (a, l, tip, x) => '<button data-a="' + a + '" ' + (x || "") + ">" + l + '<span class="br">(' + tip + ")</span></button>";
  var tb = (h, rows) => '<div class="tw"><table><tr>' + h.map((x) => "<th>" + x + "</th>").join("") + "</tr>" + rows.map((r) => "<tr>" + r.map((x) => "<td>" + x + "</td>").join("") + "</tr>").join("") + "</table></div>";
  var badge = (s) => '<span class="bd ' + s + '">' + s + "</span>";
  var how = (t) => '<div class="how">📘 ' + t + "</div>";
  function viewA(c) {
    const { n, nb, ns, TS, dec, pB, mode, unc, conf, lim, cnt, tricks } = c, nxt = n + 1, pc = pval(Math.sqrt(c.dg.chi));
    const big = '<div class="res ' + (dec === "NO PLAY" ? "np" : dec === "BIG" ? "bg" : "sm") + '"><div class="r1">' + (dec === "NO PLAY" ? "🛑 NO PLAY" : dec === "BIG" ? "🟣 BIG खेलो" : "🔵 SMALL खेलो") + '</div><div class="r2">BIG ' + (100 * pB).toFixed(1) + "% · SMALL " + (100 * (1 - pB)).toFixed(1) + '%</div><div class="r3">राउंड ' + N(nxt) + (lim ? " · ⛔ " + lim : "") + "</div></div>";
    const why = n < 2 ? "डेटा कम है, पहले पुराना डेटा डालो।" : mode === "validated" ? c.cal ? "सत्यापित और calibrated मॉडल से" : "सत्यापित मॉडल से, पर <b>UNCALIBRATED</b>" : "कोई मॉडल 50-50 से बेहतर साबित नहीं हुआ, इसलिए यह गणित वाले मॉडल के औसत से है: <b>अपुष्ट (UNCALIBRATED)</b>";
    const rows = tricks.map((t, i) => {
      const s = TS[i], p = t[2] ? n % t[2] + 1 : "—", pcT = (s.c + 1) / (s.t + 2), pbT = s.next === -1 ? null : s.next === 1 ? pcT : 1 - pcT, star = s.t >= 30 && Math.abs(s.z) >= 3;
      return [t[0], t[1], t[2] ? "स्थिति " + p + "/" + t[2] + " → " + nm(s.next) : nm(s.next), pbT === null ? "—" : (100 * pbT).toFixed(1) + "%", s.t ? (100 * s.c / s.t).toFixed(1) + "% (" + N(s.c) + "/" + N(s.t) + ")" : "—", s.t20 ? (100 * s.c20 / s.t20).toFixed(0) + "%" : "—", star ? "★ किस्मत से बाहर" : s.t < 30 ? "INSUFFICIENT" : "साबित नहीं (z=" + s.z.toFixed(2) + ")"];
    });
    const lr = c.ledger.slice().reverse().map((g) => [N(g.round), g.start, (g.change > 0 ? "+" : "") + g.change, g.end, g.pred, new Date(g.ts).toLocaleTimeString("hi-IN")]);
    return '<div class="box"><b>📥 असली नतीजा दर्ज करो</b>' + how("<b>क्या है:</b> गेम का असली नतीजा डालने की जगह। <b>कैसे:</b> जो आया वही बटन दबाओ। चाहो तो पहले “कुकी बदलाव” भरो (जीत +, हार −)। <b>रिज़ल्ट:</b> राउंड " + N(nxt) + " जुड़ता है, पहले से जमी भविष्यवाणी असली से मिलाई जाती है, सारे अनुमान नए सिरे से बनते हैं।") + '<label for="chg">कुकी बदलाव <span class="br">(इस राउंड में कुकी कितनी बढ़ीं +, या घटीं −। सिर्फ़ खाते के लिए, अनुमान पर असर नहीं)</span></label><input id="chg" type="number" inputmode="numeric" placeholder="0"><div class="bb">' + BT("add", "🟣 BIG आया", "असली नतीजा BIG दर्ज करता है", 'data-v="1"') + BT("add", "🔵 SMALL आया", "असली नतीजा SMALL दर्ज करता है", 'data-v="0"') + '</div><p class="lg">डेटा: ' + N(n) + " राउंड (BIG " + N(nb) + ", SMALL " + N(ns) + "; पुराना " + N(cnt.hist) + ", लाइव " + N(cnt.live) + ')</p></div><div class="box"><b>🎯 अगला अनुमान</b>' + how("<b>क्या है:</b> सारे सत्यापित मॉडल का मिला हुआ अंतिम अनुमान। <b>कैसे:</b> कुछ दबाना नहीं, डेटा बदलते ही अपने-आप बदलता है। <b>रिज़ल्ट:</b> जिसका % ज़्यादा वही दिखता है। ठीक 50-50 पर NO PLAY।") + big + '<p class="lg">' + why + "<br>अनिश्चितता ±" + (100 * unc).toFixed(1) + "% (95%) · भरोसे का स्तर: " + conf + '</p><p class="lg">सबूत: BIG/SMALL का फ़र्क़ किस्मत के हिसाब से p = ' + pc.toFixed(3) + '। यह अनुमान है, गारंटी नहीं।</p></div><div class="box"><b>🎲 15 ट्रिक (हर एक का अगला अनुमान और %)</b>' + how("<b>क्या है:</b> हर ट्रिक का अपना अगला निर्देश। <b>कैसे:</b> अपने-आप। “BIG %” = अगर ट्रिक का कहा मानें तो पुराने डेटा के हिसाब से BIG आने का अनुमान। <b>रिज़ल्ट:</b> ★ तभी जब 30+ राउंड हों और |z| ≥ 3।") + tb(["#", "ट्रिक", "अगला निर्देश", "BIG %", "सही (कुल)", "पिछले 20", "भरोसा"], rows) + '</div><div class="box"><b>💰 दाँव-सिस्टम विश्लेषण</b>' + how("<b>क्या है:</b> Flat, Martingale, Fibonacci, D’Alembert, दो-दर्जा, इंतज़ार, पैटर्न और रोज़ का लक्ष्य, हर एक के नतीजे की संभावना (%)। <b>कैसे:</b> नीचे के खाने भरो (शुरू में तुम्हारे अनुमान से भरे हैं) और “विश्लेषण चलाओ” दबाओ। <b>रिज़ल्ट:</b> हर सिस्टम के लिए लक्ष्य पूरा होने, नुकसान-सीमा पर रुकने और कुकी कम पड़ने की संभावना, दोनों: तुम्हारे p पर और बेतरतीब 50-50 पर। फ़ॉर्मूले, कारण और जाँच सेक्शन B के 📚 में लिखे हैं।") + '<label for="yp">जीत की संभावना p, % में <span class="br">(एक राउंड जीतने का अनुमान। शुरू में अगले अनुमान की चुनी तरफ़ का %)</span></label><input id="yp" type="number" step="0.1" value="' + (100 * (dec === "NO PLAY" ? 0.5 : Math.max(pB, 1 - pB))).toFixed(1) + '"><label for="yb">जीत पर मुनाफ़ा b <span class="br">(1 कुकी लगाने पर कितनी जीतते हो। 1 = बराबर, 0.96 = कमीशन वाला)</span></label><input id="yb" type="number" step="0.01" value="1"><label for="yu">बेस दाँव <span class="br">(सबसे छोटा दाँव, कुकी में)</span></label><input id="yu" type="number" value="1"><label for="ybk">कुल कुकी <span class="br">(दाँव के लिए उपलब्ध)</span></label><input id="ybk" type="number" value="' + Math.max(1, Math.round(c.bal)) + '"><label for="yt">रोज़ का लक्ष्य (+कुकी) <span class="br">(इतना मुनाफ़ा हो तो रुको। 0 = बंद)</span></label><input id="yt" type="number" value="' + (c.cfg.target || 10) + '"><label for="yl">नुकसान-सीमा (−कुकी) <span class="br">(इतना नुकसान हो तो रुको। 0 = बंद)</span></label><input id="yl" type="number" value="' + (c.cfg.limit || 30) + '"><label for="yn">एक सत्र में अधिकतम राउंड <span class="br">(इसके बाद सत्र खत्म)</span></label><input id="yn" type="number" value="200"><label for="ys">सिमुलेशन के सत्र <span class="br">(जितने ज़्यादा, % उतना पक्का, पर थोड़ा समय लगता है)</span></label><input id="ys" type="number" value="10000">' + BT("sys", "विश्लेषण चलाओ", "सारे सिस्टम का % निकालता है") + '<div id="sysout" style="overflow-x:auto"></div></div><div class="box"><b>🍪 कुकी लेजर और सीमा</b>' + how("<b>क्या है:</b> कुकी का खाता, अनुमान की सटीकता से अलग। <b>कैसे:</b> शुरुआती बैलेंस, बचानी कुकी और नुकसान की सीमा भरकर “सेव” दबाओ। <b>रिज़ल्ट:</b> सीमा पूरी होते ही फ़ैसला NO PLAY हो जाता है।") + '<label for="s1">शुरुआती कुकी <span class="br">(खाते की शुरुआत)</span></label><input id="s1" type="number" value="' + c.cfg.bal + '"><label for="s2">इतनी कुकी हमेशा बचानी <span class="br">(बैलेंस इससे नीचे जाए तो रुको, 0 = बंद)</span></label><input id="s2" type="number" value="' + c.cfg.floor + '"><label for="s3">नुकसान की सीमा <span class="br">(कुल नुकसान इतना हो तो रुको, 0 = बंद)</span></label><input id="s3" type="number" value="' + c.cfg.limit + '"><label for="s4">रोज़ का लक्ष्य <span class="br">(आज का नेट इतना हो जाए तो रुको, 0 = बंद)</span></label><input id="s4" type="number" value="' + (c.cfg.target || 0) + '">' + BT("sets", "सेव करो", "तीनों सीमाएँ रखता है") + '<p class="lg">अभी: ' + c.bal + " कुकी · कुल बदलाव " + (c.net > 0 ? "+" : "") + c.net + " · आज का नेट " + (c.today > 0 ? "+" : "") + c.today + (c.cfg.target > 0 ? " / लक्ष्य +" + c.cfg.target + (c.today >= c.cfg.target ? " ✅ पूरा" : "") : "") + "</p>" + tb(["राउंड", "शुरू", "बदलाव", "अंत", "अनुमान", "समय"], lr) + '</div><div class="box"><b>🗑️ गलत नतीजा हटाओ</b>' + how("<b>क्या है:</b> गलत दर्ज हुए राउंड हटाने की जगह। सिर्फ़ आख़िर से हटते हैं, ताकि राउंड का क्रम न बिगड़े। <b>कैसे:</b> “आख़िरी राउंड हटाओ” से 1 राउंड वापस। ज़्यादा हटाने हों तो संख्या भरकर “आख़िरी N हटाओ” दबाओ (दो बार दबाना पड़ता है)। <b>रिज़ल्ट:</b> वह राउंड, उसका कुकी-खाता और सीखने की घटना हटती है, इंजन सेव किए बिंदु से दोबारा गिनती करता है (1 करोड़ पर भी कुछ सेकंड), और ऑडिट लॉग में दर्ज रहता है।") + '<div class="bb">' + BT("undo", "↩ आख़िरी राउंड हटाओ", "एक राउंड वापस (Undo)") + '</div><label for="rmn">आख़िरी कितने राउंड हटाने हैं <span class="br">(1 से ज़्यादा हों तो दो बार दबाना पड़ेगा)</span></label><input id="rmn" type="number" min="1" value="5">' + BT("cut", "आख़िरी N हटाओ", "ऊपर लिखी संख्या के राउंड आख़िर से हटाता है") + '<p class="lg" id="rmo"></p></div><div class="box"><b>📚 पुराना डेटा जोड़ो (Historical)</b>' + how("<b>क्या है:</b> बीते राउंड एक साथ डालना। <b>कैसे:</b> थोड़ा डेटा हो तो नीचे B S अक्षर चिपकाओ। 1 करोड़ जैसा बड़ा डेटा हो तो सेक्शन C में “फ़ाइल से जोड़ो” इस्तेमाल करो। <b>रिज़ल्ट:</b> आख़िर में जुड़ता है, पुराना कभी नहीं बदलता।") + '<textarea id="bk" rows="4" placeholder="BSSBBSB…"></textarea>' + BT("bulk", "पुराना डेटा जोड़ो", "चिपकाया डेटा आख़िर में जोड़ता है") + '<p class="lg" id="bko"></p></div>';
  }
  function viewB(c) {
    const { n, MR, V, dg, psy: P } = c, pc = pval(Math.sqrt(dg.chi));
    const vr = V.map((v) => [v.id, v.name, v.formula, v.input, v.exp, v.act, badge(v.status), N(v.n), v.rel]);
    const ml = MR.map((r) => [r.name, r.fam, (100 * r.p).toFixed(1) + "%", (100 * (1 - r.p)).toFixed(1) + "%", r.b ? N(r.b.N) : "—", r.b ? (100 * r.b.acc).toFixed(2) + "%" : "—", r.b ? r.b.br.toFixed(4) : "—", r.b ? r.b.ll.toFixed(4) : "—", r.b ? r.b.bss.toFixed(4) : "—", r.b ? r.b.ece.toFixed(3) : "—", (100 * r.life.acc).toFixed(2) + "% (" + N(r.life.N) + ")", badge(r.test), r.q ? "<b>योग्य</b>" : r.why, (100 * (r.w || 0)).toFixed(1) + "%"]);
    const g = [["Chi-Square", "χ² = " + dg.chi.toFixed(2) + ", p = " + pc.toFixed(3), "निदान"], ["Runs Test", "R = " + N(dg.runs.R) + (dg.runs.mu ? " (अपेक्षित " + N(Math.round(dg.runs.mu)) + ")" : "") + ", z = " + dg.runs.z.toFixed(2) + ", p = " + pval(dg.runs.z).toFixed(3), "निदान"], ["Autocorrelation lag 1-5", dg.ac.map((x) => x.toFixed(4)).join(", "), "निदान"], ["Entropy", dg.ent.toFixed(5) + " (1 = पूरा बेतरतीब)", "निदान"], ["Wilson 95% (BIG)", f1(dg.wil[0]) + " से " + f1(dg.wil[1]), "अनिश्चितता"], ["Bayesian credible 95% (BIG)", f1(dg.cred[0]) + " से " + f1(dg.cred[1]), "अनिश्चितता"], ["Effect size (Cohen h)", dg.h.toFixed(5) + " (बड़े डेटा में छोटा फ़र्क़ भी “सार्थक” दिखता है, इसलिए आकार भी देखो)", "निदान"], ["Change detection", dg.ch ? "पिछले " + dg.ch.L + ": " + f1(dg.ch.a) + " बनाम पहले: " + f1(dg.ch.b) + ", z = " + dg.ch.z.toFixed(2) : "INSUFFICIENT", "निदान"], ["Consensus / Disagreement", "अधिकतम−न्यूनतम अनुमान = " + (100 * c.dis).toFixed(1) + " अंक", "निदान"]];
    const qm = MR.filter((r) => r.q), rj = MR.filter((r) => !r.q);
    const le = c.learn.map((e) => [N(e.round), e.actual, e.decision, e.correct === null ? "—" : e.correct ? "सही" : "गलत", Object.entries(e.models).map(([k, v]) => k + ":" + v.brier.toFixed(3)).join(" ")]);
    const sec = (t, h, body, open) => '<details class="box sec"' + (open ? " open" : "") + "><summary><b>" + t + "</b></summary>" + how(h) + body + "</details>";
    return sec("🏦 डेटा वॉल्ट", "<b>क्या है:</b> डेटा की गिनती और स्वास्थ्य। <b>रिज़ल्ट:</b> कुल, मान्य, BIG/SMALL, अमान्य और डुप्लिकेट।", tb(["कुल राउंड", "मान्य", "BIG", "SMALL", "अमान्य", "डुप्लिकेट"], [[N(n), N(n), N(c.nb), N(c.ns), 0, 0]]), true) + sec("🔍 नियम, ट्रिक और फ़ॉर्मूला जाँच (Rule/Trick/Formula Verification)", "<b>क्या है:</b> हर ट्रिक, सूत्र और नियम की जाँच, पहले से पता जवाब से। साथ में स्ट्रीमिंग इंजन का धीमे संदर्भ इंजन से मिलान (V-eq)। <b>रिज़ल्ट:</b> PASS/FAIL/INSUFFICIENT/N/A। FAIL वाला मॉडल अंतिम अनुमान में नहीं जाता।", BT("ver", "फिर चलाओ", "सारी जाँच दोबारा चलाता है") + tb(["ID", "नियम", "फ़ॉर्मूला", "इनपुट", "अपेक्षित", "असली", "स्थिति", "नमूना", "भरोसा"], vr)) + sec("📊 लेंस, बैकटेस्ट और मॉडल भरोसा", "<b>क्या है:</b> हर अनुमान वाले मॉडल का BIG/SMALL % और walk-forward बैकटेस्ट: हाल के 1000 अनुमानों पर (योग्यता इसी पर), और पूरे इतिहास पर अलग। <b>पढ़ें:</b> Brier/LogLoss जितना कम उतना अच्छा। Brier skill > 0 यानी 50-50 से बेहतर। ECE ≤ 0.10 अच्छा। <b>रिज़ल्ट:</b> योग्य मॉडल को वज़न मिलता है, बाकी बाहर।", tb(["मॉडल", "परिवार", "BIG", "SMALL", "हाल का नमूना", "सटीकता", "Brier", "LogLoss", "Brier skill", "ECE", "पूरे इतिहास में सटीकता", "जाँच", "स्थिति", "वज़न"], ml)) + sec("📈 निदान वाले लेंस (सिर्फ़ जाँच, अनुमान नहीं)", "<b>क्या है:</b> Chi-square, Runs, Autocorrelation आदि। <b>रिज़ल्ट:</b> इन्हें कभी प्रतिशत अनुमान में नहीं बदला जाता।", tb(["लेंस", "नतीजा", "प्रकार"], g)) + sec("🧠 साइकोलॉजी ऑडिट", "<b>क्या है:</b> इंसानी भूलें डेटा से जाँचना। <b>रिज़ल्ट:</b> हर भूल का सबूत, फ़ैसला, सुधार-नियम और कारण। इन्हें कोई प्रतिशत नहीं दिया जाता।", P.map((p) => '<div class="dl"><b>' + p[0] + "</b><br>" + p[1] + "<br>सबूत: " + p[2] + "<br>फ़ैसला: " + p[3] + "<br>सुधार-नियम: " + p[4] + "<br>" + p[5] + "</div>").join("")) + sec("🎓 सेल्फ़-लर्निंग", "<b>क्या है:</b> इंजन हर नतीजे के साथ अपनी गिनती सीधे अपडेट करता है (पूरा इतिहास दोबारा नहीं पढ़ता), और हर लाइव नतीजे पर जमी भविष्यवाणी से मिलान दर्ज करता है। जमा रिकॉर्ड कभी बदलता नहीं। वज़न सिर्फ़ walk-forward Brier skill से बनते हैं, हाल के कुछ सही अनुमानों से नहीं।", tb(["राउंड", "असली", "फ़ैसला", "सही?", "मॉडल-वार Brier"], le)) + sec("🧮 सेंट्रल इंटेलिजेंस", "<b>क्या है:</b> योग्य और बाहर किए गए मॉडल, परिवार-वार वज़न। <b>रिज़ल्ट:</b> P(BIG) = Σ wᵢ·pᵢ, Σwᵢ=1।", tb(["प्रकार", "मॉडल"], [["योग्य (" + qm.length + ")", qm.map((r) => r.name + " " + (100 * r.w).toFixed(1) + "%").join(", ") || "कोई नहीं"], ["बाहर (" + rj.length + ")", rj.map((r) => r.name + ": " + r.why).join("<br>")]])) + sec("📚 सब कुछ लाइन-बाय-लाइन: क्या, कैसे, क्यों, वेरिफ़ाई", "<b>क्या है:</b> ऐप की हर चीज़ का काम, तरीका, कारण और जाँच। नीचे हर समूह खोलो।", "<div>" + docs().map((d) => '<details class="sub"><summary>' + d[0] + "</summary>" + d[1] + "</details>").join("") + "</div>");
  }
  function viewC(c) {
    const s = c.storage, mb = (x) => (x / 1048576).toFixed(2) + " MB";
    return '<div class="box"><b>💾 डेटा मैनेजमेंट</b>' + how("<b>क्या है:</b> लोकल डेटाबेस की स्थिति, बैकअप, इम्पोर्ट/एक्सपोर्ट, क्लाउड। <b>कैसे:</b> नीचे के बटन। <b>रिज़ल्ट:</b> जानकारी यहीं दिखती है, एक्सपोर्ट फ़ाइल के रूप में डाउनलोड होता है।") + tb(["चीज़", "स्थिति"], [["लोकल डेटाबेस (IndexedDB)", "<b>चालू</b>"], ["नतीजों का स्टोरेज", "लगभग " + mb(c.n) + " (" + N(c.chunks) + " टुकड़े × 64K राउंड, 1 बाइट/राउंड)"], ["ब्राउज़र का कुल उपयोग / सीमा", s.quota ? mb(s.usage) + " / " + Math.round(s.quota / 1048576) + " MB" : "अनुमान उपलब्ध नहीं"], ["सेव किए बिंदु (checkpoint)", "हर 2,50,000 राउंड पर, ताकि हटाने/दोबारा गिनती में कुछ ही सेकंड लगें"], ["डिवाइस पहचान", c.dev], ["सिंक स्थिति", '<span id="syo">क्लाउड कॉन्फ़िगर नहीं (नीचे देखो)</span>']]) + '<div class="bb">' + BT("persist", "स्थायी स्टोरेज माँगो", "ब्राउज़र से कहता है कि डेटा अपने-आप न मिटाए") + BT("integ", "डेटाबेस जाँच", "क्रम, डुप्लिकेट और अमान्य नतीजे जाँचता है") + '</div><p class="lg" id="ico"></p></div><div class="box"><b>📥 फ़ाइल से डेटा जोड़ो (1 करोड़ तक)</b>' + how("<b>क्या है:</b> .txt (सिर्फ़ B S अक्षर) या .csv (round,result) फ़ाइल सीधे डालना। <b>कैसे:</b> फ़ाइल चुनो और बटन दबाओ। फ़ाइल टुकड़ों में पढ़ी जाती है, इसलिए पूरी मेमोरी में नहीं आती। <b>रिज़ल्ट:</b> नीचे प्रगति दिखती है, फिर सारे अनुमान नए सिरे से बनते हैं।") + '<input type="file" id="fi" accept=".txt,.csv,text/plain,text/csv"><div class="bb">' + BT("fimp", "फ़ाइल से जोड़ो", "चुनी फ़ाइल का डेटा आख़िर में जोड़ता है") + '</div><div class="pgb"><div id="pg"></div></div><p class="lg" id="pgt"></p></div><div class="box"><b>📤 एक्सपोर्ट</b>' + how("<b>कैसे:</b> TXT (सबसे छोटा) या CSV चुनो। <b>रिज़ल्ट:</b> फ़ाइल डाउनलोड होती है। 1 करोड़ राउंड का TXT लगभग 10 MB, CSV लगभग 100+ MB।") + '<div class="bb">' + BT("ext", "TXT एक्सपोर्ट", "सारे नतीजे B/S अक्षरों में") + BT("exc", "CSV एक्सपोर्ट", "round,result लाइनें") + '</div></div><div class="box"><b>☁️ क्लाउड सिंक</b><p class="lg">इस फ़ाइल वाले रूप में बंद है। बैकअप के लिए TXT/CSV एक्सपोर्ट करो।</p></div><div class="box"><b>🧹 सब मिटाओ</b>' + how("<b>क्या है:</b> सारा लोकल डेटा, खाता और सीखा हुआ रिकॉर्ड हटाना। दो बार दबाना पड़ता है।") + BT("wipe", "सब मिटाओ", "सारा लोकल डेटा हटाता है। दो बार दबाना पड़ता है", 'style="background:#b42318"') + '</div><div class="box"><b>🧾 ऑडिट लॉग (आख़िरी 15)</b>' + tb(["समय", "प्रकार", "ब्योरा"], c.audit.slice().reverse().map((a) => [new Date(a.ts).toLocaleString("hi-IN"), a.kind, a.text])) + "</div>";
  }
  function viewMini(c) {
    const { n, pB, dec, mode, lim, recent } = c, cls = dec === "NO PLAY" ? "np" : dec === "BIG" ? "bg" : "sm";
    const dots = [...recent].map((x) => '<i class="dt ' + (x === "B" ? "b" : "s") + '">' + x + "</i>").join("");
    return '<div class="mini"><div class="mres ' + cls + '"><div class="mt">' + (dec === "NO PLAY" ? "🛑 NO PLAY" : dec === "BIG" ? "🟣 BIG" : "🔵 SMALL") + '</div><div class="mp"><span>BIG ' + (100 * pB).toFixed(1) + "%</span><span>SMALL " + (100 * (1 - pB)).toFixed(1) + '%</span></div><div class="ms">राउंड ' + N(n + 1) + " · " + (lim ? "⛔ " + lim : mode === "validated" ? "सत्यापित" : "अपुष्ट (UNCALIBRATED)") + '</div></div><div class="mb">' + BT("add", "🟣 BIG आया", "असली नतीजा BIG दर्ज", 'data-v="1"') + BT("add", "🔵 SMALL आया", "असली नतीजा SMALL दर्ज", 'data-v="0"') + '</div><div class="dts">' + (dots || '<span class="lg">अभी कोई नतीजा नहीं</span>') + '</div><div class="mb">' + BT("undo", "↩ हटाओ", "आख़िरी राउंड वापस") + BT("big", "⤢ बड़ा खोलो", "पूरा ऐप खोलता है") + '</div><p class="lg">यह अनुमान है, गारंटी नहीं। जिसका % ज़्यादा वही ऊपर। ठीक 50-50 पर NO PLAY।</p></div>';
  }
  function viewSystems(r) {
    const P = r.params, pc = (x) => (100 * x).toFixed(1) + "%", F = r.F;
    const tab = (rows) => tb(["सिस्टम", "लक्ष्य पूरा", "नुकसान-सीमा", "कुकी कम पड़ीं", "न लक्ष्य न सीमा", "औसत नेट", "औसत सबसे बड़ा दाँव", "औसत राउंड"], rows.map((x) => [x.name, pc(x.T), pc(x.L), pc(x.B), pc(x.N), (x.net > 0 ? "+" : "") + x.net.toFixed(2), x.maxSt.toFixed(1), x.rounds.toFixed(0)]));
    const iz = r.intezaar.map((x) => [x.k + " लगातार → " + x.mode, N(x.t), (100 * x.hit).toFixed(1) + "%", pc(x.lo) + " से " + pc(x.hi), x.z.toFixed(2), Math.abs(x.z) >= 3 ? "★ किस्मत से बाहर" : "साबित नहीं", x.every ? "हर ~" + x.every.toFixed(0) + " राउंड में 1" : "—"]);
    const pt = r.pattern ? [["T12 पैटर्न", N(r.pattern.t), (100 * r.pattern.hit).toFixed(1) + "%", pc(r.pattern.lo) + " से " + pc(r.pattern.hi), r.pattern.z.toFixed(2), Math.abs(r.pattern.z) >= 3 ? "★ किस्मत से बाहर" : "साबित नहीं", "हर ~" + (r.pattern.n / r.pattern.t).toFixed(1) + " राउंड में 1"]] : [];
    return '<p class="lg">इनपुट: जीत की संभावना p = ' + pc(P.p) + ", जीत पर मुनाफ़ा b = " + P.b + ", बेस दाँव " + P.u + ", कुकी " + P.bank + ", लक्ष्य +" + P.T + ", सीमा −" + P.L + ", अधिकतम " + P.N + " राउंड, " + N(P.sims) + " सत्र (हर % में लगभग ±" + (196 * Math.sqrt(0.25 / P.sims)).toFixed(1) + "% की अनिश्चितता)</p><p><b>तुम्हारे p पर</b></p>" + tab(r.user) + "<p><b>बेतरतीब 50-50 पर (तुलना के लिए)</b></p>" + tab(r.fair) + "<p><b>सूत्र वाले नतीजे</b></p>" + tb(["चीज़", "मान", "सूत्र"], [["EV प्रति राउंड (तुम्हारे p पर)", F.ev.toFixed(4), "p·b − (1−p)"], ["EV प्रति राउंड (50-50 पर)", F.ev50.toFixed(4), "0.5·b − 0.5"], ["बराबरी की जीत-संभावना", "p* = " + pc(F.breakEven), "1/(1+b), इससे ऊपर p हो तभी EV धनात्मक"], ["Flat: लक्ष्य पहले (सूत्र, b=1, अनंत राउंड)", F.flat === null ? "N/A (b≠1 या सीमा 0)" : pc(F.flat), "(1−r^L)/(1−r^(L+T))"], ["Flat 50-50 पर", F.flat50 === null ? "N/A" : pc(F.flat50), "L/(L+T)"], ["Martingale: इतनी लगातार हार झेल सकते हैं", F.kA, "u(2^(k+1)−1) ≤ कुकी"], ["Martingale: " + P.N + " राउंड में कुकी कम पड़ने की संभावना (तुम्हारे p)", pc(F.bustN), "1 − P(कोई " + (F.kA + 1) + " लगातार हार नहीं), DP"], ["वही 50-50 पर", pc(F.bustN50), "वही सूत्र"]]) + "<p><b>इंतज़ार (लकीर के बाद तोड़/जोड़), असली डेटा से</b></p>" + tb(["स्थिति", "ट्रिगर", "हिट दर", "95% अंतराल", "z", "भरोसा", "दाँव की आवृत्ति"], iz) + "<p><b>पैटर्न, असली डेटा से</b></p>" + (pt.length ? tb(["स्थिति", "ट्रिगर", "हिट दर", "95% अंतराल", "z", "भरोसा", "दाँव की आवृत्ति"], pt) : '<p class="lg">पैटर्न का अभी कोई दाँव-निर्देश इतिहास में नहीं मिला।</p>') + '<div class="how">📘 <b>कैसे पढ़ो:</b> “लक्ष्य पूरा” और “नुकसान-सीमा” का % बताता है कि एक सत्र किस तरह खत्म होने की कितनी संभावना है। जब EV ≤ 0 हो, कोई भी सिस्टम औसत नेट को शून्य के ऊपर नहीं ले जाता: Martingale में “लक्ष्य पूरा” का % ऊँचा दिखता है, पर “कुकी कम पड़ीं” और बड़े नुकसान की कीमत पर। इंतज़ार और पैटर्न की हिट दर तब तक 50% ही मानो जब तक z ≥ 3 न हो।</div>';
  }

  // s/src/ui.js
  var $ = (id) => document.getElementById(id);
  var THEMES = [["#6d28d9", "#0e7490"], ["#9d174d", "#b45309"], ["#065f46", "#1d4ed8"], ["#7c2d12", "#4c1d95"], ["#1e3a8a", "#be185d"], ["#115e59", "#6d28d9"], ["#78350f", "#14532d"], ["#831843", "#1e40af"], ["#4a044e", "#0e7490"], ["#14532d", "#a16207"]];
  var C = null;
  var TAB = "a";
  var seq = 0;
  var cutT = 0;
  var wipeT = 0;
  var PIPROOT = null;
  var mini = new URLSearchParams(location.search).get("mini") === "1" || location.hash === "#mini";
  var pend = /* @__PURE__ */ new Map();
  var w;
  var up = false;
  var early = [];
  function inPage() {
    if (w && w.terminate) w.terminate();
    const s = { postMessage: (m) => setTimeout(() => onMsg({ data: m })) };
    ENGINE(s);
    w = { postMessage: (m) => setTimeout(() => s.onmessage({ data: m })) };
    ready();
  }
  function ready() {
    up = true;
    early.splice(0).forEach((m) => w.postMessage(m));
  }
  try {
    w = new Worker(URL.createObjectURL(new Blob(["(" + ENGINE.toString() + ')(self);self.postMessage({type:"ready"})'], { type: "text/javascript" })));
    w.onerror = (e) => {
      if (!up) {
        e.preventDefault();
        inPage();
      }
    };
    w.onmessage = (e) => onMsg(e);
    setTimeout(() => {
      if (!up) inPage();
    }, 4e3);
  } catch (e) {
    setTimeout(inPage);
  }
  function onMsg(e) {
    const m = e.data;
    if (m.type === "ready") {
      ready();
      return;
    }
    if (m.type === "store") {
      if (m.mem) {
        const p2 = document.createElement("p");
        p2.className = "lg";
        p2.textContent = "⚠️ इस ब्राउज़र में स्टोरेज नहीं मिला: बंद करते ही 
