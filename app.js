"use strict";

const STORAGE_KEY = "gtf_edge_lab_journal_v1";

const state = {
  symbol: "DEMO",
  candles: [],
  setups: [],
  trades: [],
  metrics: null,
  selectedSetup: null,
  chartWindow: 120,
  journal: [],
};

const dom = {
  csvInput: document.getElementById("csvInput"),
  loadDemoBtn: document.getElementById("loadDemoBtn"),
  runBtn: document.getElementById("runBtn"),
  dataStatus: document.getElementById("dataStatus"),
  minScore: document.getElementById("minScore"),
  minScoreOut: document.getElementById("minScoreOut"),
  lookback: document.getElementById("lookback"),
  maxHold: document.getElementById("maxHold"),
  requireVolume: document.getElementById("requireVolume"),
  trendFilter: document.getElementById("trendFilter"),
  conservativeFills: document.getElementById("conservativeFills"),
  ruleMode: document.getElementById("ruleMode"),
  capitalInput: document.getElementById("capitalInput"),
  riskPct: document.getElementById("riskPct"),
  riskPctOut: document.getElementById("riskPctOut"),
  riskPill: document.getElementById("riskPill"),
  entryInput: document.getElementById("entryInput"),
  stopInput: document.getElementById("stopInput"),
  qtyOut: document.getElementById("qtyOut"),
  cashRiskOut: document.getElementById("cashRiskOut"),
  tradeValueOut: document.getElementById("tradeValueOut"),
  tradeCount: document.getElementById("tradeCount"),
  winRate: document.getElementById("winRate"),
  expectancy: document.getElementById("expectancy"),
  netR: document.getElementById("netR"),
  maxDd: document.getElementById("maxDd"),
  profitFactor: document.getElementById("profitFactor"),
  chartTitle: document.getElementById("chartTitle"),
  chartSub: document.getElementById("chartSub"),
  canvas: document.getElementById("priceCanvas"),
  setupRows: document.getElementById("setupRows"),
  tradeRows: document.getElementById("tradeRows"),
  sendToRiskBtn: document.getElementById("sendToRiskBtn"),
  exportBtn: document.getElementById("exportBtn"),
  clearJournalBtn: document.getElementById("clearJournalBtn"),
  journalForm: document.getElementById("journalForm"),
  journalSymbol: document.getElementById("journalSymbol"),
  journalEntry: document.getElementById("journalEntry"),
  journalStop: document.getElementById("journalStop"),
  journalExit: document.getElementById("journalExit"),
  journalGrade: document.getElementById("journalGrade"),
  journalRows: document.getElementById("journalRows"),
};

function readSettings() {
  return {
    minScore: Number(dom.minScore.value),
    lookback: clamp(Number(dom.lookback.value), 30, 180),
    maxHold: clamp(Number(dom.maxHold.value), 4, 120),
    requireVolume: dom.requireVolume.checked,
    trendFilter: dom.trendFilter.checked,
    conservativeFills: dom.conservativeFills.checked,
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value || min));
}

function fmt(value, digits = 2) {
  if (!Number.isFinite(value)) return "-";
  return Number(value).toFixed(digits);
}

function fmtCompact(value) {
  if (!Number.isFinite(value)) return "0";
  if (Math.abs(value) >= 10000000) return `${fmt(value / 10000000, 2)}cr`;
  if (Math.abs(value) >= 100000) return `${fmt(value / 100000, 2)}L`;
  return Math.round(value).toLocaleString("en-IN");
}

