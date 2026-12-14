import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AD_SCRIPT,
  analyzeScript,
  estimateWavDurationSeconds,
  formatTimecode,
  prepareTtsText,
  validateGeneratePayload,
} from './voiceover';

test('DEFAULT_AD_SCRIPT includes key Digital Business Solution script phrases', () => {
  assert.ok(DEFAULT_AD_SCRIPT.includes('Facebook aur Instagram Ads'));
  assert.ok(DEFAULT_AD_SCRIPT.includes('STORE'));
  assert.ok(DEFAULT_AD_SCRIPT.includes('Digital Business Solution'));
});

test('analyzeScript computes word count, paragraphs, and duration accurately', () => {
  const empty = analyzeScript('   ');
  assert.equal(empty.wordCount, 0);
  assert.equal(empty.estimatedSeconds, 0);
  assert.equal(empty.formattedDuration, '00:00');

  const analysis = analyzeScript(DEFAULT_AD_SCRIPT);
  assert.ok(analysis.wordCount > 150);
  assert.equal(analysis.paragraphCount, 12);
  assert.ok(analysis.estimatedSeconds >= 55 && analysis.estimatedSeconds <= 95);
  assert.match(analysis.formattedDuration, /^\d{2}:\d{2}$/);
});

test('validateGeneratePayload rejects empty text and invalid voices', () => {
  const emptyResult = validateGeneratePayload({
    text: '   ',
    voiceName: 'Fenrir',
    style: 'Confident',
  });
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.error?.includes('enter a voiceover script'));

  const invalidVoice = validateGeneratePayload({
    text: 'Hello world',
    voiceName: 'UnknownVoice',
    style: 'Confident',
  });
  assert.equal(invalidVoice.valid, false);

  const validResult = validateGeneratePayload({
    text: '  Test script  ',
    voiceName: 'Charon',
    style: '  Deep tone  ',
    mode: 'expressive',
  });
  assert.equal(validResult.valid, true);
  assert.deepEqual(validResult.normalized, {
    text: 'Test script',
    voiceName: 'Charon',
    style: 'Deep tone',
    mode: 'expressive',
  });
});

test('prepareTtsText inserts breath cues only when requested', () => {
  const sample = 'Line one.\n\nLine two.';
  assert.equal(prepareTtsText(sample, false), 'Line one.\n\nLine two.');
  assert.equal(prepareTtsText(sample, true), 'Line one.\n\n<breath> Line two.');
});

test('estimateWavDurationSeconds calculates exact duration from 24kHz mono 16-bit WAV size', () => {
  // 24000 Hz * 1 ch * 2 bytes = 48000 bytes/sec
  const twoSecondsWavBytes = 44 + 48000 * 2;
  assert.equal(estimateWavDurationSeconds(twoSecondsWavBytes), 2);
  assert.equal(estimateWavDurationSeconds(44), 0);
  assert.equal(formatTimecode(65), '01:05');
});
