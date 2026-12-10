/**
 * Second-Order IIR Biquad Notch Filter Module
 *
 * Transfer function:
 *   H(z) = (b0 + b1*z^-1 + b2*z^-2) / (1 + a1*z^-1 + a2*z^-2)
 *
 * Design equations:
 *   omega0 = 2 * pi * f0 / Fs
 *   alpha  = sin(omega0) / (2 * Q)
 *   b0 =  1 / (1 + alpha)
 *   b1 = -2 * cos(omega0) / (1 + alpha)
 *   b2 =  1 / (1 + alpha)
 *   a1 = -2 * cos(omega0) / (1 + alpha)
 *   a2 = (1 - alpha) / (1 + alpha)
 *
 * Difference equation:
 *   y[n] = b0*x[n] + b1*x[n-1] + b2*x[n-2] - a1*y[n-1] - a2*y[n-2]
 */
(function (root) {
  'use strict';

  var NotchLab = (root.NotchLab = root.NotchLab || {});

  function designNotchFilter(f0, Q, Fs) {
    if (!Number.isFinite(Fs) || Fs <= 0) {
      throw new Error('Sampling frequency Fs must be positive.');
    }
    if (!Number.isFinite(f0) || f0 <= 0 || f0 >= Fs / 2) {
      throw new Error('Notch frequency f0 must satisfy 0 < f0 < Fs/2.');
    }
    if (!Number.isFinite(Q) || Q <= 0) {
      throw new Error('Quality factor Q must be positive.');
    }

    var omega0 = (2 * Math.PI * f0) / Fs;
    var sinW = Math.sin(omega0);
    var cosW = Math.cos(omega0);
    var alpha = sinW / (2 * Q);
    var norm = 1 + alpha;

    var b0 = 1 / norm;
    var b1 = (-2 * cosW) / norm;
    var b2 = 1 / norm;
    var a1 = (-2 * cosW) / norm;
    var a2 = (1 - alpha) / norm;

    var poleRadius = Math.sqrt(Math.max(0, a2));
    var bandwidthHz = f0 / Q;
    var isStable = Math.abs(a2) < 1 && Math.abs(a1) < 1 + a2;

    return {
      f0: f0,
      Q: Q,
      Fs: Fs,
      omega0: omega0,
      alpha: alpha,
      b0: b0,
      b1: b1,
      b2: b2,
      a0: 1,
      a1: a1,
      a2: a2,
      poleRadius: poleRadius,
      bandwidthHz: bandwidthHz,
      isStable: isStable
    };
  }

  function BiquadNotchFilter(coeffs) {
    this.coeffs = coeffs;
    this.x1 = 0;
    this.x2 = 0;
    this.y1 = 0;
    this.y2 = 0;
  }

  BiquadNotchFilter.prototype.setCoefficients = function (coeffs) {
    this.coeffs = coeffs;
  };

  BiquadNotchFilter.prototype.resetState = function () {
    this.x1 = 0;
    this.x2 = 0;
    this.y1 = 0;
    this.y2 = 0;
  };

  /**
   * Processes a single sample x[n] using Direct Form I difference equation.
   */
  BiquadNotchFilter.prototype.processSample = function (x0) {
    var c = this.coeffs;
    var y0 =
      c.b0 * x0 +
      c.b1 * this.x1 +
      c.b2 * this.x2 -
      c.a1 * this.y1 -
      c.a2 * this.y2;

    this.x2 = this.x1;
    this.x1 = x0;
    this.y2 = this.y1;
    this.y1 = y0;

    return y0;
  };

  /**
   * Processes an entire array sample-by-sample.
   */
  BiquadNotchFilter.prototype.processArray = function (input, resetBefore) {
    if (resetBefore !== false) {
      this.resetState();
    }
    var N = input.length;
    var output = new Float64Array(N);
    for (var i = 0; i < N; i++) {
      output[i] = this.processSample(input[i]);
    }
    return output;
  };

  /**
   * Evaluates H(e^jw) magnitude (linear & dB) and phase across [0, Fs/2],
   * including exact sampling around f0 so the notch tip is accurately resolved.
   */
  function computeFrequencyResponse(coeffs, Fs, numPoints) {
    var baseCount = numPoints || 512;
    var nyquist = Fs / 2;
    var freqSet = [];
    for (var i = 0; i < baseCount; i++) {
      freqSet.push((i / (baseCount - 1)) * nyquist);
    }
    // Insert dense sampling around f0 so sharp high-Q notches resolve down to -60 dB
    var f0 = coeffs.f0;
    for (var df = -2.0; df <= 2.0; df += 0.05) {
      var fNear = f0 + df;
      if (fNear >= 0 && fNear <= nyquist) {
        freqSet.push(fNear);
      }
    }
    freqSet.push(f0);
    freqSet.sort(function (a, b) { return a - b; });

    // Deduplicate very close frequencies
    var uniqueFreqs = [freqSet[0]];
    for (var u = 1; u < freqSet.length; u++) {
      if (freqSet[u] - uniqueFreqs[uniqueFreqs.length - 1] > 1e-6) {
        uniqueFreqs.push(freqSet[u]);
      }
    }

    var M = uniqueFreqs.length;
    var frequencies = new Float64Array(M);
    var magnitudeLinear = new Float64Array(M);
    var magnitudeDb = new Float64Array(M);
    var phaseDeg = new Float64Array(M);

    for (var idx = 0; idx < M; idx++) {
      var f = uniqueFreqs[idx];
      frequencies[idx] = f;
      var w = (2 * Math.PI * f) / Fs;
      var cos1 = Math.cos(w);
      var sin1 = Math.sin(w);
      var cos2 = Math.cos(2 * w);
      var sin2 = Math.sin(2 * w);

      // Numerator: b0 + b1*e^-jw + b2*e^-j2w
      var numRe = coeffs.b0 + coeffs.b1 * cos1 + coeffs.b2 * cos2;
      var numIm = -(coeffs.b1 * sin1 + coeffs.b2 * sin2);

      // Denominator: 1 + a1*e^-jw + a2*e^-j2w
      var denRe = 1 + coeffs.a1 * cos1 + coeffs.a2 * cos2;
      var denIm = -(coeffs.a1 * sin1 + coeffs.a2 * sin2);

      var numMag2 = numRe * numRe + numIm * numIm;
      var denMag2 = denRe * denRe + denIm * denIm;
      var mag = Math.sqrt(numMag2 / Math.max(denMag2, 1e-30));

      magnitudeLinear[idx] = mag;
      magnitudeDb[idx] = 20 * Math.log10(Math.max(mag, 1e-6));

      var numPhase = Math.atan2(numIm, numRe);
      var denPhase = Math.atan2(denIm, denRe);
      var phase = ((numPhase - denPhase) * 180) / Math.PI;
      while (phase > 180) phase -= 360;
      while (phase < -180) phase += 360;
      phaseDeg[idx] = phase;
    }

    return {
      frequencies: frequencies,
      magnitudeLinear: magnitudeLinear,
      magnitudeDb: magnitudeDb,
      phaseDeg: phaseDeg
    };
  }

  NotchLab.NotchFilter = {
    designNotchFilter: designNotchFilter,
    BiquadNotchFilter: BiquadNotchFilter,
    computeFrequencyResponse: computeFrequencyResponse
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NotchLab.NotchFilter;
  }
})(typeof window !== 'undefined' ? window : globalThis);
