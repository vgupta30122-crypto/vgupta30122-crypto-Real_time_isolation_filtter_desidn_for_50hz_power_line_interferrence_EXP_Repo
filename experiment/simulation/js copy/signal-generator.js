/**
 * Signal Generator Module
 * Generates discrete-time clean sinusoidal signals, 50 Hz power-line interference,
 * and additive white Gaussian noise (AWGN) with parameter validation.
 *
 * Equation:
 *   x[n] = A * sin(2 * pi * f1 * n / Fs) + B * sin(2 * pi * 50 * n / Fs) + noise[n]
 */
(function (root) {
  'use strict';

  var NotchLab = (root.NotchLab = root.NotchLab || {});

  /**
   * Deterministic Mulberry32 PRNG for reproducible simulation runs when seeded.
   */
  function createPrng(seed) {
    var state = (seed >>> 0) || 0x12345678;
    return function () {
      state += 0x6d2b79f5;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Box-Muller transform generating zero-mean, unit-variance Gaussian sample.
   */
  function gaussianSample(rng) {
    var u1 = Math.max(rng(), 1e-12);
    var u2 = rng();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  /**
   * Returns a power-of-2 buffer length yielding ~4.096 seconds at standard Fs,
   * ensuring steady-state settling even at Q = 50 and fine FFT bin resolution (~0.488 Hz).
   */
  function getBufferLengthForFs(Fs) {
    if (Fs <= 250) return 1024;  // 4.096 s -> second half 512 samples (2.048 s)
    if (Fs <= 500) return 2048;  // 4.096 s -> second half 1024 samples (2.048 s)
    return 4096;                 // 4.096 s -> second half 2048 samples (2.048 s)
  }

  /**
   * Validates signal and filter configuration parameters against DSP and Nyquist constraints.
   * Returns { valid: boolean, errors: string[], warnings: string[] }.
   */
  function validateParameters(params) {
    var errors = [];
    var warnings = [];

    var Fs = Number(params.Fs);
    var f1 = Number(params.f1);
    var A = Number(params.A);
    var B = Number(params.B);
    var noiseStd = Number(params.noiseStd);
    var f0 = Number(params.f0);
    var Q = Number(params.Q);

    if (!Number.isFinite(Fs) || Fs <= 100) {
      errors.push('Sampling frequency (Fs) must be strictly greater than 100 Hz (Nyquist limit for 50 Hz interference).');
    }
    if (!Number.isFinite(f1) || f1 <= 0) {
      errors.push('Signal frequency (f1) must be greater than 0 Hz.');
    } else if (Number.isFinite(Fs) && f1 >= Fs / 2) {
      errors.push('Signal frequency (f1 = ' + f1 + ' Hz) violates the Nyquist criterion (must be < Fs/2 = ' + (Fs / 2) + ' Hz).');
    }
    if (!Number.isFinite(A) || A <= 0 || A > 20) {
      errors.push('Useful signal amplitude (A) must be between 0.01 and 20.');
    }
    if (!Number.isFinite(B) || B < 0 || B > 20) {
      errors.push('50 Hz interference amplitude (B) must be between 0 and 20.');
    }
    if (!Number.isFinite(noiseStd) || noiseStd < 0 || noiseStd > 10) {
      errors.push('Random noise standard deviation must be between 0 and 10.');
    }
    if (!Number.isFinite(f0) || f0 < 45 || f0 > 55) {
      errors.push('Notch centre frequency (f0) must be between 45 Hz and 55 Hz.');
    } else if (Number.isFinite(Fs) && f0 >= Fs / 2) {
      errors.push('Notch frequency (f0) must be less than Fs/2.');
    }
    if (!Number.isFinite(Q) || Q < 5 || Q > 50) {
      errors.push('Quality factor (Q) must be between 5 and 50.');
    }

    if (Number.isFinite(f1) && Number.isFinite(f0) && Math.abs(f1 - f0) < 2) {
      warnings.push('Useful signal frequency f1 is very close to notch frequency f0; the notch filter will also attenuate part of the useful signal.');
    }
    if (Number.isFinite(f0) && Math.abs(f0 - 50) > 0.5) {
      warnings.push('Notch frequency f0 (' + f0.toFixed(1) + ' Hz) is detuned from 50.0 Hz; 50 Hz interference suppression will be reduced.');
    }

    return {
      valid: errors.length === 0,
      errors: errors,
      warnings: warnings
    };
  }

  /**
   * Generates clean useful signal s[n] = A * sin(2 * pi * f1 * n / Fs).
   */
  function generateCleanSignal(params, startSample, length) {
    var Fs = Number(params.Fs);
    var f1 = Number(params.f1);
    var A = Number(params.A);
    var n0 = startSample || 0;
    var N = length || getBufferLengthForFs(Fs);

    var time = new Float64Array(N);
    var clean = new Float64Array(N);

    var omega1 = (2 * Math.PI * f1) / Fs;
    for (var i = 0; i < N; i++) {
      var n = n0 + i;
      time[i] = n / Fs;
      clean[i] = A * Math.sin(omega1 * n);
    }

    return { time: time, clean: clean, startSample: n0, length: N };
  }

  /**
   * Generates 50 Hz power-line interference and optional Gaussian noise for [startSample, startSample + length).
   */
  function generateInterference(params, startSample, length, rng) {
    var Fs = Number(params.Fs);
    var B = Number(params.B);
    var noiseStd = Number(params.noiseStd || 0);
    var n0 = startSample || 0;
    var N = length || getBufferLengthForFs(Fs);
    var prng = rng || createPrng((params.seed || 42) + n0);

    var powerline50 = new Float64Array(N);
    var randomNoise = new Float64Array(N);

    var omega50 = (2 * Math.PI * 50.0) / Fs;
    for (var i = 0; i < N; i++) {
      var n = n0 + i;
      powerline50[i] = B * Math.sin(omega50 * n);
      randomNoise[i] = noiseStd > 0 ? noiseStd * gaussianSample(prng) : 0;
    }

    return { powerline50: powerline50, randomNoise: randomNoise };
  }

  /**
   * Combines clean signal, 50 Hz interference, and random noise into x[n].
   */
  function combineSignals(clean, powerline50, randomNoise) {
    var N = clean.length;
    var noisy = new Float64Array(N);
    var totalNoise = new Float64Array(N);

    for (var i = 0; i < N; i++) {
      var n50 = powerline50 ? powerline50[i] : 0;
      var nr = randomNoise ? randomNoise[i] : 0;
      totalNoise[i] = n50 + nr;
      noisy[i] = clean[i] + totalNoise[i];
    }

    return { noisy: noisy, totalNoise: totalNoise };
  }

  NotchLab.SignalGenerator = {
    createPrng: createPrng,
    getBufferLengthForFs: getBufferLengthForFs,
    validateParameters: validateParameters,
    generateCleanSignal: generateCleanSignal,
    generateInterference: generateInterference,
    combineSignals: combineSignals
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NotchLab.SignalGenerator;
  }
})(typeof window !== 'undefined' ? window : globalThis);