function timeLabel(time) {
  if (!(time instanceof Date) || Number.isNaN(time.getTime())) return "-";
  const yyyy = time.getFullYear();
  const mm = String(time.getMonth() + 1).padStart(2, "0");
  const dd = String(time.getDate()).padStart(2, "0");
  const hh = String(time.getHours()).padStart(2, "0");
  const mi = String(time.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

function parseDate(value) {
  if (value instanceof Date) return value;
  const raw = String(value || "").trim();
  if (!raw) return new Date(NaN);
  const isoish = raw.includes("T") ? raw : raw.replace(" ", "T");
  const parsed = new Date(isoish);
  if (!Number.isNaN(parsed.getTime())) return parsed;

  const parts = raw.split(/[\/\-\s:]+/).map(Number);
  if (parts.length >= 3) {
    const [a, b, c, hh = 0, mi = 0] = parts;
    if (a > 1900) return new Date(a, b - 1, c, hh, mi);
    return new Date(c, b - 1, a, hh, mi);
  }
  return new Date(NaN);
}

function seededRandom(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCandle(time, open, high, low, close, volume) {
  return {
    time,
    open: Number(open),
    high: Number(high),
    low: Number(low),
    close: Number(close),
    volume: Math.max(0, Number(volume) || 0),
  };
}

function generateDemoCandles() {
  const rand = seededRandom(73);
  const out = [];
  const start = new Date(2026, 0, 2, 9, 15);
  let price = 935;

  for (let i = 0; i < 420; i += 1) {
    const dayOffset = Math.floor(i / 25);
    const barInDay = i % 25;
    const time = new Date(start);
    time.setDate(start.getDate() + dayOffset);
    time.setMinutes(start.getMinutes() + barInDay * 15);

    const drift = 0.14 + Math.sin(i / 28) * 0.22;
    const noise = (rand() - 0.48) * 6.2;
    const open = price;
    const close = Math.max(120, open + drift + noise);
    const high = Math.max(open, close) + 2 + rand() * 7;
    const low = Math.min(open, close) - 2 - rand() * 7;
    const volume = 90000 + Math.round(rand() * 85000);
    out.push(makeCandle(time, open, high, low, close, volume));
    price = close;
  }

  injectDemandPattern(out, 60, 955, true);
  injectDemandPattern(out, 150, 1014, false);
  injectDemandPattern(out, 245, 1085, true);
  injectDemandPattern(out, 328, 1158, true);
  return out;
}

function injectDemandPattern(candles, baseIndex, basePrice, winner) {
  if (baseIndex + 45 >= candles.length) return;

  const base1 = candles[baseIndex];
  const base2 = candles[baseIndex + 1];
  const depart = candles[baseIndex + 2];
  const zoneLow = basePrice - 0.4;
  const zoneHigh = basePrice + 0.2;

  Object.assign(base1, makeCandle(base1.time, basePrice - 0.4, basePrice + 0.5, basePrice - 0.7, basePrice + 0.2, 87000));
  Object.assign(base2, makeCandle(base2.time, basePrice + 0.1, basePrice + 0.4, basePrice - 0.6, basePrice - 0.3, 91000));
  Object.assign(depart, makeCandle(depart.time, basePrice + 0.4, basePrice + 31, basePrice - 0.3, basePrice + 27, 214000));

  let p = basePrice + 27;
  for (let i = baseIndex + 3; i < baseIndex + 26; i += 1) {
    const c = candles[i];
    const open = p;
    const close = Math.max(zoneHigh + 9, p + 1.3 + Math.sin(i) * 2.1);
    Object.assign(c, makeCandle(c.time, open, close + 5.5, Math.min(open, close) - 4.2, close, 120000 + (i % 4) * 13000));
    p = close;
  }

  const retestIndex = baseIndex + 27;
  const prev = candles[retestIndex - 1];
  Object.assign(prev, makeCandle(prev.time, zoneHigh + 17, zoneHigh + 18, zoneHigh + 7, zoneHigh + 8, 108000));

  const retest = candles[retestIndex];
  Object.assign(retest, makeCandle(retest.time, zoneHigh + 1.2, zoneHigh + 2.4, zoneLow - 0.5, zoneHigh + 2.0, 228000));

  p = zoneHigh + 2.0;
  for (let i = retestIndex + 1; i < retestIndex + 18; i += 1) {
    const c = candles[i];
    const open = p;
    const step = winner ? 6.4 + Math.sin(i) * 1.7 : -3.8 + Math.sin(i) * 1.5;
    const close = p + step;
    const high = Math.max(open, close) + 6.8;
    const low = Math.min(open, close) - (winner ? 1.1 : 4.8);
    Object.assign(c, makeCandle(c.time, open, high, low, close, 138000 + (i % 5) * 9000));
    p = close;
  }
}

function parseCsv(text) {
  const rows = splitCsv(text).filter((row) => row.some((cell) => String(cell).trim() !== ""));
  if (rows.length < 2) throw new Error("CSV needs headers and at least one row.");

  const headers = rows[0].map((h) => normalizeHeader(h));
  const idx = {
    time: findHeader(headers, ["date", "time", "datetime", "timestamp"]),
    open: findHeader(headers, ["open", "o"]),
    high: findHeader(headers, ["high", "h"]),
    low: findHeader(headers, ["low", "l"]),
    close: findHeader(headers, ["close", "c", "ltp"]),
    volume: findHeader(headers, ["volume", "vol", "v"]),
  };

  const missing = Object.entries(idx)
    .filter(([key, value]) => key !== "volume" && value < 0)
    .map(([key]) => key);
  if (missing.length) throw new Error(`Missing columns: ${missing.join(", ")}`);

  const candles = rows.slice(1).map((row) => makeCandle(
    parseDate(row[idx.time]),
    toNumber(row[idx.open]),
    toNumber(row[idx.high]),
    toNumber(row[idx.low]),
    toNumber(row[idx.close]),
    idx.volume >= 0 ? toNumber(row[idx.volume]) : 0,
  )).filter(isValidCandle);

  candles.sort((a, b) => a.time - b.time);
  if (candles.length < 90) throw new Error("Need at least 90 candles for a useful test.");
  return candles;
}

function splitCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quote = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '"' && quote && next === '"') {
      cell += '"';
      i += 1;
    } else if (ch === '"') {
      quote = !quote;
    } else if (ch === "," && !quote) {
      row.push(cell);
      cell = "";
    } else if ((ch === "\n" || ch === "\r") && !quote) {
      if (ch === "\r" && next === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

function normalizeHeader(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function findHeader(headers, candidates) {
  const normalized = candidates.map(normalizeHeader);
  return headers.findIndex((header) => normalized.includes(header));
}

function toNumber(value) {
  return Number(String(value || "").replace(/,/g, "").trim());
}

function isValidCandle(c) {
  return c.time instanceof Date
    && !Number.isNaN(c.time.getTime())
    && [c.open, c.high, c.low, c.close].every(Number.isFinite)
    && c.high >= Math.max(c.open, c.close)
    && c.low <= Math.min(c.open, c.close);
}

function ema(values, period) {
  const out = Array(values.length).fill(null);
  const k = 2 / (period + 1);
  let last = null;
  for (let i = 0; i < values.length; i += 1) {
    const value = values[i];
    if (!Number.isFinite(value)) continue;
    last = last == null ? value : value * k + last * (1 - k);
    out[i] = last;
  }
  return out;
}

function rsi(values, period = 14) {
  const out = Array(values.length).fill(null);
  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i < values.length; i += 1) {
    const delta = values[i] - values[i - 1];
    const gain = Math.max(0, delta);
    const loss = Math.max(0, -delta);
    if (i <= period) {
      avgGain += gain;
      avgLoss += loss;
      if (i === period) {
        avgGain /= period;
        avgLoss /= period;
      }
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
    }
    if (i >= period) {
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      out[i] = 100 - 100 / (1 + rs);
    }
  }
  return out;
}

function sma(values, period) {
  const out = Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i] || 0;
    if (i >= period) sum -= values[i - period] || 0;
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

function candleBody(c) {
  return Math.abs(c.close - c.open);
}

function averageBody(candles, index, period = 20) {
  let sum = 0;
  let count = 0;
  const start = Math.max(0, index - period);
  for (let i = start; i < index; i += 1) {
    sum += candleBody(candles[i]);
    count += 1;
  }
  return count ? sum / count : 0;
}

function isTrendBullish(candles, index, ema50) {
  if (index < 58 || !ema50[index - 1] || !ema50[index - 5]) return true;
  return candles[index - 1].close > ema50[index - 1] && ema50[index - 1] > ema50[index - 5];
}

function isUptrendStructure(candles, endIndex, lookback = 28) {
  if (endIndex < lookback) return false;
  let higherHighs = 0;
  let higherLows = 0;
  const start = endIndex - lookback + 1;
  for (let i = start + 1; i <= endIndex; i += 1) {
    if (candles[i].high > candles[i - 1].high) higherHighs += 1;
    if (candles[i].low > candles[i - 1].low) higherLows += 1;
  }
  return higherHighs > lookback * 0.52 && higherLows > lookback * 0.52;
}

function findDemandZones(candles, endIndex, lookback, currentPrice) {
  const zones = [];
  const start = Math.max(24, endIndex - lookback);

  for (let departIdx = endIndex - 2; departIdx >= start + 3; departIdx -= 1) {
    const depart = candles[departIdx];
    const avg = averageBody(candles, departIdx);
    if (!avg) continue;

    const depBody = depart.close - depart.open;
    const depRange = depart.high - depart.low;
    if (depBody < 1.5 * avg) continue;
    if (depart.close <= depart.open) continue;
    if (depRange > 0 && (depart.high - depart.close) / depRange > 0.32) continue;

    const base = [];
    for (let offset = 1; offset <= 3; offset += 1) {
      const baseIdx = departIdx - offset;
      if (baseIdx < 0) break;
      const c = candles[baseIdx];
      const body = candleBody(c);
      if (body > 0.55 * avg) break;
      const upperWick = c.high - Math.max(c.open, c.close);
      const lowerWick = Math.min(c.open, c.close) - c.low;
      if (body > 0 && upperWick + lowerWick > 2.7 * body) break;
      base.push(c);
    }

    if (!base.length) continue;

    const bodyHigh = Math.max(...base.map((c) => Math.max(c.open, c.close)));
    const bodyLow = Math.min(...base.map((c) => Math.min(c.open, c.close)));
    const wickLow = Math.min(...base.map((c) => c.low));
    if (bodyHigh >= currentPrice) continue;

    const widthPct = ((bodyHigh - bodyLow) / bodyLow) * 100;
    if (widthPct > 2.5) continue;

    let fresh = true;
    for (let i = departIdx + 1; i <= endIndex; i += 1) {
      const close = candles[i].close;
      if (close <= bodyHigh && close >= bodyLow) {
        fresh = false;
        break;
      }
    }
    if (!fresh) continue;

    const preBaseIdx = departIdx - base.length - 1;
    let type = "DBR";
    if (preBaseIdx >= 0 && candles[preBaseIdx].close > candles[preBaseIdx].open) type = "RBR";

    zones.push({
      high: round(bodyHigh),
      low: round(bodyLow),
      sl: round(wickLow * 0.999),
      widthPct: round(widthPct),
      strength: round(depBody / avg),
      type,
      departIndex: departIdx,
      baseCount: base.length,
    });
  }

  return zones.sort((a, b) => {
    const typeA = a.type === "RBR" ? 0 : 1;
    const typeB = b.type === "RBR" ? 0 : 1;
    const distA = Math.abs(currentPrice - a.high);
    const distB = Math.abs(currentPrice - b.high);
    return typeA - typeB || distA - distB || b.strength - a.strength;
  }).slice(0, 4);
}

function findSupplyZones(candles, endIndex, lookback, currentPrice) {
  const zones = [];
  const start = Math.max(24, endIndex - lookback);

  for (let departIdx = endIndex - 2; departIdx >= start + 3; departIdx -= 1) {
    const depart = candles[departIdx];
    const avg = averageBody(candles, departIdx);
    if (!avg) continue;

    const depBody = depart.open - depart.close;
    const depRange = depart.high - depart.low;
    if (depBody < 1.8 * avg || depart.close >= depart.open) continue;
    if (depRange > 0 && (depart.close - depart.low) / depRange > 0.34) continue;

    const base = [];
    for (let offset = 1; offset <= 3; offset += 1) {
      const baseIdx = departIdx - offset;
      if (baseIdx < 0) break;
      const c = candles[baseIdx];
      if (candleBody(c) > 0.55 * avg) break;
      base.push(c);
    }
    if (!base.length) continue;

    const high = Math.max(...base.map((c) => Math.max(c.open, c.close)));
    const low = Math.min(...base.map((c) => Math.min(c.open, c.close)));
    if (low <= currentPrice) continue;
    const widthPct = ((high - low) / low) * 100;
    if (widthPct > 2.5) continue;

    zones.push({ low: round(low), high: round(high), departIndex: departIdx });
  }

  return zones.sort((a, b) => a.low - b.low).slice(0, 3);
}

function checkConfirmation(candles, index, zone) {
  const last = candles[index];
  const prev = candles[index - 1];
  if (!last || !prev) return { ok: false, type: "" };
  if (last.low > zone.high) return { ok: false, type: "" };
  if (last.close < zone.low) return { ok: false, type: "" };

  const body = Math.abs(last.close - last.open);
  const lowerWick = Math.min(last.open, last.close) - last.low;
  const upperWick = last.high - Math.max(last.open, last.close);

  if (
    last.close > last.open
    && prev.close < prev.open
    && last.close > prev.open
    && last.open <= prev.close
  ) {
    return { ok: true, type: "Engulf" };
  }

  if (body > 0 && lowerWick >= 2 * body && upperWick <= 1.15 * body && last.close > last.open) {
    return { ok: true, type: "Pin" };
  }

  if (
    last.high < prev.high
    && last.low > prev.low
    && last.close > last.open
    && last.close > (last.high + last.low) / 2
  ) {
    return { ok: true, type: "Inside" };
  }

  return { ok: false, type: "" };
}

function analyzeSetupAt(candles, index, indicators, settings) {
  if (index < 70 || index >= candles.length - 2) return null;

  const current = candles[index];
  const zones = findDemandZones(candles, index - 1, settings.lookback, current.close);
  if (!zones.length) return null;

  const zone = zones[0];
  const inZone = zone.low <= current.close && current.close <= zone.high * 1.003;
  if (!inZone) return null;

  const trendBullish = isTrendBullish(candles, index, indicators.ema50);
  if (settings.trendFilter && zone.type === "DBR" && !trendBullish) return null;

  const confirmation = checkConfirmation(candles, index, zone);
  if (!confirmation.ok) return null;

  const uptrend = isUptrendStructure(candles, index - 1);
  const emaAligned = indicators.ema9[index] > indicators.ema21[index];
  const avgVol = indicators.avgVol[index] || current.volume;
  const volRatio = avgVol > 0 ? current.volume / avgVol : 1;
  const volSpike = volRatio >= 1.35;
  const rsiValue = indicators.rsi[index] || 50;
  const rsiOk = rsiValue >= 35 && rsiValue <= 70;

  if (settings.requireVolume && !volSpike) return null;

  let score = Math.min(35, Math.round(zone.strength * 10));
  const signals = [];

  if (zone.type === "RBR") {
    score += 15;
    signals.push("RBR");
  } else {
    score += 5;
    signals.push("DBR");
  }
  if (trendBullish) {
    score += 10;
    signals.push("Daily trend");
  }
  if (uptrend) {
    score += 10;
    signals.push("Structure");
  }
  score += 20;
  signals.push(confirmation.type);

  if (emaAligned) {
    score += 8;
    signals.push("EMA");
  }
  if (volSpike) {
    score += 10;
    signals.push(`Vol ${fmt(volRatio, 1)}x`);
  }
  if (rsiOk) {
    score += 5;
    signals.push(`RSI ${Math.round(rsiValue)}`);
  }
  if (zone.baseCount <= 2) {
    score += 5;
    signals.push("Tight base");
  }

  if (score < settings.minScore) return null;

  const entry = round(current.close * 1.0005);
  const stop = zone.sl;
  const risk = round(entry - stop);
  if (risk <= 0) return null;

  const minTarget = round(entry + 2 * risk);
  const supply = findSupplyZones(candles, index - 1, settings.lookback, entry)[0];
  const target = supply && supply.low > minTarget ? supply.low : minTarget;

  return {
    index,
    time: current.time,
    zone,
    type: zone.type,
    confirmation: confirmation.type,
    score,
    entry,
    stop,
    target: round(target),
    risk,
    rsi: round(rsiValue, 1),
    volRatio: round(volRatio, 2),
    signals,
  };
}

function buildIndicators(candles) {
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  return {
    ema9: ema(closes, 9),
    ema21: ema(closes, 21),
    ema50: ema(closes, 50),
    rsi: rsi(closes, 14),
    avgVol: sma(volumes, 20),
  };
}

function runBacktest() {
  const settings = readSettings();
  const candles = state.candles;
  const indicators = buildIndicators(candles);
  const setups = [];
  const trades = [];

  for (let i = 70; i < candles.length - 2; i += 1) {
    const setup = analyzeSetupAt(candles, i, indicators, settings);
    if (!setup) continue;
    setups.push(setup);

    const trade = simulateTrade(candles, setup, settings);
    if (trade) {
      trades.push(trade);
      i = Math.max(i, trade.exitIndex);
    }
  }

  state.setups = setups;
  state.trades = trades;
  state.metrics = calculateMetrics(trades);
  state.selectedSetup = setups[setups.length - 1] || null;
  if (state.selectedSetup) {
    dom.entryInput.value = state.selectedSetup.entry;
    dom.stopInput.value = state.selectedSetup.stop;
    dom.journalEntry.value = state.selectedSetup.entry;
    dom.journalStop.value = state.selectedSetup.stop;
  }
  renderAll();
}

function simulateTrade(candles, setup, settings) {
  const entryIndex = setup.index + 1;
  const entryCandle = candles[entryIndex];
  if (!entryCandle) return null;

  const entry = settings.conservativeFills ? entryCandle.open : setup.entry;
  const risk = entry - setup.stop;
  if (risk <= 0) return null;

  const minTarget = entry + 2 * risk;
  const target = Math.max(setup.target, minTarget);
  let exitIndex = Math.min(candles.length - 1, entryIndex + settings.maxHold);
  let exitPrice = candles[exitIndex].close;
  let exitReason = "Time";

  for (let i = entryIndex; i <= Math.min(candles.length - 1, entryIndex + settings.maxHold); i += 1) {
    const c = candles[i];
    const hitStop = c.low <= setup.stop;
    const hitTarget = c.high >= target;
    if (hitStop && hitTarget) {
      exitIndex = i;
      exitReason = settings.conservativeFills ? "Stop" : "Target";
      exitPrice = settings.conservativeFills ? setup.stop : target;
      break;
    }
    if (hitStop) {
      exitIndex = i;
      exitReason = "Stop";
      exitPrice = setup.stop;
      break;
    }
    if (hitTarget) {
      exitIndex = i;
      exitReason = "Target";
      exitPrice = target;
      break;
    }
  }

  const rMultiple = round((exitPrice - entry) / risk, 2);
  return {
    setup,
    entryIndex,
    exitIndex,
    entryTime: candles[entryIndex].time,
    exitTime: candles[exitIndex].time,
    entry: round(entry),
    stop: setup.stop,
    target: round(target),
    exit: round(exitPrice),
    exitReason,
    score: setup.score,
    type: setup.type,
    r: rMultiple,
  };
}

function calculateMetrics(trades) {
  const count = trades.length;
  const wins = trades.filter((t) => t.r > 0);
  const losses = trades.filter((t) => t.r < 0);
  const grossWin = wins.reduce((sum, t) => sum + t.r, 0);
  const grossLoss = Math.abs(losses.reduce((sum, t) => sum + t.r, 0));
  const net = trades.reduce((sum, t) => sum + t.r, 0);
  const equity = [];
  let running = 0;
  let peak = 0;
  let maxDd = 0;
  for (const trade of trades) {
    running += trade.r;
    peak = Math.max(peak, running);
    maxDd = Math.min(maxDd, running - peak);
    equity.push(running);
  }
  return {
    count,
    winRate: count ? wins.length / count : 0,
    expectancy: count ? net / count : 0,
    net,
    maxDd,
    profitFactor: grossLoss ? grossWin / grossLoss : grossWin ? Infinity : 0,
    equity,
  };
}

function round(value, digits = 2) {
  return Number(Number(value).toFixed(digits));
}

function renderAll() {
  renderStatus();
  renderMetrics();
  renderTables();
  renderRisk();
  renderJournal();
  drawChart();
}

function renderStatus() {
  const from = state.candles[0]?.time;
  const to = state.candles[state.candles.length - 1]?.time;
  const setupCount = state.setups.length;
  dom.chartTitle.textContent = `${state.symbol} / ${state.candles.length} candles`;
  dom.chartSub.textContent = `${setupCount} setup${setupCount === 1 ? "" : "s"} detected`;
  dom.dataStatus.textContent = `${state.symbol} ${timeLabel(from).slice(0, 10)} to ${timeLabel(to).slice(0, 10)}`;
  dom.minScoreOut.value = dom.minScore.value;
  dom.riskPctOut.value = Number(dom.riskPct.value).toFixed(2);
  dom.riskPill.textContent = `${Number(dom.riskPct.value).toFixed(2)}%`;
  dom.ruleMode.textContent = dom.requireVolume.checked && dom.trendFilter.checked ? "Strict" : "Open";
}

function renderMetrics() {
  const m = state.metrics || calculateMetrics([]);
  dom.tradeCount.textContent = m.count.toString();
  dom.winRate.textContent = `${fmt(m.winRate * 100, 1)}%`;
  dom.expectancy.textContent = `${fmt(m.expectancy, 2)}R`;
  dom.netR.textContent = `${fmt(m.net, 2)}R`;
  dom.maxDd.textContent = `${fmt(Math.abs(m.maxDd), 2)}R`;
  dom.profitFactor.textContent = m.profitFactor === Infinity ? "Inf" : fmt(m.profitFactor, 2);
  dom.netR.className = m.net >= 0 ? "pos" : "neg";
  dom.expectancy.className = m.expectancy >= 0 ? "pos" : "neg";
}

function renderTables() {
  const latestSetups = state.setups.slice(-24).reverse();
  dom.setupRows.innerHTML = latestSetups.map((s, idx) => `
    <tr class="selectable" data-setup-index="${state.setups.length - 1 - idx}">
      <td>${timeLabel(s.time)}</td>
      <td>${s.type} ${fmt(s.zone.low)}-${fmt(s.zone.high)}</td>
      <td>${s.score}</td>
      <td>${fmt(s.entry)}</td>
      <td>${fmt(s.stop)}</td>
      <td>${fmt(s.target)}</td>
    </tr>
  `).join("") || `<tr><td colspan="6">No setups</td></tr>`;

  const latestTrades = state.trades.slice(-80).reverse();
  dom.tradeRows.innerHTML = latestTrades.map((t) => {
    const cls = t.r > 0 ? "pos" : t.r < 0 ? "neg" : "flat";
    return `
      <tr>
        <td>${timeLabel(t.entryTime)}</td>
        <td>${timeLabel(t.exitTime)}</td>
        <td>${t.type}</td>
        <td>${t.score}</td>
        <td>${t.exitReason}</td>
        <td class="${cls}">${fmt(t.r, 2)}R</td>
      </tr>
    `;
  }).join("") || `<tr><td colspan="6">No trades</td></tr>`;

  dom.setupRows.querySelectorAll("tr[data-setup-index]").forEach((row) => {
    row.addEventListener("click", () => {
      const setup = state.setups[Number(row.dataset.setupIndex)];
      if (!setup) return;
      state.selectedSetup = setup;
      dom.entryInput.value = setup.entry;
      dom.stopInput.value = setup.stop;
      dom.journalEntry.value = setup.entry;
      dom.journalStop.value = setup.stop;
      renderRisk();
      drawChart();
    });
  });
}

function renderRisk() {
  const capital = Number(dom.capitalInput.value) || 0;
  const riskPct = Number(dom.riskPct.value) || 0;
  const entry = Number(dom.entryInput.value) || 0;
  const stop = Number(dom.stopInput.value) || 0;
  const perShareRisk = Math.max(0, entry - stop);
  const cashRisk = capital * (riskPct / 100);
  const qty = perShareRisk > 0 ? Math.floor(cashRisk / perShareRisk) : 0;
  const tradeValue = qty * entry;

  dom.qtyOut.textContent = fmtCompact(qty);
  dom.cashRiskOut.textContent = fmtCompact(cashRisk);
  dom.tradeValueOut.textContent = fmtCompact(tradeValue);
  renderStatus();
}

function drawChart() {
  const canvas = dom.canvas;
  const ctx = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(600, Math.floor(rect.width * dpr));
  canvas.height = Math.max(360, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const width = rect.width;
  const height = rect.height;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#121110";
  ctx.fillRect(0, 0, width, height);

  const candles = getVisibleCandles();
  if (!candles.length) return;

  const pad = { left: 54, right: 14, top: 18, bottom: 34 };
  const chartHeight = height - pad.top - pad.bottom;
  const values = candles.flatMap((c) => [c.high, c.low]);
  const visibleSetups = state.setups.filter((s) => candles.includes(state.candles[s.index]));
  for (const setup of visibleSetups) {
    values.push(setup.zone.low, setup.zone.high, setup.target, setup.stop);
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const y = (price) => pad.top + (max - price) / span * chartHeight;
  const xStep = (width - pad.left - pad.right) / candles.length;

  drawGrid(ctx, width, height, pad, min, max, y);

  visibleSetups.forEach((setup) => {
    const idx = candles.indexOf(state.candles[setup.index]);
    const x = pad.left + idx * xStep;
    const selected = state.selectedSetup === setup;
    ctx.fillStyle = selected ? "rgba(183, 140, 255, 0.16)" : "rgba(33, 198, 139, 0.12)";
    ctx.strokeStyle = selected ? "rgba(183, 140, 255, 0.58)" : "rgba(33, 198, 139, 0.42)";
    ctx.lineWidth = selected ? 2 : 1;
    const top = y(setup.zone.high);
    const h = Math.max(4, y(setup.zone.low) - top);
    ctx.fillRect(x, top, width - x - pad.right, h);
    ctx.strokeRect(x, top, width - x - pad.right, h);
  });

  candles.forEach((c, i) => {
    const x = pad.left + i * xStep + xStep / 2;
    const up = c.close >= c.open;
    const color = up ? "#21c68b" : "#ef5b5b";
    const bodyTop = y(Math.max(c.open, c.close));
    const bodyBottom = y(Math.min(c.open, c.close));
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y(c.high));
    ctx.lineTo(x, y(c.low));
    ctx.stroke();
    const bodyWidth = Math.max(2, Math.min(10, xStep * 0.62));
    ctx.fillRect(x - bodyWidth / 2, bodyTop, bodyWidth, Math.max(2, bodyBottom - bodyTop));
  });

  drawTrades(ctx, candles, xStep, pad, y);
  drawAxisLabels(ctx, width, height, pad, min, max);
}

function getVisibleCandles() {
  if (state.chartWindow === "all") return state.candles;
  return state.candles.slice(-Number(state.chartWindow));
}

function drawGrid(ctx, width, height, pad, min, max, y) {
  ctx.strokeStyle = "rgba(52, 48, 45, 0.7)";
  ctx.lineWidth = 1;
  ctx.fillStyle = "#a9a098";
  ctx.font = "11px Inter, sans-serif";

  for (let i = 0; i <= 4; i += 1) {
    const price = min + (max - min) * (i / 4);
    const yy = y(price);
    ctx.beginPath();
    ctx.moveTo(pad.left, yy);
    ctx.lineTo(width - pad.right, yy);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(118, 110, 103, 0.55)";
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, height - pad.bottom);
  ctx.lineTo(width - pad.right, height - pad.bottom);
  ctx.stroke();
}

function drawAxisLabels(ctx, width, height, pad, min, max) {
  ctx.fillStyle = "#a9a098";
  ctx.font = "11px Inter, sans-serif";
  for (let i = 0; i <= 4; i += 1) {
    const price = min + (max - min) * (i / 4);
    const yy = pad.top + (1 - i / 4) * (height - pad.top - pad.bottom);
    ctx.fillText(fmt(price, 1), 8, yy + 4);
  }

  const visible = getVisibleCandles();
  if (visible.length) {
    ctx.textAlign = "left";
    ctx.fillText(timeLabel(visible[0].time).slice(5), pad.left, height - 10);
    ctx.textAlign = "right";
    ctx.fillText(timeLabel(visible[visible.length - 1].time).slice(5), width - pad.right, height - 10);
    ctx.textAlign = "left";
  }
}

function drawTrades(ctx, visibleCandles, xStep, pad, y) {
  const visibleIndexes = new Map(visibleCandles.map((c, i) => [state.candles.indexOf(c), i]));
  for (const trade of state.trades) {
    const entryPos = visibleIndexes.get(trade.entryIndex);
    const exitPos = visibleIndexes.get(trade.exitIndex);
    if (entryPos == null && exitPos == null) continue;

    if (entryPos != null && exitPos != null) {
      ctx.strokeStyle = trade.r >= 0 ? "rgba(33, 198, 139, 0.7)" : "rgba(239, 91, 91, 0.7)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad.left + entryPos * xStep + xStep / 2, y(trade.entry));
      ctx.lineTo(pad.left + exitPos * xStep + xStep / 2, y(trade.exit));
      ctx.stroke();
    }

    if (entryPos != null) drawMarker(ctx, pad.left + entryPos * xStep + xStep / 2, y(trade.entry), "#7aa9ff");
    if (exitPos != null) drawMarker(ctx, pad.left + exitPos * xStep + xStep / 2, y(trade.exit), trade.r >= 0 ? "#21c68b" : "#ef5b5b");
  }
}

function drawMarker(ctx, x, yPos, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, yPos, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#11100f";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function renderJournal() {
  dom.journalRows.innerHTML = state.journal.map((item, index) => {
    const cls = item.r > 0 ? "pos" : item.r < 0 ? "neg" : "flat";
    return `
      <div class="journal-item">
        <div>
          <strong>${escapeHtml(item.symbol)} / ${escapeHtml(item.grade)}</strong>
          <span>${timeLabel(new Date(item.createdAt))}</span>
        </div>
        <strong class="${cls}">${fmt(item.r, 2)}R</strong>
        <button class="mini-btn" data-journal-delete="${index}" type="button">Del</button>
      </div>
    `;
  }).join("") || "";

  dom.journalRows.querySelectorAll("[data-journal-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.journal.splice(Number(btn.dataset.journalDelete), 1);
      saveJournal();
      renderJournal();
    });
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[ch]));
}

function saveJournal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.journal));
}

