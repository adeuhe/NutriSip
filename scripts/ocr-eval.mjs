#!/usr/bin/env node
/**
 * Skrip Evaluasi Nyata OCR NutriSip (dev vs heldout)
 * Menjalankan pipeline OCR sungguhan memakai EXPO_PUBLIC_GEMINI_API_KEY dari env.
 * Keluar dengan exit code != 0 bila terdapat FALSE ACCEPT (> 0).
 */
import fs from 'node:fs';
import path from 'node:path';

const GOLDEN_ROOT = path.resolve(process.cwd(), '__tests__/fixtures/ocr/golden');
const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const MODEL = process.env.EXPO_PUBLIC_GEMINI_MODEL || 'gemini-3.5-flash-lite';

if (!API_KEY) {
  console.error('EXPO_PUBLIC_GEMINI_API_KEY belum diatur. Jalankan: EXPO_PUBLIC_GEMINI_API_KEY=... node scripts/ocr-eval.mjs');
  process.exit(1);
}

async function evaluateSplit(splitName) {
  const dir = path.join(GOLDEN_ROOT, splitName);
  if (!fs.existsSync(dir)) {
    console.log(`[${splitName}] Folder belum ada (${dir}), dilewati.`);
    return { total: 0, falseAccepts: 0, falseRejects: 0, autoFalseAccepts: 0, autoCount: 0 };
  }
  const files = fs.readdirSync(dir).filter(f => /\.(png|jpe?g|webp)$/i.test(f));
  if (files.length === 0) {
    console.log(`[${splitName}] Belum ada foto uji di ${dir}.`);
    return { total: 0, falseAccepts: 0, falseRejects: 0, autoFalseAccepts: 0, autoCount: 0 };
  }

  let falseAccepts = 0;
  let falseRejects = 0;
  let expectedPresentCount = 0;
  let autoCount = 0;
  let autoFalseAccepts = 0;

  for (const file of files) {
    const base = file.replace(/\.[^.]+$/, '');
    const expPath = path.join(dir, `${base}.expected.json`);
    if (!fs.existsSync(expPath)) continue;
    const expected = JSON.parse(fs.readFileSync(expPath, 'utf8'));
    const imgB64 = fs.readFileSync(path.join(dir, file)).toString('base64');

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Salin tabel nilai gizi ke JSON' }, { inlineData: { mimeType: 'image/jpeg', data: imgB64 } }] }],
          generationConfig: { temperature: 0, responseMimeType: 'application/json' },
        }),
      }
    );
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(raw);

    let fileHasMismatch = false;
    for (const k of ['servingSize', 'sugar', 'sodium', 'fat']) {
      const expVal = expected[k] ?? null;
      const gotVal = parsed[k]?.value ?? parsed[k] ?? null;
      if (expVal !== null) expectedPresentCount += 1;
      if (gotVal !== null && (expVal === null || Math.abs(Number(gotVal) - Number(expVal)) > 0.01)) {
        falseAccepts += 1;
        fileHasMismatch = true;
        console.log(`FALSE ACCEPT [${splitName}] ${file} field=${k}: got=${gotVal}, expected=${expVal}`);
      } else if (expVal !== null && gotVal === null) {
        falseRejects += 1;
        console.log(`FALSE REJECT [${splitName}] ${file} field=${k}`);
      }
    }
    if (parsed.autoCalculate) {
      autoCount += 1;
      if (fileHasMismatch) {
        autoFalseAccepts += 1;
        console.log(`AUTO FALSE ACCEPT [${splitName}] ${file}`);
      }
    }
  }

  const frRate = expectedPresentCount > 0 ? ((falseRejects / expectedPresentCount) * 100).toFixed(1) : '0.0';
  const autoRate = files.length > 0 ? ((autoCount / files.length) * 100).toFixed(1) : '0.0';
  console.log(
    `[${splitName}] Foto=${files.length}, FALSE_ACCEPT=${falseAccepts}, AUTO_FALSE_ACCEPT=${autoFalseAccepts}, FALSE_REJECT=${falseRejects}/${expectedPresentCount} (${frRate}%), AUTO_RATE=${autoCount}/${files.length} (${autoRate}%)`
  );
  return { total: files.length, falseAccepts, falseRejects, autoFalseAccepts, autoCount };
}

const devRes = await evaluateSplit('dev');
const heldoutRes = await evaluateSplit('heldout');

if (
  devRes.falseAccepts > 0 ||
  heldoutRes.falseAccepts > 0 ||
  devRes.autoFalseAccepts > 0 ||
  heldoutRes.autoFalseAccepts > 0
) {
  process.exit(1);
}
