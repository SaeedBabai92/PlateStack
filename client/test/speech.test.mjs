import test from 'node:test';
import assert from 'node:assert/strict';
import { canListen, listen } from '../src/speech.web.js';

// Simulate browser events without using a microphone or a network service.
function fakeSpeech(t, local = true) {
  const speech = { started: false, stopped: false };
  if (local) speech.processLocally = false;
  speech.start = () => { speech.started = true; };
  speech.abort = () => { speech.stopped = true; };
  globalThis.SpeechRecognition = class { constructor() { return speech; } };
  t.after(() => { delete globalThis.SpeechRecognition; });
  return speech;
}

test('only an available local model enables the mic for the selected language', async (t) => {
  const speech = fakeSpeech(t);
  assert.equal(await canListen('fi-FI'), false);
  let state;
  globalThis.SpeechRecognition.available = async ({ langs, processLocally }) => {
    assert.equal(processLocally, true);
    return langs[0] === 'fi-FI' ? state : 'unavailable';
  };
  for (state of ['downloadable', 'downloading', 'unavailable', null]) {
    assert.equal(await canListen('fi-FI'), false);
  }
  state = 'available';
  assert.equal(await canListen('fi-FI'), true);
  assert.equal(await canListen('en-US'), false);
  globalThis.SpeechRecognition.available = () => { throw new Error('Blocked'); };
  assert.equal(await canListen('fi-FI'), false);
  assert.equal(speech.started, false);
});

test('a browser without local speech never starts the microphone', async (t) => {
  const speech = fakeSpeech(t, false);
  globalThis.SpeechRecognition.available = async () => 'available';
  assert.equal(await canListen('fi-FI'), false);
  await assert.rejects(listen('fi-FI', new AbortController().signal), /ERR_UNAVAILABLE/);
  assert.equal(speech.started, false);
});

test('one local result is returned even if the browser immediately closes', async (t) => {
  const speech = fakeSpeech(t);
  const pending = listen('fi-FI', new AbortController().signal);
  assert.equal(speech.lang, 'fi-FI');
  assert.equal(speech.processLocally, true);
  speech.onresult({ results: [[{ transcript: 'kanaa 200 g' }]] });
  speech.onend();
  assert.equal(await pending, 'kanaa 200 g');
});

test('empty results are treated as silence', async (t) => {
  const speech = fakeSpeech(t);
  const pending = listen('fi-FI', new AbortController().signal);
  speech.onresult({ results: [] });
  await assert.rejects(pending, /ERR_SPEECH/);
});

test('aborting ignores late speech and leaves the input alone', async (t) => {
  const speech = fakeSpeech(t);
  const controller = new AbortController();
  const pending = listen('en-US', controller.signal);
  controller.abort();
  speech.onresult({ results: [[{ transcript: 'unwanted' }]] });
  await assert.rejects(pending, /ERR_CANCELLED/);
  assert.ok(speech.stopped);
});

test('permission, missing language and silence give different errors', async (t) => {
  const speech = fakeSpeech(t);
  for (const [error, expected] of [['not-allowed', /ERR_PERMISSION/],
    ['language-not-supported', /ERR_UNAVAILABLE/], ['no-speech', /ERR_SPEECH/]]) {
    const pending = listen('en-US', new AbortController().signal);
    speech.onerror({ error });
    await assert.rejects(pending, expected);
  }
});
