/**
 * Performance Calculations Module
 * Computes RMS values, SNR before/after filtering, 50 Hz spectral attenuation (dB),
 * percentage reduction of 50 Hz interference, and steady-state window indices.
 */
(function (root) {
  'use strict';

  var NotchLab = (root.NotchLab = root.NotchLab || {});

  /**
   * Computes Root Mean Square (RMS) over [startIndex, length).
   */
  function computeRMS(arr, startIndex, length) {
    var start = startIndex || 0;
    var end = length ? Math.min(arr.length, start + length) : arr.length;
    var count = end - start;
    if (count <= 0) return 0;

    var sumSq = 0;
    for (var i = start; i < end; i++) {
      sumSq += arr[i] * arr[i];
    }
    return Math.sqrt(sumSq / count);
  }

  /**
   * Computes RMS of the difference (a[i] - b[i]) over [startIndex, length).
   */
  function computeErrorRMS(a, b, startIndex, length) {
    var start = startIndex || 0;
    var end = length ? Math.min(a.length, b.length, start + length) : Math.min(a.length, b.length);
    var count = end - start;
    if (count <= 0) return 0;

    var sumSq = 0;
    for (var i = start; i < end; i++) {
      var diff = a[i] - b[i];
      sumSq += diff * diff;
    }
    return Math.sqrt(sumSq / count);
  }

  /**
   * Computes steady-state evaluation index (second half of buffer, exact power-of-2 length)
   * so high-Q IIR filter transient settling does not bias steady-state attenuation measurements.
   */
  function getSteadyStateRange(totalLength) {
    var half = Math.floor(totalLength / 2);
    return {
      startIndex: half,
      length: totalLength - half
    };
  }

  /**
   * Computes complete experiment performance metrics from actual simulation arrays and spectra.
   */
  function analyzePerformance(data) {
    var clean = data.clean;
    var noisy = data.noisy;
    var filtered = data.filtered;
    var spectrumBefore = data.spectrumBefore;
    var spectrumAfter = data.spectrumAfter;

    var range = getSteadyStateRange(clean.length);
    var sIdx = range.startIndex;
    var sLen = range.length;

    var cleanRms = computeRMS(clean, sIdx, sLen);
    var inputRms = computeRMS(noisy, sIdx, sLen);
    var outputRms = computeRMS(filtered, sIdx, sLen);

    var noiseBeforeRms = computeErrorRMS(noisy, clean, sIdx, sLen);
    var noiseAfterRms = computeErrorRMS(filtered, clean, sIdx, sLen);

    var snrBeforeDb =
      noiseBeforeRms > 1e-12
        ? 20 * Math.log10(cleanRms / noiseBeforeRms)
        : 99.9;
    var snrAfterDb =
      noiseAfterRms > 1e-12
        ? 20 * Math.log10(cleanRms / noiseAfterRms)
        : 99.9;
    var snrImprovementDb = snrAfterDb - snrBeforeDb;

    var overallNoiseAttenuationDb =
      noiseBeforeRms > 1e-12 && noiseAfterRms > 1e-12
        ? 20 * Math.log10(noiseBeforeRms / noiseAfterRms)
        : 0;

    var fftModule = NotchLab.FFT;
    var peak50Before = fftModule.getPeakNearFrequency(spectrumBefore, 50.0, 1.5);
    var peak50After = fftModule.getMagnitudeAtExactFrequency(spectrumAfter, 50.0);

    // If notch frequency is slightly offset from 50 Hz, inspect peak around 50 Hz in after-spectrum too
    var peak50AfterNear = fftModule.getPeakNearFrequency(spectrumAfter, 50.0, 1.0);
    var mag50Before = peak50Before.magnitude;
    var mag50After = Math.max(peak50After.magnitude, peak50AfterNear.magnitude);

    var attenuation50HzDb = 0;
    var reduction50HzPercent = 0;
    if (mag50Before > 1e-9) {
      attenuation50HzDb = 20 * Math.log10(mag50Before / Math.max(mag50After, 1e-9));
      reduction50HzPercent = (1 - mag50After / mag50Before) * 100;
    }

    return {
      cleanRms: cleanRms,
      inputRms: inputRms,
      outputRms: outputRms,
      noiseBeforeRms: noiseBeforeRms,
      noiseAfterRms: noiseAfterRms,
      snrBeforeDb: snrBeforeDb,
      snrAfterDb: snrAfterDb,
      snrImprovementDb: snrImprovementDb,
      overallNoiseAttenuationDb: overallNoiseAttenuationDb,
      mag50Before: mag50Before,
      mag50After: mag50After,
      attenuation50HzDb: attenuation50HzDb,
      reduction50HzPercent: reduction50HzPercent,
      steadyStartIndex: sIdx,
      steadyLength: sLen
    };
  }

  NotchLab.Calculations = {
    computeRMS: computeRMS,
    computeErrorRMS: computeErrorRMS,
    getSteadyStateRange: getSteadyStateRange,
    analyzePerformance: analyzePerformance
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NotchLab.Calculations;
  }
})(typeof window !== 'undefined' ? window : globalThis);