function loadJournal() {
  try {
    state.journal = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    state.journal = [];
  }
}

function exportTrades() {
  const headers = ["entry_time", "exit_time", "type", "score", "entry", "stop", "target", "exit", "reason", "r"];
  const rows = state.trades.map((t) => [
    timeLabel(t.entryTime),
    timeLabel(t.exitTime),
    t.type,
    t.score,
    t.entry,
    t.stop,
    t.target,
    t.exit,
    t.exitReason,
    t.r,
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${state.symbol.toLowerCase()}_gtf_trades.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function handleCsv(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      state.candles = parseCsv(String(reader.result || ""));
      state.symbol = file.name.replace(/\.[^.]+$/, "").slice(0, 24).toUpperCase() || "CSV";
      runBacktest();
    } catch (error) {
      alert(error.message);
    }
  };
  reader.readAsText(file);
}

function wireEvents() {
  dom.csvInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (file) handleCsv(file);
    event.target.value = "";
  });

  dom.loadDemoBtn.addEventListener("click", () => {
    state.symbol = "DEMO";
    state.candles = generateDemoCandles();
    runBacktest();
  });

  dom.runBtn.addEventListener("click", runBacktest);

  [
    dom.minScore,
    dom.lookback,
    dom.maxHold,
    dom.requireVolume,
    dom.trendFilter,
    dom.conservativeFills,
  ].forEach((el) => el.addEventListener("input", () => {
    renderStatus();
    runBacktest();
  }));

  [dom.capitalInput, dom.riskPct, dom.entryInput, dom.stopInput].forEach((el) => {
    el.addEventListener("input", renderRisk);
  });

  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.chartWindow = btn.dataset.window;
      drawChart();
    });
  });

  dom.sendToRiskBtn.addEventListener("click", () => {
    const setup = state.selectedSetup || state.setups[state.setups.length - 1];
    if (!setup) return;
    state.selectedSetup = setup;
    dom.entryInput.value = setup.entry;
    dom.stopInput.value = setup.stop;
    dom.journalSymbol.value = state.symbol;
    dom.journalEntry.value = setup.entry;
    dom.journalStop.value = setup.stop;
    renderRisk();
  });

  dom.exportBtn.addEventListener("click", exportTrades);

  dom.clearJournalBtn.addEventListener("click", () => {
    state.journal = [];
    saveJournal();
    renderJournal();
  });

  dom.journalForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const entry = Number(dom.journalEntry.value);
    const stop = Number(dom.journalStop.value);
    const exit = Number(dom.journalExit.value);
    const risk = entry - stop;
    if (!entry || !stop || !exit || risk <= 0) return;
    state.journal.unshift({
      symbol: dom.journalSymbol.value.trim().toUpperCase() || state.symbol,
      entry,
      stop,
      exit,
      grade: dom.journalGrade.value,
      r: round((exit - entry) / risk, 2),
      createdAt: new Date().toISOString(),
    });
    saveJournal();
    dom.journalExit.value = "";
    renderJournal();
  });

  window.addEventListener("resize", drawChart);
}

function boot() {
  window.gtfEdgeLab = {
    state,
    runBacktest,
    parseCsv,
    findDemandZones,
    checkConfirmation,
    analyzeSetupAt,
    buildIndicators,
  };
  loadJournal();
  state.candles = generateDemoCandles();
  wireEvents();
  runBacktest();
}

boot();
