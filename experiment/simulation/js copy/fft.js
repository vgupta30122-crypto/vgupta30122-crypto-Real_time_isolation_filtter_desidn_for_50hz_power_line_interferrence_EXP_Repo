/**
 * Radix-2 Cooley-Tukey Fast Fourier Transform (FFT) Module
 * Computes single-sided amplitude and dB spectra with Hann window coherent-gain correction.
 */
(function (root) {
  'use strict';

  var NotchLab = (root.NotchLab = root.NotchLab || {});

  function isPowerOfTwo(n) {
    return n > 0 && (n & (n - 1)) === 0;
  }

  function nextPowerOfTwo(n) {
    var p = 1;
    while (p < n) p <<= 1;
    return p;
  }

  /**
   * In-place iterative Radix-2 Cooley-Tukey FFT on real/imag Float64Arrays of length N (power of 2).
   */
  function fft(re, im) {
    var N = re.length;
    if (!isPowerOfTwo(N)) {
      throw new Error('FFT input length must be a power of 2.');
    }

    // Bit-reversal permutation
    for (var i = 1, j = 0; i < N; i++) {
      var bit = N >> 1;
      for (; j & bit; bit >>= 1) {
        j ^= bit;
      }
      j ^= bit;
      if (i < j) {
        var tmpRe = re[i];
        re[i] = re[j];
        re[j] = tmpRe;

        var tmpIm = im[i];
        im[i] = im[j];
        im[j] = tmpIm;
      }
    }

    // Butterfly stages
    for (var len = 2; len <= N; len <<= 1) {
      var halfLen = len >> 1;
      var angleStep = (-2 * Math.PI) / len;
      var wStepRe = Math.cos(angleStep);
      var wStepIm = Math.sin(angleStep);

      for (var start = 0; start < N; start += len) {
        var wRe = 1.0;
        var wIm = 0.0;

        for (var k = 0; k < halfLen; k++) {
          var evenIdx = start + k;
          var oddIdx = evenIdx + halfLen;

          var tRe = wRe * re[oddIdx] - wIm * im[oddIdx];
          var tIm = wRe * im[oddIdx] + wIm * re[oddIdx];

          re[oddIdx] = re[evenIdx] - tRe;
          im[oddIdx] = im[evenIdx] - tIm;
          re[evenIdx] = re[evenIdx] + tRe;
          im[evenIdx] = im[evenIdx] + tIm;

          var nextWRe = wRe * wStepRe - wIm * wStepIm;
          wIm = wRe * wStepIm + wIm * wStepRe;
          wRe = nextWRe;
        }
      }
    }
  }

  /**
   * Computes single-sided frequency spectrum for a real signal slice.
   * Uses Hann window with coherent gain normalization so peak amplitude equals sinusoid amplitude.
   */
  function computeSpectrum(signal, Fs, options) {
    var opts = options || {};
    var startIndex = opts.startIndex || 0;
    var sliceLen = opts.length || (signal.length - startIndex);
    var N = isPowerOfTwo(sliceLen) ? sliceLen : nextPowerOfTwo(sliceLen);
    var useWindow = opts.window !== false;

    var re = new Float64Array(N);
    var im = new Float64Array(N);
    var winSum = 0;
    var activeCount = Math.min(sliceLen, signal.length - startIndex);

    for (var i = 0; i < activeCount; i++) {
      var w = useWindow
        ? 0.5 * (1 - Math.cos((2 * Math.PI * i) / (activeCount - 1 || 1)))
        : 1.0;
      re[i] = signal[startIndex + i] * w;
      winSum += w;
    }
    if (winSum <= 0) winSum = activeCount || 1;

    fft(re, im);

    var halfBins = Math.floor(N / 2) + 1;
    var frequencies = new Float64Array(halfBins);
    var magnitudes = new Float64Array(halfBins);
    var magnitudesDb = new Float64Array(halfBins);
    var df = Fs / N;

    for (var k = 0; k < halfBins; k++) {
      frequencies[k] = k * df;
      var mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
      // Single-sided amplitude normalization (DC & Nyquist are not doubled)
      var scale = (k === 0 || k === N / 2) ? (1.0 / winSum) : (2.0 / winSum);
      var amp = mag * scale;
      magnitudes[k] = amp;
      magnitudesDb[k] = 20 * Math.log10(Math.max(amp, 1e-6));
    }

    return {
      frequencies: frequencies,
      magnitudes: magnitudes,
      magnitudesDb: magnitudesDb,
      df: df,
      fftSize: N
    };
  }

  /**
   * Finds the peak magnitude near a target frequency (within +/- toleranceHz).
   */
  function getPeakNearFrequency(spectrum, targetFreq, toleranceHz) {
    var tol = toleranceHz != null ? toleranceHz : 1.5;
    var freqs = spectrum.frequencies;
    var mags = spectrum.magnitudes;
    var bestMag = 0;
    var bestFreq = targetFreq;

    for (var i = 0; i < freqs.length; i++) {
      if (Math.abs(freqs[i] - targetFreq) <= tol) {
        if (mags[i] >= bestMag) {
          bestMag = mags[i];
          bestFreq = freqs[i];
        }
      }
    }

    return {
      frequency: bestFreq,
      magnitude: bestMag,
      magnitudeDb: 20 * Math.log10(Math.max(bestMag, 1e-6))
    };
  }

  /**
   * Computes local magnitude interpolated/sampled directly at targetFreq bin.
   */
  function getMagnitudeAtExactFrequency(spectrum, targetFreq) {
    var freqs = spectrum.frequencies;
    var mags = spectrum.magnitudes;
    var closestIdx = 0;
    var minDiff = Infinity;
    for (var i = 0; i < freqs.length; i++) {
      var diff = Math.abs(freqs[i] - targetFreq);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = i;
      }
    }
    return {
      frequency: freqs[closestIdx],
      magnitude: mags[closestIdx],
      magnitudeDb: spectrum.magnitudesDb[closestIdx]
    };
  }

  NotchLab.FFT = {
    isPowerOfTwo: isPowerOfTwo,
    nextPowerOfTwo: nextPowerOfTwo,
    fft: fft,
    computeSpectrum: computeSpectrum,
    getPeakNearFrequency: getPeakNearFrequency,
    getMagnitudeAtExactFrequency: getMagnitudeAtExactFrequency
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NotchLab.FFT;
  }
})(typeof window !== 'undefined' ? window : globalThis);
