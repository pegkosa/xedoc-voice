'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createVoice, toWav, micError, RATE } = require('../voice');

/** A fake microphone: gives `frames` frames of 512 samples, then waits until it is stopped. */
function fakeMicrophone(frames = 3, log = []) {
  return class FakeRecorder {
    constructor(frameLength, index) { this.frameLength = frameLength; this.index = index; this.sent = 0; this.isRecording = false; log.push(`init ${frameLength} ${index}`); }
    start() { this.isRecording = true; log.push('start'); }
    stop() { this.isRecording = false; log.push('stop'); if (this.wake) this.wake(); }
    release() { log.push('release'); }
    async read() {
      if (this.sent < frames) { this.sent++; return Int16Array.from({ length: this.frameLength }, (_, i) => (i % 2 ? 1000 : -1000)); }
      await new Promise(resolve => { this.wake = resolve; });
      throw new Error('stopped');
    }
  };
}

test('toWav makes a 16 kHz mono 16-bit WAV file', () => {
  const wav = toWav([Int16Array.from([1, -2, 3])]);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.readUInt32LE(24), RATE);
  assert.equal(wav.readUInt16LE(22), 1, 'mono');
  assert.equal(wav.readUInt16LE(34), 16, '16-bit');
  assert.equal(wav.readUInt32LE(40), 6, 'data size');
  assert.deepEqual([wav.readInt16LE(44), wav.readInt16LE(46), wav.readInt16LE(48)], [1, -2, 3]);
});

test('start opens the microphone, stop closes it and returns the recording', async () => {
  const log = [], signs = [];
  const voice = createVoice({ Recorder: fakeMicrophone(3, log), onChange: on => signs.push(on), now: () => 5000 });
  assert.deepEqual(await voice.start(), { recording: true, startedAt: 5000 });
  assert.deepEqual(voice.status(), { version: 1, recording: true, startedAt: 5000 });
  assert.deepEqual(await voice.start(), { recording: true, startedAt: 5000 }, 'a second start changes nothing');
  await new Promise(resolve => setTimeout(resolve, 20));
  const result = await voice.stop();
  const wav = Buffer.from(result.wav, 'base64');
  assert.equal(wav.readUInt32LE(40), 3 * 512 * 2, 'all recorded frames are in the WAV');
  assert.equal(result.seconds, 3 * 512 / RATE);
  assert.deepEqual(voice.status(), { version: 1, recording: false, startedAt: undefined });
  assert.deepEqual(signs, [true, false], 'the Recording sign shows while recording only');
  assert.deepEqual(log, ['init 512 -1', 'start', 'stop', 'stop', 'release'], 'the microphone is released');
});

test('cancel throws the recording away and closes the microphone', async () => {
  const log = [];
  const voice = createVoice({ Recorder: fakeMicrophone(2, log) });
  await voice.start(); await new Promise(resolve => setTimeout(resolve, 10));
  assert.deepEqual(await voice.cancel(), { cancelled: true });
  assert.ok(log.includes('release'));
  const empty = Buffer.from((await voice.stop()).wav, 'base64');
  assert.equal(empty.readUInt32LE(40), 0, 'nothing is kept after cancel');
});

test('after the time limit the microphone closes, and stop still returns what was recorded', async () => {
  const log = [], signs = []; let fire;
  const voice = createVoice({ Recorder: fakeMicrophone(2, log), onChange: on => signs.push(on), setTimer: callback => { fire = callback; return 1; }, clearTimer: () => {} });
  await voice.start(); await new Promise(resolve => setTimeout(resolve, 10));
  fire();
  assert.equal(voice.status().recording, false);
  assert.ok(log.includes('release'), 'the microphone is closed at the limit');
  const wav = Buffer.from((await voice.stop()).wav, 'base64');
  assert.equal(wav.readUInt32LE(40), 2 * 512 * 2, 'the recording until the limit is kept');
  assert.deepEqual(signs, [true, false]);
});

test('a chosen microphone is opened by its index; a missing one falls back to the default', async () => {
  const log = [];
  const voice = createVoice({ Recorder: fakeMicrophone(0, log), devices: () => ['Built-in', 'Headset'], microphone: () => 'Headset' });
  await voice.start(); await voice.cancel();
  const other = createVoice({ Recorder: fakeMicrophone(0, log), devices: () => ['Built-in'], microphone: () => 'Headset' });
  await other.start(); await other.cancel();
  assert.deepEqual(log.filter(line => line.startsWith('init')), ['init 512 1', 'init 512 -1']);
});

test('a microphone problem gives a short, plain message and nothing stays open', async () => {
  const Broken = class { constructor() { throw new Error('Failed to initialize device'); } };
  const voice = createVoice({ Recorder: Broken });
  await assert.rejects(voice.start(), /No microphone was found/);
  assert.equal(voice.status().recording, false);
  assert.match(micError(new Error('Access denied by privacy settings')), /blocked/);
  assert.match(micError(new Error('strange')), /could not start: strange/);
});

test('level: how loud the newest sound is, from 0 (silence) to 1 (loud), only while recording', async () => {
  const { loudness } = require('../voice');
  assert.equal(loudness([]), 0, 'nothing heard');
  assert.equal(loudness([new Int16Array(512)]), 0, 'silence');
  const quiet = loudness([Int16Array.from({ length: 512 }, (_, i) => (i % 2 ? 60 : -60))]);
  const speech = loudness([Int16Array.from({ length: 512 }, (_, i) => (i % 2 ? 6000 : -6000))]);
  const loud = loudness([Int16Array.from({ length: 512 }, (_, i) => (i % 2 ? 32000 : -32000))]);
  assert.ok(quiet < 0.15, `quiet ${quiet}`); assert.ok(speech > 0.6 && speech < 1, `speech ${speech}`); assert.equal(loud, 1);
  const voice = createVoice({ Recorder: fakeMicrophone(4) });
  assert.deepEqual(voice.level(), { recording: false, level: 0 });
  await voice.start(); await new Promise(resolve => setTimeout(resolve, 20));
  const now = voice.level(); assert.equal(now.recording, true); assert.ok(now.level > 0.5, 'the fake microphone is loud');
  await voice.cancel(); assert.deepEqual(voice.level(), { recording: false, level: 0 });
});
