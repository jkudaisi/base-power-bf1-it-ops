/* zpl.js — lightweight ZPL II parser, validator and SVG renderer for the BF1 Label Lab.
   Code 128 bars are encoded for real (subsets B/C + GS1 FNC1). The QR matrix is a deterministic
   visual approximation (finder, timing and alignment patterns are correct; data modules are illustrative). */
(function (root) {
  "use strict";

  const C128 = ("212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 " +
    "123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 " +
    "131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 " +
    "213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 " +
    "112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 " +
    "421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112").split(" ");

  function encode128(raw) {
    let s = String(raw), fnc1 = false;
    if (s.startsWith(">;>8")) { fnc1 = true; s = s.slice(4); }
    s = s.replace(/>[0-9:;<=>8]/g, "");
    const codes = [];
    let invalid = null;
    const allDigits = /^\d+$/.test(s) && s.length % 2 === 0 && s.length >= 4;
    if (allDigits) {
      codes.push(105);
      if (fnc1) codes.push(102);
      for (let i = 0; i < s.length; i += 2) codes.push(parseInt(s.substr(i, 2), 10));
    } else {
      codes.push(104);
      if (fnc1) codes.push(102);
      for (const ch of s) {
        const c = ch.charCodeAt(0);
        if (c < 32 || c > 126) { invalid = ch; continue; }
        codes.push(c - 32);
      }
    }
    let sum = codes[0];
    for (let i = 1; i < codes.length; i++) sum += codes[i] * i;
    codes.push(sum % 103, 106);
    const widths = codes.map((c) => C128[c]).join("").split("").map(Number);
    const modules = widths.reduce((a, b) => a + b, 0);
    const hr = fnc1 && s.startsWith("00") ? "(00)" + s.slice(2) : s;
    return { widths, modules, hr, invalid, subset: allDigits ? "C" : "B", codes };
  }

  function qrSize(data) {
    const n = String(data).length;
    return n <= 14 ? 21 : n <= 32 ? 25 : n <= 53 ? 29 : n <= 78 ? 33 : 37;
  }

  function qrMatrix(data) {
    const n = qrSize(data);
    const m = Array.from({ length: n }, () => Array(n).fill(null));
    const finder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const R = r0 + r, C = c0 + c;
        if (R < 0 || C < 0 || R >= n || C >= n) continue;
        m[R][C] = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
      }
    };
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    for (let i = 8; i < n - 8; i++) { m[6][i] = i % 2 === 0; m[i][6] = i % 2 === 0; }
    if (n > 21) { const a = n - 7; for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) m[a + r][a + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1; }
    m[n - 8][8] = true;
    let h = 2166136261;
    for (const ch of String(data)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    let x = (h >>> 0) || 1;
    const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c] === null) m[r][c] = rnd() < 0.5;
    return m;
  }

  function tokenize(src) {
    const toks = [], stray = [];
    let i = 0, line = 1;
    const n = src.length;
    while (i < n) {
      const c = src[i];
      if (c === "^" || c === "~") {
        const start = i, ln = line;
        let cmd, p;
        const c1 = (src[i + 1] || "").toUpperCase();
        if (c === "^" && c1 === "A") { cmd = "A"; p = i + 2; } else { cmd = src.substr(i + 1, 2).toUpperCase(); p = i + 3; }
        let j = p;
        while (j < n && src[j] !== "^" && src[j] !== "~") j++;
        const raw = src.slice(p, j);
        const nl = raw.search(/\r?\n/);
        const first = nl === -1 ? raw : raw.slice(0, nl);
        const rest = nl === -1 ? "" : raw.slice(nl);
        for (let k = i; k < j; k++) if (src[k] === "\n") line++;
        if (rest.trim()) {
          const before = src.slice(i, p + nl).split("\n").length - 1;
          stray.push({ line: ln + before + 1, text: rest.trim() });
        }
        toks.push({ pfx: c, cmd, key: c + cmd, params: cmd === "FD" ? first.replace(/\s+$/, "") : first.trim(), line: ln });
        i = j;
      } else {
        if (c === "\n") { line++; i++; continue; }
        if (/\s/.test(c)) { i++; continue; }
        let j = i;
        while (j < n && src[j] !== "^" && src[j] !== "~") j++;
        const txt = src.slice(i, j);
        stray.push({ line, text: txt.trim() });
        for (let k = i; k < j; k++) if (src[k] === "\n") line++;
        i = j;
      }
    }
    return { toks, stray };
  }

  const CHAR_W = 0.52;
  function textWidth(e) { return e.text.length * e.w * CHAR_W; }
  function bbox(e) {
    if (e.kind === "text") { const w = textWidth(e); const x = e.fb && e.fb.w ? e.x : e.x; return { x, y: e.ft ? e.y - e.h : e.y, w: e.fb && e.fb.w ? Math.max(e.fb.w, w) : w, h: e.h }; }
    if (e.kind === "box") return { x: e.x, y: e.y, w: e.w, h: e.h };
    if (e.kind === "code128") { const w = e.enc.modules * e.m; const hrH = e.hr ? Math.max(18, e.m * 9) + 8 : 0; return { x: e.x, y: e.ft ? e.y - e.h : e.y, w, h: e.h + hrH }; }
    if (e.kind === "qr") { const s = qrSize(e.data) * e.mag; return { x: e.x, y: e.y, w: s, h: s }; }
    return { x: e.x, y: e.y, w: 0, h: 0 };
  }

  const PASSIVE = new Set(["^CI", "^PQ", "^MN", "^MT", "^LS", "^PO", "^FR", "^FX", "^JU", "~JC", "~WC", "~HS", "^MM", "^JM", "^LR", "^PM", "~TA", "^FH"]);

  function analyze(src, opts) {
    opts = Object.assign({ dpi: 203, stockW: 4, stockH: 2 }, opts || {});
    const { toks, stray } = tokenize(src);
    const issues = [];
    const add = (sev, line, msg, fix) => issues.push({ sev, line, msg, fix: fix || "" });
    const els = [];
    let pw = null, ll = null, sd = null, md = 0, pr = null, pwLine = 1;
    let fo = null, ft = false, font = { h: 30, w: 30 }, cf = { h: 30, w: 30 }, by = { m: 2, r: 3, h: 10 }, bc = null, fb = null, lh = { x: 0, y: 0 };
    let openFD = null, inLabel = false, fieldCount = 0, fdErrors = 0, barcodes = 0, xaSeen = false;
    const lastLine = src.split("\n").length;

    stray.forEach((s) => add("warn", s.line, "Stray text outside a command: \u201c" + s.text.slice(0, 28) + (s.text.length > 28 ? "\u2026" : "") + "\u201d", "Put field data after ^FD and close it with ^FS, or delete it."));

    const flushField = () => {
      const data = openFD.data, origin = fo || { x: 0, y: 0 };
      fieldCount++;
      if (bc) {
        barcodes++;
        if (bc.type === "qr") {
          let payload = data;
          if (!/^[HQML][AM],/i.test(data)) add("warn", openFD.line, "^BQ field data has no error-correction/input-mode prefix (e.g. \u201cQA,\u201d), so the printer consumes the first characters and the QR payload is corrupted.", "Use ^FDQA," + data.slice(0, 18) + (data.length > 18 ? "\u2026" : "") + "^FS");
          else payload = data.slice(3);
          els.push({ kind: "qr", x: origin.x, y: origin.y, mag: bc.mag, data: payload, line: bc.line });
        } else {
          const enc = encode128(data);
          if (enc.invalid) add("error", openFD.line, "Code 128 data contains a non-printable character (" + JSON.stringify(enc.invalid) + ").", "Use ASCII 32\u2013126 only.");
          if (bc.type === "code39") add("info", bc.line, "^B3 (Code 39) is previewed with Code 128-style bars; the module layout is approximate.");
          els.push({ kind: "code128", x: origin.x, y: origin.y, ft, h: bc.h, m: by.m, enc, hr: bc.hr, above: bc.above, line: bc.line });
        }
      } else {
        els.push({ kind: "text", x: origin.x, y: origin.y, ft, h: font.h, w: font.w || font.h, text: data, fb, line: openFD.line });
      }
    };

    for (let ti = 0; ti < toks.length; ti++) {
      const t = toks[ti];
      const P = t.params.split(",").map((s) => s.trim());
      const num = (k, d) => { const v = parseFloat(P[k]); return isNaN(v) ? d : v; };
      if (openFD && t.pfx === "^" && ["FO", "FT", "FD", "XZ", "XA", "GB", "BC", "BQ", "B3"].includes(t.cmd)) {
        add("error", openFD.line, "Field data (^FD) on line " + openFD.line + " is not closed with ^FS before " + t.key + ", so the printer joins the two fields into one.", "Add ^FS at the end of line " + openFD.line + ".");
        fdErrors++; flushField(); openFD = null; bc = null; fb = null;
      }
      if (!xaSeen && t.pfx === "^" && t.key !== "^XA") {
        add("error", t.line, "Command " + t.key + " appears before ^XA. Every label format must start with ^XA.", "Add ^XA on the first line.");
        xaSeen = true;
      }
      switch (t.key) {
        case "^XA":
          if (inLabel) add("error", t.line, "Nested ^XA: the previous label format was never closed with ^XZ.", "Insert ^XZ before this ^XA.");
          inLabel = true; xaSeen = true; break;
        case "^XZ":
          if (!inLabel) add("error", t.line, "^XZ has no matching ^XA.", "Start the format with ^XA.");
          inLabel = false; break;
        case "~SD": {
          const v = parseInt(t.params, 10); sd = v;
          if (isNaN(v)) add("error", t.line, "~SD needs a two-digit darkness value from 00 to 30.", "e.g. ~SD22");
          else if (v < 0 || v > 30) add("error", t.line, "Darkness ~SD" + v + " is out of range (00\u201330). Over-dark settings overheat ZT411 printhead dots, which burns them out, wrinkles the ribbon, and smears barcodes.", "Use ~SD20\u2013~SD24 for wax/resin on ZT411 (BF1 baseline ~SD22).");
          else if (v > 24) add("warn", t.line, "Darkness ~SD" + v + " is above 24, which speeds up printhead wear on 24/7 lines.", "Lower to ~SD22 and confirm the barcode grades B or better.");
          else add("ok", t.line, "Darkness ~SD" + v + " is in the printhead-safe range (\u2264 24).");
          break;
        }
        case "^MD": {
          const v = num(0, 0); md = v;
          if (v < -30 || v > 30) add("error", t.line, "^MD" + v + " is out of range (\u221230 to +30, relative to the stored darkness).", "Use ^MD0 and set absolute darkness with ~SD.");
          break;
        }
        case "^PR": {
          const v = parseFloat(P[0]); pr = isNaN(v) ? null : v;
          const hwMax = opts.dpi >= 300 ? 12 : 14;
          if (pr == null) add("info", t.line, "^PR uses a letter speed code; check it against the printer's spec.");
          else if (pr < 1) add("error", t.line, "^PR" + pr + " is below the minimum print speed (1 ips).", "Use ^PR4.");
          else if (pr > hwMax) add("error", t.line, "^PR" + pr + " is faster than the ZT411 " + opts.dpi + " dpi hardware max (" + hwMax + " ips).", "Use ^PR4\u2013^PR6.");
          else if (pr > 10) add("error", t.line, "^PR" + pr + " (" + pr + " ips) is too fast for BF1 compliance labels. Code 128/QR grade drops below ANSI B and wax/resin ribbon smears.", "Run serial and shipping labels at ^PR4\u2013^PR6 (ZD621 max is 8 ips).");
          else if (pr > 8) add("warn", t.line, "^PR" + pr + " is faster than the ZD621 max (8 ips), so it will be clamped on desktop printers.", "Use ^PR6 for fleet-wide templates.");
          else add("ok", t.line, "Print speed ^PR" + pr + " is within BF1 label policy (\u2264 8 ips).");
          break;
        }
        case "^PW": {
          pw = num(0, null); pwLine = t.line;
          const maxW = opts.dpi >= 300 ? 1248 : 832;
          if (!pw || pw <= 0) add("error", t.line, "^PW needs a positive print width in dots.");
          else if (pw > maxW) add("error", t.line, "^PW" + pw + " is wider than the printable width at " + opts.dpi + " dpi (" + maxW + " dots).", "Use ^PW" + Math.round(opts.stockW * opts.dpi) + " for " + opts.stockW + "\u2033 stock.");
          break;
        }
        case "^LL": {
          ll = num(0, null);
          if (!ll || ll <= 0) add("error", t.line, "^LL needs a positive label length in dots.");
          else if (ll > opts.dpi * 6.5) add("warn", t.line, "^LL" + ll + " is longer than 6\u2033 stock at " + opts.dpi + " dpi.");
          break;
        }
        case "^LH": lh = { x: num(0, 0), y: num(1, 0) }; break;
        case "^FO": case "^FT": fo = { x: num(0, 0) + lh.x, y: num(1, 0) + lh.y }; ft = t.cmd === "FT"; break;
        case "^CF": cf = { h: num(1, 30), w: P[2] ? num(2, num(1, 30)) : num(1, 30) }; font = Object.assign({}, cf); break;
        case "^A": font = { h: num(1, cf.h), w: P[2] ? num(2, num(1, cf.h)) : num(1, cf.h) }; break;
        case "^BY":
          by = { m: num(0, 2), r: num(1, 3), h: num(2, 10) };
          if (by.m < 1 || by.m > 10) add("error", t.line, "^BY module width " + by.m + " is out of range (1\u201310 dots).", "Use ^BY2 or ^BY3.");
          break;
        case "^BC":
          bc = { type: "code128", h: P[1] ? num(1, by.h) : by.h, hr: (P[2] || "Y").toUpperCase() !== "N", above: (P[3] || "N").toUpperCase() === "Y", line: t.line };
          if (bc.h < 40) add("warn", t.line, "Code 128 height is only " + bc.h + " dots. Scanners at a moving conveyor need about 0.25\u2033 or more.", "Use a height of 60+ dots.");
          break;
        case "^B3":
          bc = { type: "code39", h: P[2] ? num(2, by.h) : by.h, hr: (P[3] || "Y").toUpperCase() !== "N", line: t.line }; break;
        case "^BQ":
          bc = { type: "qr", mag: P[2] ? num(2, 3) : 3, line: t.line };
          if (bc.mag < 1 || bc.mag > 10) add("error", t.line, "^BQ magnification " + bc.mag + " is out of range (1\u201310).");
          break;
        case "^FB": fb = { w: num(0, 0), lines: num(1, 1), just: (P[3] || "L").toUpperCase() }; break;
        case "^FD":
          openFD = { line: t.line, data: t.params };
          if (!fo) add("warn", t.line, "This field has no ^FO/^FT origin, so it prints at 0,0.", "Add ^FOx,y before the field.");
          break;
        case "^FS":
          if (openFD) { flushField(); openFD = null; }
          else if (bc) { add("error", bc.line, "Barcode command has no ^FD field data.", "Add ^FD<data> before ^FS."); }
          bc = null; fb = null; break;
        case "^GB": {
          const w = num(0, 1), h = num(1, 1), th = num(2, 1);
          els.push({ kind: "box", x: fo ? fo.x : 0, y: fo ? fo.y : 0, w: Math.max(w, th), h: Math.max(h, th), t: th, line: t.line });
          break;
        }
        default:
          if (PASSIVE.has(t.key)) break;
          if (t.pfx === "^" && t.cmd[0] === "B") add("info", t.line, "Barcode " + t.key + " is valid ZPL but is not drawn in this preview.");
          else add("info", t.line, "Unrecognized command " + t.key + " (ignored by preview).");
      }
    }
    if (openFD) { add("error", openFD.line, "Field data (^FD) is not closed with ^FS.", "Add ^FS at the end of line " + openFD.line + "."); fdErrors++; flushField(); }
    if (!toks.length) add("error", 1, "No ZPL commands found.", "Start with ^XA and end with ^XZ.");
    if (inLabel) add("error", lastLine, "Missing ^XZ. The printer keeps buffering and either prints nothing or merges the next job into this label.", "Add ^XZ as the last line.");

    const dpi = opts.dpi;
    const W = pw || Math.round(opts.stockW * dpi), Hh = ll || Math.round(opts.stockH * dpi);
    if (pw == null) add("warn", 1, "No ^PW print width, so the printer uses whatever width it has stored.", "Add ^PW" + Math.round(opts.stockW * dpi) + ".");
    if (ll == null) add("warn", 1, "No ^LL label length, so it relies on the last calibration.", "Add ^LL" + Math.round(opts.stockH * dpi) + ".");

    els.forEach((e) => {
      const b = bbox(e);
      if (e.x < 0 || e.y < 0 || e.x >= W || (e.ft ? b.y : e.y) >= Hh) {
        e.oob = true;
        add("error", e.line, "^FO" + e.x + "," + e.y + " is outside the " + W + "\u00d7" + Hh + "-dot label, so this field will not print (calibration drift or wrong template for the loaded stock).", "Move it inside 0\u2013" + (W - 1) + " \u00d7 0\u2013" + (Hh - 1) + ", or fix ^PW/^LL.");
      } else if (b.x + b.w > W + 1 || b.y + b.h > Hh + 1) {
        e.oob = true;
        add("warn", e.line, "Field at ^FO" + e.x + "," + e.y + " runs past the label edge (" + Math.round(b.x + b.w) + "\u00d7" + Math.round(b.y + b.h) + " > " + W + "\u00d7" + Hh + ") and will be clipped.", "Shift the origin or reduce the size/magnification.");
      }
    });

    const errs = issues.filter((i) => i.sev === "error").length;
    if (!issues.some((i) => /\^XZ|\^XA/.test(i.msg) && i.sev === "error")) add("ok", 1, "^XA \u2026 ^XZ framing is valid.");
    if (!fdErrors) add("ok", 1, "^FD/^FS field delimiters are balanced (" + fieldCount + " fields).");
    if (barcodes) add("ok", 1, barcodes + " barcode field" + (barcodes > 1 ? "s" : "") + " (^BC / ^BQ / ^B3) parsed.");
    else add("info", 1, "No barcode fields in this format.");
    if (!issues.some((i) => /outside the|runs past/.test(i.msg))) add("ok", 1, "All ^FO origins are inside the " + W + "\u00d7" + Hh + "-dot label.");

    const order = { error: 0, warn: 1, info: 2, ok: 3 };
    issues.sort((a, b) => order[a.sev] - order[b.sev] || a.line - b.line);
    const darkness = (sd == null || isNaN(sd) ? 20 : sd) + (md || 0);
    return { issues, els, W, H: Hh, dpi, darkness, pr, fieldCount, errors: errs, warnings: issues.filter((i) => i.sev === "warn").length };
  }

  const escX = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function render(a) {
    const pad = 28;
    let minX = 0, minY = 0, maxX = a.W, maxY = a.H;
    a.els.forEach((e) => { const b = bbox(e); minX = Math.min(minX, b.x); minY = Math.min(minY, b.y); maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + b.h); });
    const vb = [minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad].map((v) => Math.round(v));
    const burn = a.darkness > 24, faint = a.darkness < 8;
    const ink = faint ? "#6b6b6b" : "#121212";
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb.join(" ") + '" class="zpl-svg" role="img" aria-label="Rendered ZPL label preview">';
    s += '<defs><filter id="zburn" x="-2%" y="-2%" width="104%" height="104%"><feMorphology operator="dilate" radius="' + (a.darkness > 30 ? 1.8 : 0.9) + '"/><feGaussianBlur stdDeviation="0.7"/></filter>';
    s += '<filter id="zshadow" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity=".45"/></filter></defs>';
    s += '<rect x="0" y="0" width="' + a.W + '" height="' + a.H + '" rx="14" fill="#fbfaf5" filter="url(#zshadow)"/>';
    s += '<g fill="' + ink + '"' + (burn ? ' filter="url(#zburn)"' : "") + ">";
    a.els.forEach((e) => {
      if (e.kind === "box") {
        const t = e.t;
        if (t * 2 >= Math.min(e.w, e.h)) s += '<rect x="' + e.x + '" y="' + e.y + '" width="' + e.w + '" height="' + e.h + '"/>';
        else s += '<path d="M' + e.x + " " + e.y + "h" + e.w + "v" + e.h + "h-" + e.w + "z M" + (e.x + t) + " " + (e.y + t) + "v" + (e.h - 2 * t) + "h" + (e.w - 2 * t) + "v-" + (e.h - 2 * t) + 'z" fill-rule="evenodd"/>';
      } else if (e.kind === "text") {
        const tw = textWidth(e);
        let x = e.x;
        if (e.fb && e.fb.w) { if (e.fb.just === "C") x = e.x + (e.fb.w - tw) / 2; else if (e.fb.just === "R") x = e.x + e.fb.w - tw; }
        const y = e.ft ? e.y : e.y + e.h * 0.8;
        s += '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + (e.h * 0.98).toFixed(1) + '" textLength="' + tw.toFixed(1) + '" lengthAdjust="spacingAndGlyphs" font-family="Arial Narrow, Roboto Condensed, Helvetica Neue, Arial, sans-serif" font-weight="600">' + escX(e.text) + "</text>";
      } else if (e.kind === "code128") {
        const y0 = e.ft ? e.y - e.h : e.y;
        const fs = Math.max(18, e.m * 9);
        let x = e.x, d = "";
        e.enc.widths.forEach((w, k) => { const ww = w * e.m; if (k % 2 === 0) d += "M" + x + " " + y0 + "h" + ww + "v" + e.h + "h-" + ww + "z"; x += ww; });
        s += '<path d="' + d + '"/>';
        if (e.hr) {
          const total = e.enc.modules * e.m;
          const ty = e.above ? y0 - 8 : y0 + e.h + fs + 2;
          s += '<text x="' + (e.x + total / 2).toFixed(1) + '" y="' + ty + '" font-size="' + fs + '" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace">' + escX(e.enc.hr) + "</text>";
        }
      } else if (e.kind === "qr") {
        const mtx = qrMatrix(e.data), n = mtx.length, sz = e.mag;
        let d = "";
        for (let r = 0; r < n; r++) {
          let c = 0;
          while (c < n) {
            if (mtx[r][c]) { let c2 = c; while (c2 < n && mtx[r][c2]) c2++; d += "M" + (e.x + c * sz) + " " + (e.y + r * sz) + "h" + (c2 - c) * sz + "v" + sz + "h-" + (c2 - c) * sz + "z"; c = c2; } else c++;
          }
        }
        s += '<path d="' + d + '"/>';
      }
    });
    s += "</g>";
    a.els.filter((e) => e.oob).forEach((e) => {
      const b = bbox(e);
      s += '<rect x="' + (b.x - 4) + '" y="' + (b.y - 4) + '" width="' + (b.w + 8) + '" height="' + (b.h + 8) + '" fill="rgba(240,68,82,.14)" stroke="#f04452" stroke-width="4" stroke-dasharray="14 8"/>';
    });
    s += '<rect x="0" y="0" width="' + a.W + '" height="' + a.H + '" rx="14" fill="none" stroke="#c9ced6" stroke-width="2"/>';
    s += "</svg>";
    return s;
  }

  const templates = [
    { id: "pack-serial", name: "BF1 Battery Pack Serial", sub: "4×2\" · 300 dpi · Code 128 + QR", dpi: 300, stock: "4x2", zpl: [
      "^XA", "^CI28", "~SD22", "^PR4", "^MD0", "^PW1200", "^LL600", "^LH0,0",
      "^FO30,25^GB1140,550,4^FS",
      "^FO55,50^A0N,52,52^FDBASE POWER  |  BF1 AUSTIN^FS",
      "^FO55,112^A0N,30,30^FDHOME BATTERY PACK - MODEL BP-13.5^FS",
      "^FO55,158^GB780,3,3^FS",
      "^FO55,180^A0N,36,36^FDPACK S/N: BP1-2612-004871^FS",
      "^FO55,228^A0N,30,30^FDNOMINAL 51.2V  |  13.5 kWh  |  LFP^FS",
      "^FO55,268^A0N,30,30^FDDATE CODE: 2026-W50  |  LINE 2^FS",
      "^BY3,3,110",
      "^FO55,318^BCN,110,Y,N,N^FDBP1-2612-004871^FS",
      "^FO905,58^BQN,2,7^FDQA,BP1-2612-004871|51.2V|13.5KWH|2026W50^FS",
      "^FO880,320^GB262,200,4^FS",
      "^FO902,340^A0N,46,46^FDUN3480^FS",
      "^FO902,396^A0N,24,24^FDLITHIUM ION BATT^FS",
      "^FO902,430^A0N,24,24^FDCLASS 9 HAZMAT^FS",
      "^FO902,468^A0N,24,24^FDUL 9540 / UL 1973^FS",
      "^FO55,520^A0N,24,24^FDSIMULATED DEMO LABEL - HANDLE WITH CARE^FS",
      "^XZ"].join("\n") },
    { id: "pallet", name: "TX Warehouse Pallet Ship", sub: "4×6\" · 203 dpi · SSCC-18 (GS1-128)", dpi: 203, stock: "4x6", zpl: [
      "^XA", "^CI28", "~SD20", "^PR5", "^PW812", "^LL1218",
      "^FO20,20^GB772,1178,4^FS",
      "^FO40,40^A0N,32,32^FDFROM: BASE POWER - BF1 FACTORY^FS",
      "^FO40,80^A0N,26,26^FDAUSTIN, TX  |  OUTBOUND DOCK 2^FS",
      "^FO20,122^GB772,3,3^FS",
      "^FO40,142^A0N,28,28^FDSHIP TO:^FS",
      "^FO40,180^A0N,62,58^FDHOUSTON WAREHOUSE B^FS",
      "^FO40,252^A0N,32,32^FDINBOUND DOCK 7  |  HOUSTON, TX^FS",
      "^FO20,306^GB772,3,3^FS",
      "^FO40,328^A0N,28,28^FDBATCH ID: B26-W50-L2-117^FS",
      "^FO40,368^A0N,28,28^FDPACKS: 12  |  GROSS WT: 1,486 LB^FS",
      "^FO40,408^A0N,28,28^FDPO: TX-WH-55120^FS",
      "^FO560,326^GB212,122,3^FS",
      "^FO580,346^A0N,46,46^FDUN3480^FS",
      "^FO580,400^A0N,24,24^FDCLASS 9^FS",
      "^FO20,468^GB772,3,3^FS",
      "^FO40,488^A0N,26,26^FDSSCC-18  (00)^FS",
      "^BY3,3,220",
      "^FO150,528^BCN,220,Y,N,N^FD>;>800006141411234567895^FS",
      "^FO20,808^GB772,3,3^FS",
      "^FO40,830^A0N,28,28^FDDESTINATION HUB^FS",
      "^FO40,872^A0N,150,120^FDHOU-B^FS",
      "^FO520,834^BQN,2,8^FDQA,SSCC:006141411234567895|HOU-B|B26-W50-L2-117^FS",
      "^FO40,1086^A0N,26,26^FDSHIP DATE 2026-12-14  |  CARRIER TX-LTL-04^FS",
      "^FO40,1128^A0N,22,22^FDSIMULATED DEMO LABEL^FS",
      "^XZ"].join("\n") },
    { id: "broken", name: "Broken: Missing ^XZ + ~SD35", sub: "4×2\" · 203 dpi · validator demo", dpi: 203, stock: "4x2", zpl: [
      "^XA", "~SD35", "^PR6", "^PW812", "^LL406",
      "^FO30,30^GB752,346,4^FS",
      "^FO50,50^A0N,44,44^FDBF1 CELL MODULE TAG^FS",
      "^FO50,110^A0N,30,30^FDMODULE S/N: CM-2612-88213",
      "^FO50,160^A0N,30,30^FDCELL LOT: LFP-280AH-L0937^FS",
      "^BY2,3,90",
      "^FO50,215^BCN,90,Y,N,N^FDCM-2612-88213^FS",
      "^FO590,200^BQN,2,5^FDCM-2612-88213^FS"].join("\n") },
    { id: "drift", name: "Calibration Drift / Off-Label", sub: "4×2\" · 203 dpi · ^FO + ^PR14 demo", dpi: 203, stock: "4x2", zpl: [
      "^XA", "~SD23", "^PR14", "^PW812", "^LL406", "^LH0,0",
      "^FO30,30^GB752,346,4^FS",
      "^FO50,50^A0N,40,40^FDEOL TEST - PASS^FS",
      "^FO50,105^A0N,28,28^FDPACK S/N: BP1-2612-004902^FS",
      "^FO50,145^A0N,28,28^FDIR 0.42 mOhm  |  CAP 13.52 kWh^FS",
      "^BY2,3,80",
      "^FO50,200^BCN,80,Y,N,N^FDBP1-2612-004902^FS",
      "^FO690,60^BQN,2,6^FDQA,EOL:BP1-2612-004902:PASS^FS",
      "^FO860,180^A0N,28,28^FDOPERATOR 0417^FS",
      "^FO40,440^A0N,24,24^FDTESTED 2026-12-11 14:22 CT^FS",
      "^XZ"].join("\n") }
  ];

  root.ZPL = { analyze, render, encode128, qrMatrix, qrSize, tokenize, templates, C128 };
})(typeof window !== "undefined" ? window : globalThis);
