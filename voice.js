// The recorder of Xedoc Voice, without VS Code: it can be tested with a fake microphone.
// It only records into memory. It has no key, writes no file and sends nothing anywhere.
'use strict';

const RATE = 16000;
const FRAME = 512;
const MAX_MS = 10 * 60 * 1000;

/** A WAV file (16-bit PCM, mono) from the recorded 16-bit samples. */
function toWav(frames, rate = RATE) {
  const samples = frames.reduce((sum, frame) => sum + frame.length, 0);
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + samples * 2, 4); wav.write('WAVE', 8);
  wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(samples * 2, 40);
  let offset = 44;
  for (const frame of frames) for (const sample of frame) { wav.writeInt16LE(sample, offset); offset += 2; }
  return wav;
}

/** How loud the newest sound is, from 0 (silence) to 1 (loud speech), on a decibel scale like the ear. */
function loudness(frames) {
  let sum = 0, count = 0;
  for (const frame of frames) for (const sample of frame) { sum += sample * sample; count++; }
  if (!count) return 0;
  const db = 20 * Math.log10(Math.sqrt(sum / count) / 32768 + 1e-9);
  return Math.max(0, Math.min(1, (db + 60) / 50));
}

/** A short, plain message for a microphone problem. */
function micError(error) {
  const text = String(error && error.message || error);
  if (/device|not found|no.*input|invalid argument/i.test(text)) return 'No microphone was found. Check that one is connected and turned on.';
  if (/denied|access|permission|privacy/i.test(text)) return 'The microphone is blocked. Windows: Settings > Privacy > Microphone > let desktop apps use it.';
  return `The microphone could not start: ${text}`;
}

/**
 * The recorder. `Recorder` is the PvRecorder class (or a fake in tests); `onChange` tells VS Code to show or hide
 * the "Recording" sign. The microphone is open only between start() and stop(), cancel() or the time limit.
 */
function createVoice({ Recorder, devices = () => [], microphone = () => '', onChange = () => {}, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout, maxMs = MAX_MS }) {
  let recorder, frames = [], startedAt = 0, limit, reading;
  const recording = () => recorder !== undefined;
  function close() {
    const current = recorder; recorder = undefined;
    if (limit !== undefined) { clearTimer(limit); limit = undefined; }
    if (current) { try { current.stop(); } catch { /* already stopped */ } try { current.release(); } catch { /* already released */ } }
    onChange(false);
  }
  async function readAll(current) {
    while (recorder === current && current.isRecording) {
      try { frames.push(await current.read()); } catch { break; }
    }
  }
  return {
    status() { return { version: 1, recording: recording(), startedAt: recording() ? startedAt : undefined }; },
    /** The loudness of the last ~0.1 s, for Xedoc's waveform; nothing leaves the computer. */
    level() { return { recording: recording(), level: recording() ? loudness(frames.slice(-3)) : 0 }; },
    async start() {
      if (recording()) return { recording: true, startedAt };
      const name = microphone(); const index = name ? devices().indexOf(name) : -1;
      let current;
      try { current = new Recorder(FRAME, index); current.start(); }
      catch (error) { try { current && current.release(); } catch { /* nothing to release */ } throw new Error(micError(error)); }
      recorder = current; frames = []; startedAt = now(); onChange(true);
      limit = setTimer(() => { limit = undefined; if (recorder === current) { const kept = frames; close(); frames = kept; } }, maxMs);
      reading = readAll(current);
      return { recording: true, startedAt };
    },
    async stop() {
      const current = recorder;
      if (current) { try { current.stop(); } catch { /* already stopped */ } }
      await reading; reading = undefined;
      const kept = frames; frames = [];
      if (recorder) close();
      const samples = kept.reduce((sum, frame) => sum + frame.length, 0);
      return { wav: toWav(kept).toString('base64'), seconds: samples / RATE };
    },
    async cancel() { if (recorder) { const current = recorder; try { current.stop(); } catch { /* already stopped */ } await reading; reading = undefined; close(); } frames = []; return { cancelled: true }; },
    dispose() { frames = []; close(); },
  };
}

module.exports = { createVoice, toWav, micError, loudness, RATE, MAX_MS };
