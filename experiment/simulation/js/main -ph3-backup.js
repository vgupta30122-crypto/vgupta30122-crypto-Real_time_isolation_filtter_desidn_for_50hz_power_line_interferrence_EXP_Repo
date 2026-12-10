/**
 * Virtual Labs (PH3) - Real-Time Digital Notch Filter Design
 * 50 Hz Power-Line Interference Removal Simulation
 */

(function () {
    "use strict";

    const FFT_SIZE = 1024;
    const MAX_BUFFER = 2048;

    // DOM Elements (preserving all core PH3 template IDs)
    const el = {
        signalType: document.getElementById("signalType"),
        signalFreqGroup: document.getElementById("signalFreqGroup"),
        signalFreq: document.getElementById("signalFreq"),
        signalFreqRange: document.getElementById("signalFreqRange"),
        signalFreqVal: document.getElementById("signalFreqVal"),

        signalAmp: document.getElementById("signalAmp"),
        signalAmpRange: document.getElementById("signalAmpRange"),
        signalAmpVal: document.getElementById("signalAmpVal"),

        interferenceToggle: document.getElementById("interferenceToggle"),
        frequency: document.getElementById("frequency"),
        frequencyRange: document.getElementById("frequencyRange"),
        frequencyVal: document.getElementById("frequencyVal"),

        interferenceAmp: document.getElementById("interferenceAmp"),
        interferenceAmpRange: document.getElementById("interferenceAmpRange"),
        interferenceAmpVal: document.getElementById("interferenceAmpVal"),

        noiseToggle: document.getElementById("noiseToggle"),
        noiseAmpGroup: document.getElementById("noiseAmpGroup"),
        noiseAmp: document.getElementById("noiseAmp"),
        noiseAmpRange: document.getElementById("noiseAmpRange"),
        noiseAmpVal: document.getElementById("noiseAmpVal"),

        sampling: document.getElementById("sampling"),
        samplingRange: document.getElementById("samplingRange"),
        samplingVal: document.getElementById("samplingVal"),

        notchFrequency: document.getElementById("notchFrequency"),
        notchFrequencyRange: document.getElementById("notchFrequencyRange"),
        notchFrequencyVal: document.getElementById("notchFrequencyVal"),
        lockNotch: document.getElementById("lockNotch"),

        quality: document.getElementById("quality"),
        qualityRange: document.getElementById("qualityRange"),
        qualityVal: document.getElementById("qualityVal"),

        showCleanOverlay: document.getElementById("showCleanOverlay"),
        responseDbToggle: document.getElementById("responseDbToggle"),
        showPhaseToggle: document.getElementById("showPhaseToggle"),

        startBtn: document.getElementById("startBtn"),
        stopBtn: document.getElementById("stopBtn"),
        filterBtn: document.getElementById("filterBtn"),
        recordBtn: document.getElementById("recordBtn"),
        resetBtn: document.getElementById("resetBtn"),
        exportCsvBtn: document.getElementById("exportCsvBtn"),
        clearObsBtn: document.getElementById("clearObsBtn"),

        status: document.getElementById("status"),
        nyquistBanner: document.getElementById("nyquistBanner"),

        cardNotchFreq: document.getElementById("cardNotchFreq"),
        cardSamplingFreq: document.getElementById("cardSamplingFreq"),
        cardFilterState: document.getElementById("cardFilterState"),

        coeffB0: document.getElementById("coeffB0"),
        coeffB1: document.getElementById("coeffB1"),
        coeffB2: document.getElementById("coeffB2"),
        coeffA1: document.getElementById("coeffA1"),
        coeffA2: document.getElementById("coeffA2"),
        coeffR: document.getElementById("coeffR"),
        diffEqText: document.getElementById("diffEqText"),

        resultFrequency: document.getElementById("resultFrequency"),
        resultBandwidth: document.getElementById("resultBandwidth"),
        resultQ: document.getElementById("resultQ"),
        resultOmega: document.getElementById("resultOmega"),
        resultAttenuation: document.getElementById("resultAttenuation"),
        resultSnrIn: document.getElementById("resultSnrIn"),
        resultSnrOut: document.getElementById("resultSnrOut"),
        resultSnrGain: document.getElementById("resultSnrGain"),
        resultRmse: document.getElementById("resultRmse"),
        resultCorrelation: document.getElementById("resultCorrelation"),

        cleanCanvas: document.getElementById("cleanCanvas"),
        inputCanvas: document.getElementById("inputCanvas"),
        outputCanvas: document.getElementById("outputCanvas"),
        responseCanvas: document.getElementById("responseCanvas"),
        spectrumCanvas: document.getElementById("spectrumCanvas"),
        pzCanvas: document.getElementById("pzCanvas"),

        observationBody: document.getElementById("observationBody"),
        conclusionSummary: document.getElementById("conclusionSummary")
    };

    // Simulation State
    const state = {
        running: false,
        hasStarted: false,
        filterEnabled: false,
        sampleIndex: 0,
        lastTimestamp: null,
        sampleAccumulator: 0,
        animFrameId: null,

        // Buffers
        cleanBuf: [],
        inputBuf: [],
        outputBuf: [],

        // Direct Form I / II delay states
        x1: 0,
        x2: 0,
        y1: 0,
        y2: 0,

        // Current parameters & coefficients
        params: {
            signalType: "sine",
            signalFreq: 10,
            signalAmp: 1.0,
            interferenceEnabled: true,
            interferenceFreq: 50,
            interferenceAmp: 0.6,
            noiseEnabled: false,
            noiseAmp: 0.08,
            fs: 1000,
            notchFreq: 50,
            lockNotch: true,
            Q: 30
        },
        coeffs: null,
        metrics: {
            attenuationDb: null,
            snrInDb: null,
            snrOutDb: null,
            snrGainDb: null,
            rmse: null,
            correlation: null
        },
        observations: []
    };

    /* ------------------------------------------------------------------
     * DSP Core: 2nd-Order Digital IIR Notch Filter
     * ------------------------------------------------------------------ */
    function computeNotchCoefficients(f0, fs, Q) {
        if (!Number.isFinite(f0) || !Number.isFinite(fs) || !Number.isFinite(Q) || fs <= 0 || f0 <= 0 || f0 >= fs / 2 || Q < 0.5) {
            return {
                valid: false,
                omega0: NaN,
                alpha: NaN,
                b0: 1, b1: 0, b2: 0, a1: 0, a2: 0,
                r: NaN,
                bandwidth: NaN,
                poles: [],
                zeros: []
            };
        }

        const omega0 = (2 * Math.PI * f0) / fs;
        const alpha = Math.sin(omega0) / (2 * Q);
        const norm = 1 + alpha;

        const b0 = 1 / norm;
        const b1 = (-2 * Math.cos(omega0)) / norm;
        const b2 = 1 / norm;
        const a1 = (-2 * Math.cos(omega0)) / norm;
        const a2 = (1 - alpha) / norm;

        // Zeros on unit circle: e^(+/- j*omega0)
        const zeros = [
            { re: Math.cos(omega0), im: Math.sin(omega0) },
            { re: Math.cos(omega0), im: -Math.sin(omega0) }
        ];

        // Poles from z^2 + a1*z + a2 = 0
        const disc = a1 * a1 - 4 * a2;
        let poles;
        let r;
        if (disc < 0) {
            const realPart = -a1 / 2;
            const imagPart = Math.sqrt(-disc) / 2;
            r = Math.sqrt(realPart * realPart + imagPart * imagPart);
            poles = [
                { re: realPart, im: imagPart },
                { re: realPart, im: -imagPart }
            ];
        } else {
            const sqrtDisc = Math.sqrt(disc);
            const p1 = (-a1 + sqrtDisc) / 2;
            const p2 = (-a1 - sqrtDisc) / 2;
            r = Math.max(Math.abs(p1), Math.abs(p2));
            poles = [
                { re: p1, im: 0 },
                { re: p2, im: 0 }
            ];
        }

        return {
            valid: true,
            omega0,
            alpha,
            b0,
            b1,
            b2,
            a1,
            a2,
            r,
            bandwidth: f0 / Q,
            zeros,
            poles
        };
    }

    function evaluateFrequencyResponse(coeffs, fs, numPoints) {
        const freqs = new Float64Array(numPoints);
        const magLinear = new Float64Array(numPoints);
        const magDb = new Float64Array(numPoints);
        const phaseDeg = new Float64Array(numPoints);

        if (!coeffs.valid) {
            return { freqs, magLinear, magDb, phaseDeg };
        }

        const nyquist = fs / 2;
        const { b0, b1, b2, a1, a2 } = coeffs;

        for (let i = 0; i < numPoints; i++) {
            const f = (i / (numPoints - 1)) * nyquist;
            const w = (2 * Math.PI * f) / fs;
            const cos1 = Math.cos(w);
            const sin1 = Math.sin(w);
            const cos2 = Math.cos(2 * w);
            const sin2 = Math.sin(2 * w);

            // B(e^jw) = b0 + b1*e^-jw + b2*e^-j2w
            const bRe = b0 + b1 * cos1 + b2 * cos2;
            const bIm = -(b1 * sin1 + b2 * sin2);

            // A(e^jw) = 1 + a1*e^-jw + a2*e^-j2w
            const aRe = 1 + a1 * cos1 + a2 * cos2;
            const aIm = -(a1 * sin1 + a2 * sin2);

            const denom = aRe * aRe + aIm * aIm || 1e-18;
            const hRe = (bRe * aRe + bIm * aIm) / denom;
            const hIm = (bIm * aRe - bRe * aIm) / denom;

            const mag = Math.sqrt(hRe * hRe + hIm * hIm);
            freqs[i] = f;
            magLinear[i] = mag;
            magDb[i] = 20 * Math.log10(Math.max(mag, 1e-5));
            phaseDeg[i] = (Math.atan2(hIm, hRe) * 180) / Math.PI;
        }

        return { freqs, magLinear, magDb, phaseDeg };
    }

    function resetFilterStates() {
        state.x1 = 0;
        state.x2 = 0;
        state.y1 = 0;
        state.y2 = 0;
    }

    function applyFilterSample(x) {
        if (!state.filterEnabled || !state.coeffs || !state.coeffs.valid) {
            return x;
        }
        const { b0, b1, b2, a1, a2 } = state.coeffs;
        const y = b0 * x + b1 * state.x1 + b2 * state.x2 - a1 * state.y1 - a2 * state.y2;

        state.x2 = state.x1;
        state.x1 = x;
        state.y2 = state.y1;
        state.y1 = y;

        return y;
    }

    /* ------------------------------------------------------------------
     * Signal Generation
     * ------------------------------------------------------------------ */
    function gaussianRandom() {
        const u1 = Math.max(Math.random(), 1e-12);
        const u2 = Math.random();
        return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    }

    function syntheticEcgSample(tSec) {
        // 72 BPM -> 1.2 Hz heart rate
        const period = 1 / 1.2;
        const phase = (tSec % period) / period; // [0, 1)

        function gauss(center, width, amp) {
            const d = (phase - center) / width;
            return amp * Math.exp(-0.5 * d * d);
        }

        // P, Q, R, S, T morphological components
        return (
            gauss(0.18, 0.025, 0.16) +
            gauss(0.28, 0.008, -0.14) +
            gauss(0.305, 0.009, 1.0) +
            gauss(0.33, 0.009, -0.26) +
            gauss(0.50, 0.045, 0.30)
        );
    }

    function generateSample(n) {
        const p = state.params;
        const t = n / p.fs;
        let clean = 0;

        if (p.signalType === "sine") {
            clean = p.signalAmp * Math.sin(2 * Math.PI * p.signalFreq * t);
        } else if (p.signalType === "ecg") {
            clean = p.signalAmp * syntheticEcgSample(t);
        } else {
            clean =
                p.signalAmp *
                (0.7 * Math.sin(2 * Math.PI * p.signalFreq * t) +
                    0.45 * Math.sin(2 * Math.PI * (2.5 * p.signalFreq) * t));
        }

        let interference = 0;
        if (p.interferenceEnabled) {
            interference = p.interferenceAmp * Math.sin(2 * Math.PI * p.interferenceFreq * t);
        }

        let noise = 0;
        if (p.noiseEnabled) {
            noise = p.noiseAmp * gaussianRandom();
        }

        const noisy = clean + interference + noise;
        const filtered = applyFilterSample(noisy);

        return { clean, noisy, filtered };
    }

    /* ------------------------------------------------------------------
     * Radix-2 Cooley-Tukey FFT (N must be power of 2)
     * ------------------------------------------------------------------ */
    function computeFFT(samples) {
        const N = samples.length;
        const re = new Float64Array(N);
        const im = new Float64Array(N);

        // Apply Hann window with coherent gain correction
        for (let i = 0; i < N; i++) {
            const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (N - 1)));
            re[i] = samples[i] * w;
        }

        // Bit-reversal permutation
        let j = 0;
        for (let i = 1; i < N; i++) {
            let bit = N >> 1;
            while (j & bit) {
                j ^= bit;
                bit >>= 1;
            }
            j ^= bit;
            if (i < j) {
                const tmp = re[i];
                re[i] = re[j];
                re[j] = tmp;
            }
        }

        // Iterative butterfly stages
        for (let len = 2; len <= N; len <<= 1) {
            const half = len >> 1;
            const angleStep = (-2 * Math.PI) / len;
            for (let i = 0; i < N; i += len) {
                for (let k = 0; k < half; k++) {
                    const angle = angleStep * k;
                    const wRe = Math.cos(angle);
                    const wIm = Math.sin(angle);
                    const evenIdx = i + k;
                    const oddIdx = evenIdx + half;

                    const tRe = wRe * re[oddIdx] - wIm * im[oddIdx];
                    const tIm = wRe * im[oddIdx] + wIm * re[oddIdx];

                    re[oddIdx] = re[evenIdx] - tRe;
                    im[oddIdx] = im[evenIdx] - tIm;
                    re[evenIdx] += tRe;
                    im[evenIdx] += tIm;
                }
            }
        }

        // Single-sided magnitude spectrum (compensated for Hann coherent gain = 0.5)
        const halfN = N >> 1;
        const mag = new Float64Array(halfN + 1);
        for (let k = 0; k <= halfN; k++) {
            const m = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
            mag[k] = k === 0 || k === halfN ? (2 * m) / N : (4 * m) / N;
        }

        return mag;
    }

    /* ------------------------------------------------------------------
     * Performance Metrics
     * ------------------------------------------------------------------ */
    function updatePerformanceMetrics() {
        const len = state.inputBuf.length;
        if (len < 64) {
            state.metrics = { attenuationDb: null, snrInDb: null, snrOutDb: null, snrGainDb: null, rmse: null, correlation: null };
            return;
        }

        // Evaluate SNR, RMSE, and correlation over the most recent steady-state slice
        const evalCount = Math.min(len, 512);
        const startIdx = len - evalCount;

        let sigPower = 0;
        let inNoisePower = 0;
        let outNoisePower = 0;
        let sumS = 0;
        let sumY = 0;

        for (let i = startIdx; i < len; i++) {
            const s = state.cleanBuf[i];
            const x = state.inputBuf[i];
            const y = state.outputBuf[i];
            sigPower += s * s;
            inNoisePower += (x - s) * (x - s);
            outNoisePower += (y - s) * (y - s);
            sumS += s;
            sumY += y;
        }

        const meanS = sumS / evalCount;
        const meanY = sumY / evalCount;
        let covSY = 0;
        let varS = 0;
        let varY = 0;
        for (let i = startIdx; i < len; i++) {
            const ds = state.cleanBuf[i] - meanS;
            const dy = state.outputBuf[i] - meanY;
            covSY += ds * dy;
            varS += ds * ds;
            varY += dy * dy;
        }
        const denomCorr = Math.sqrt(varS * varY);
        const correlation = denomCorr > 1e-12 ? covSY / denomCorr : null;

        const rmse = Math.sqrt(outNoisePower / evalCount);
        const snrInDb = inNoisePower > 1e-12 ? 10 * Math.log10(sigPower / inNoisePower) : null;
        const snrOutDb = outNoisePower > 1e-12 ? 10 * Math.log10(sigPower / outNoisePower) : null;
        const snrGainDb = snrInDb !== null && snrOutDb !== null ? snrOutDb - snrInDb : null;

        let attenuationDb = null;
        if (len >= FFT_SIZE && state.params.interferenceEnabled && state.params.interferenceAmp > 0) {
            const xSlice = state.inputBuf.slice(len - FFT_SIZE);
            const ySlice = state.outputBuf.slice(len - FFT_SIZE);
            const specX = computeFFT(xSlice);
            const specY = computeFFT(ySlice);

            const targetBin = Math.round((state.params.notchFreq * FFT_SIZE) / state.params.fs);
            const bStart = Math.max(1, targetBin - 2);
            const bEnd = Math.min(specX.length - 1, targetBin + 2);

            let peakX = 0;
            let peakBin = targetBin;
            for (let b = bStart; b <= bEnd; b++) {
                if (specX[b] > peakX) {
                    peakX = specX[b];
                    peakBin = b;
                }
            }
            const valY = specY[Math.min(Math.max(peakBin, 1), specY.length - 1)];
            if (peakX > 1e-3) {
                attenuationDb = 20 * Math.log10(peakX / Math.max(valY, 1e-7));
            }
        }

        state.metrics = { attenuationDb, snrInDb, snrOutDb, snrGainDb, rmse, correlation };
    }

    /* ------------------------------------------------------------------
     * Canvas Drawing Helpers
     * ------------------------------------------------------------------ */
    function prepareCanvas(canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const cssW = rect.width > 0 ? rect.width : canvas.width;
        const cssH = rect.height > 0 ? rect.height : canvas.height;
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);

        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }

        const ctx = canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { ctx, w: cssW, h: cssH };
    }

    function drawGrid(ctx, pad, plotW, plotH, xTicks, yTicks) {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
        ctx.lineWidth = 1;

        for (let i = 0; i <= xTicks; i++) {
            const x = pad.left + (i / xTicks) * plotW;
            ctx.beginPath();
            ctx.moveTo(x, pad.top);
            ctx.lineTo(x, pad.top + plotH);
            ctx.stroke();
        }

        for (let i = 0; i <= yTicks; i++) {
            const y = pad.top + (i / yTicks) * plotH;
            ctx.beginPath();
            ctx.moveTo(pad.left, y);
            ctx.lineTo(pad.left + plotW, y);
            ctx.stroke();
        }
    }

    function drawPlaceholder(ctx, w, h, message) {
        ctx.fillStyle = "#0b1220";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 13px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(message, w / 2, h / 2);
    }

    function drawTimeWaveform(canvas, samples, cleanRef, lineColor, emptyMsg) {
        const { ctx, w, h } = prepareCanvas(canvas);
        ctx.fillStyle = "#0b1220";
        ctx.fillRect(0, 0, w, h);

        if (samples.length < 2) {
            drawPlaceholder(ctx, w, h, emptyMsg);
            return;
        }

        const pad = { top: 18, right: 26, bottom: 30, left: 46 };
        const plotW = w - pad.left - pad.right;
        const plotH = h - pad.top - pad.bottom;

        // Determine display window (0.5 s for sine/multitone, 1.5 s for ECG)
        const desiredSec = state.params.signalType === "ecg" ? 1.5 : 0.5;
        const windowSamples = Math.min(samples.length, Math.max(40, Math.round(state.params.fs * desiredSec)));
        const slice = samples.slice(samples.length - windowSamples);
        const cleanSlice = cleanRef.slice(cleanRef.length - windowSamples);

        let maxAbs = 0.5;
        for (let i = 0; i < slice.length; i++) {
            const a = Math.abs(slice[i]);
            if (a > maxAbs) maxAbs = a;
            const c = Math.abs(cleanSlice[i]);
            if (c > maxAbs) maxAbs = c;
        }
        const yMax = Math.ceil(maxAbs * 1.15 * 4) / 4;

        drawGrid(ctx, pad, plotW, plotH, 5, 4);

        // Zero axis
        const zeroY = pad.top + plotH / 2;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
        ctx.beginPath();
        ctx.moveTo(pad.left, zeroY);
        ctx.lineTo(pad.left + plotW, zeroY);
        ctx.stroke();

        // Optional clean reference overlay
        if (el.showCleanOverlay.checked && cleanSlice.length > 1) {
            ctx.save();
            ctx.strokeStyle = "rgba(96, 165, 250, 0.65)";
            ctx.lineWidth = 1.4;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            for (let i = 0; i < cleanSlice.length; i++) {
                const x = pad.left + (i / (cleanSlice.length - 1)) * plotW;
                const y = zeroY - (cleanSlice[i] / yMax) * (plotH / 2);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.restore();
        }

        // Primary signal trace
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        for (let i = 0; i < slice.length; i++) {
            const x = pad.left + (i / (slice.length - 1)) * plotW;
            const y = zeroY - (slice[i] / yMax) * (plotH / 2);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Axis labels
        ctx.fillStyle = "#94a3b8";
        ctx.font = "11px 'Segoe UI', sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(`+${yMax.toFixed(2)}`, pad.left - 6, pad.top + 4);
        ctx.fillText("0.00", pad.left - 6, zeroY);
        ctx.fillText(`-${yMax.toFixed(2)}`, pad.left - 6, pad.top + plotH - 4);

        const durationMs = ((slice.length - 1) / state.params.fs) * 1000;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        for (let i = 0; i <= 5; i++) {
            const x = pad.left + (i / 5) * plotW;
            const tMs = ((i / 5) * durationMs).toFixed(0);
            ctx.fillText(`${tMs} ms`, x, pad.top + plotH + 7);
        }
    }

    function drawFrequencyResponse() {
        const { ctx, w, h } = prepareCanvas(el.responseCanvas);
        ctx.fillStyle = "#0b1220";
        ctx.fillRect(0, 0, w, h);

        if (!state.coeffs || !state.coeffs.valid) {
            drawPlaceholder(ctx, w, h, "Invalid filter parameters (f0 must be < fs / 2)");
            return;
        }

        const pad = { top: 22, right: el.showPhaseToggle.checked ? 48 : 26, bottom: 32, left: 48 };
        const plotW = w - pad.left - pad.right;
        const plotH = h - pad.top - pad.bottom;
        const fs = state.params.fs;
        const nyquist = fs / 2;
        const useDb = el.responseDbToggle.checked;

        const resp = evaluateFrequencyResponse(state.coeffs, fs, 512);
        drawGrid(ctx, pad, plotW, plotH, 5, 4);

        const minDb = -60;
        const maxDb = 5;

        const mapYMag = (idx) => {
            if (useDb) {
                const clamped = Math.max(minDb, Math.min(maxDb, resp.magDb[idx]));
                return pad.top + ((maxDb - clamped) / (maxDb - minDb)) * plotH;
            }
            const clamped = Math.max(0, Math.min(1.1, resp.magLinear[idx]));
            return pad.top + ((1.1 - clamped) / 1.1) * plotH;
        };

        // -3 dB reference line
        const yMinus3 = useDb
            ? pad.top + ((maxDb - -3) / (maxDb - minDb)) * plotH
            : pad.top + ((1.1 - Math.SQRT1_2) / 1.1) * plotH;
        ctx.save();
        ctx.strokeStyle = "rgba(248, 113, 113, 0.35)";
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pad.left, yMinus3);
        ctx.lineTo(pad.left + plotW, yMinus3);
        ctx.stroke();
        ctx.restore();

        // Notch frequency vertical cursor
        const f0X = pad.left + (state.params.notchFreq / nyquist) * plotW;
        ctx.save();
        ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(f0X, pad.top);
        ctx.lineTo(f0X, pad.top + plotH);
        ctx.stroke();
        ctx.restore();

        // Phase response overlay
        if (el.showPhaseToggle.checked) {
            ctx.strokeStyle = "rgba(168, 85, 247, 0.85)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            for (let i = 0; i < resp.freqs.length; i++) {
                const x = pad.left + (resp.freqs[i] / nyquist) * plotW;
                const y = pad.top + ((90 - resp.phaseDeg[i]) / 180) * plotH;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();

            ctx.fillStyle = "#c084fc";
            ctx.font = "10px 'Segoe UI', sans-serif";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText("+90°", pad.left + plotW + 5, pad.top + 6);
            ctx.fillText("0°", pad.left + plotW + 5, pad.top + plotH / 2);
            ctx.fillText("-90°", pad.left + plotW + 5, pad.top + plotH - 6);
        }

        // Magnitude curve
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        for (let i = 0; i < resp.freqs.length; i++) {
            const x = pad.left + (resp.freqs[i] / nyquist) * plotW;
            const y = mapYMag(i);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Labels
        ctx.fillStyle = "#94a3b8";
        ctx.font = "11px 'Segoe UI', sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        if (useDb) {
            [0, -15, -30, -45, -60].forEach((db) => {
                const y = pad.top + ((maxDb - db) / (maxDb - minDb)) * plotH;
                ctx.fillText(`${db} dB`, pad.left - 6, y);
            });
        } else {
            [1.0, 0.75, 0.5, 0.25, 0].forEach((val) => {
                const y = pad.top + ((1.1 - val) / 1.1) * plotH;
                ctx.fillText(val.toFixed(2), pad.left - 6, y);
            });
        }

        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        for (let i = 0; i <= 5; i++) {
            const x = pad.left + (i / 5) * plotW;
            const fLabel = ((i / 5) * nyquist).toFixed(0);
            ctx.fillText(`${fLabel} Hz`, x, pad.top + plotH + 7);
        }

        const fLabelText = `f0=${state.params.notchFreq}Hz`;
        ctx.font = "600 11px 'Segoe UI', sans-serif";
        const labelW = ctx.measureText(fLabelText).width + 10;
        const labelX = Math.min(Math.max(f0X, pad.left + labelW / 2), pad.left + plotW - labelW / 2);
        ctx.fillStyle = "rgba(11, 18, 32, 0.9)";
        ctx.fillRect(labelX - labelW / 2, pad.top - 16, labelW, 15);
        ctx.fillStyle = "#facc15";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(fLabelText, labelX, pad.top - 14);
    }

    function drawFftSpectrum() {
        const { ctx, w, h } = prepareCanvas(el.spectrumCanvas);
        ctx.fillStyle = "#0b1220";
        ctx.fillRect(0, 0, w, h);

        if (state.inputBuf.length < FFT_SIZE) {
            const pct = Math.round((state.inputBuf.length / FFT_SIZE) * 100);
            drawPlaceholder(
                ctx,
                w,
                h,
                state.hasStarted
                    ? `Collecting ${FFT_SIZE} samples for FFT (${pct}%)...`
                    : "Start the experiment to view real-time FFT spectrum"
            );
            return;
        }

        const pad = { top: 20, right: 26, bottom: 32, left: 48 };
        const plotW = w - pad.left - pad.right;
        const plotH = h - pad.top - pad.bottom;

        const xSlice = state.inputBuf.slice(state.inputBuf.length - FFT_SIZE);
        const ySlice = state.outputBuf.slice(state.outputBuf.length - FFT_SIZE);
        const specX = computeFFT(xSlice);
        const specY = computeFFT(ySlice);

        const fs = state.params.fs;
        const nyquist = fs / 2;
        const maxDisplayFreq = Math.min(nyquist, Math.max(150, state.params.notchFreq * 3, state.params.signalFreq * 4));
        const maxBin = Math.min(specX.length - 1, Math.ceil((maxDisplayFreq * FFT_SIZE) / fs));

        let maxMag = 0.2;
        for (let k = 1; k <= maxBin; k++) {
            if (specX[k] > maxMag) maxMag = specX[k];
            if (specY[k] > maxMag) maxMag = specY[k];
        }
        maxMag *= 1.15;

        drawGrid(ctx, pad, plotW, plotH, 5, 4);

        // Notch frequency vertical line
        if (state.params.notchFreq <= maxDisplayFreq) {
            const fx = pad.left + (state.params.notchFreq / maxDisplayFreq) * plotW;
            ctx.save();
            ctx.strokeStyle = "rgba(250, 204, 21, 0.4)";
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(fx, pad.top);
            ctx.lineTo(fx, pad.top + plotH);
            ctx.stroke();
            ctx.restore();
        }

        // Input spectrum
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k <= maxBin; k++) {
            const f = (k * fs) / FFT_SIZE;
            const x = pad.left + (f / maxDisplayFreq) * plotW;
            const y = pad.top + plotH - (specX[k] / maxMag) * plotH;
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Output spectrum
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let k = 0; k <= maxBin; k++) {
            const f = (k * fs) / FFT_SIZE;
            const x = pad.left + (f / maxDisplayFreq) * plotW;
            const y = pad.top + plotH - (specY[k] / maxMag) * plotH;
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Axis labels
        ctx.fillStyle = "#94a3b8";
        ctx.font = "11px 'Segoe UI', sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        for (let i = 0; i <= 4; i++) {
            const v = (i / 4) * maxMag;
            const y = pad.top + plotH - (i / 4) * plotH;
            ctx.fillText(v.toFixed(2), pad.left - 6, y);
        }

        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        for (let i = 0; i <= 5; i++) {
            const f = (i / 5) * maxDisplayFreq;
            const x = pad.left + (i / 5) * plotW;
            ctx.fillText(`${f.toFixed(0)} Hz`, x, pad.top + plotH + 7);
        }
    }

    function drawPoleZeroPlot() {
        const { ctx, w, h } = prepareCanvas(el.pzCanvas);
        ctx.fillStyle = "#0b1220";
        ctx.fillRect(0, 0, w, h);

        const cx = w / 2;
        const cy = h / 2;
        const radiusPx = Math.min(w, h) * 0.36;

        // Axes
        ctx.strokeStyle = "rgba(148, 163, 184, 0.32)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(14, cy);
        ctx.lineTo(w - 14, cy);
        ctx.moveTo(cx, 14);
        ctx.lineTo(cx, h - 14);
        ctx.stroke();

        // Unit circle
        ctx.strokeStyle = "rgba(148, 163, 184, 0.75)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, cy, radiusPx, 0, 2 * Math.PI);
        ctx.stroke();

        ctx.fillStyle = "#94a3b8";
        ctx.font = "11px 'Segoe UI', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("Im(z)", cx + 6, 20);
        ctx.textAlign = "right";
        ctx.fillText("Re(z)", w - 12, cy - 8);
        ctx.textAlign = "center";
        ctx.fillText("1", cx + radiusPx + 8, cy + 14);

        if (!state.coeffs || !state.coeffs.valid) {
            return;
        }

        // Draw zeros as circles
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        state.coeffs.zeros.forEach((z) => {
            const zx = cx + z.re * radiusPx;
            const zy = cy - z.im * radiusPx;
            ctx.beginPath();
            ctx.arc(zx, zy, 5.5, 0, 2 * Math.PI);
            ctx.stroke();
        });

        // Draw poles as X
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 2;
        state.coeffs.poles.forEach((p) => {
            const px = cx + p.re * radiusPx;
            const py = cy - p.im * radiusPx;
            const s = 5;
            ctx.beginPath();
            ctx.moveTo(px - s, py - s);
            ctx.lineTo(px + s, py + s);
            ctx.moveTo(px + s, py - s);
            ctx.lineTo(px - s, py + s);
            ctx.stroke();
        });
    }

    function renderAllPlots() {
        drawTimeWaveform(
            el.cleanCanvas,
            state.cleanBuf,
            [],
            "#60a5fa",
            "Click 'Start' to generate clean desired waveform"
        );
        drawTimeWaveform(
            el.inputCanvas,
            state.inputBuf,
            state.cleanBuf,
            "#f59e0b",
            "Click 'Start' to generate noisy input waveform"
        );
        drawTimeWaveform(
            el.outputCanvas,
            state.outputBuf,
            state.cleanBuf,
            state.filterEnabled ? "#10b981" : "#f59e0b",
            "Click 'Start' to observe filtered output waveform"
        );
        drawFrequencyResponse();
        drawFftSpectrum();
        drawPoleZeroPlot();
    }

    /* ------------------------------------------------------------------
     * UI Synchronization & Validation
     * ------------------------------------------------------------------ */
    function readInputsIntoState() {
        const p = state.params;
        p.signalType = el.signalType.value;
        p.signalFreq = Math.max(1, Number(el.signalFreq.value) || 10);
        p.signalAmp = Math.max(0.05, Number(el.signalAmp.value) || 1.0);
        p.interferenceEnabled = el.interferenceToggle.checked;
        p.interferenceFreq = Math.max(1, Number(el.frequency.value) || 50);
        p.interferenceAmp = Math.max(0, Number(el.interferenceAmp.value) || 0);
        p.noiseEnabled = el.noiseToggle.checked;
        p.noiseAmp = Math.max(0, Number(el.noiseAmp.value) || 0);
        p.fs = Math.max(100, Number(el.sampling.value) || 1000);
        p.lockNotch = el.lockNotch.checked;
        if (p.lockNotch) {
            p.notchFreq = p.interferenceFreq;
            el.notchFrequency.value = p.notchFreq;
            el.notchFrequencyRange.value = Math.min(200, Math.max(10, p.notchFreq));
        } else {
            p.notchFreq = Math.max(1, Number(el.notchFrequency.value) || 50);
        }
        p.Q = Math.max(1, Math.min(100, Number(el.quality.value) || 30));
    }

    function updateUiDisplays() {
        const p = state.params;

        el.signalFreqGroup.classList.toggle("hidden", p.signalType === "ecg");
        el.noiseAmpGroup.classList.toggle("hidden", !p.noiseEnabled);
        el.notchFrequency.disabled = p.lockNotch;
        el.notchFrequencyRange.disabled = p.lockNotch;

        el.signalFreqVal.textContent = `${p.signalFreq} Hz`;
        el.signalAmpVal.textContent = p.signalAmp.toFixed(2);
        el.frequencyVal.textContent = `${p.interferenceFreq} Hz`;
        el.interferenceAmpVal.textContent = p.interferenceAmp.toFixed(2);
        el.noiseAmpVal.textContent = p.noiseAmp.toFixed(2);
        el.samplingVal.textContent = `${p.fs} Hz`;
        el.notchFrequencyVal.textContent = `${p.notchFreq} Hz`;
        el.qualityVal.textContent = `${p.Q}`;

        el.cardNotchFreq.textContent = `${p.notchFreq} Hz`;
        el.cardSamplingFreq.textContent = `${p.fs} Hz`;

        if (state.filterEnabled) {
            el.cardFilterState.textContent = "Active (IIR Notch)";
            el.cardFilterState.className = "badge-active";
            el.filterBtn.textContent = "Bypass Notch Filter";
            el.filterBtn.classList.add("active-filter");
        } else {
            el.cardFilterState.textContent = "Bypassed (Unfiltered)";
            el.cardFilterState.className = "badge-standby";
            el.filterBtn.textContent = "Apply Notch Filter";
            el.filterBtn.classList.remove("active-filter");
        }

        el.startBtn.textContent = state.running ? "Running..." : state.hasStarted ? "Resume" : "Start";
        el.startBtn.disabled = state.running;
        el.stopBtn.disabled = !state.running;

        // Update preset button active states
        document.querySelectorAll(".preset-btn").forEach((btn) => {
            btn.classList.toggle("active", Number(btn.dataset.fs) === p.fs);
        });
        document.querySelectorAll(".q-preset-btn").forEach((btn) => {
            btn.classList.toggle("active", Number(btn.dataset.q) === p.Q);
        });

        // Nyquist checks
        const nyquist = p.fs / 2;
        const maxSignalF = p.signalType === "multitone" ? 2.5 * p.signalFreq : p.signalType === "sine" ? p.signalFreq : 40;
        const warnings = [];
        if (p.notchFreq >= nyquist) {
            warnings.push(`Notch frequency f0 (${p.notchFreq} Hz) must be strictly less than Nyquist frequency fs/2 (${nyquist} Hz).`);
        }
        if (p.interferenceEnabled && p.interferenceFreq >= nyquist) {
            warnings.push(`Interference frequency (${p.interferenceFreq} Hz) exceeds Nyquist limit (${nyquist} Hz) and will alias.`);
        }
        if (maxSignalF >= nyquist) {
            warnings.push(`Desired signal frequency (${maxSignalF.toFixed(1)} Hz) violates Nyquist criterion (fs/2 = ${nyquist} Hz).`);
        }

        if (warnings.length > 0) {
            el.nyquistBanner.textContent = "Nyquist Warning: " + warnings.join(" ");
            el.nyquistBanner.classList.remove("hidden");
        } else {
            el.nyquistBanner.classList.add("hidden");
        }

        // Coefficients & Metrics
        const c = state.coeffs;
        if (c && c.valid) {
            el.coeffB0.textContent = c.b0.toFixed(5);
            el.coeffB1.textContent = c.b1.toFixed(5);
            el.coeffB2.textContent = c.b2.toFixed(5);
            el.coeffA1.textContent = c.a1.toFixed(5);
            el.coeffA2.textContent = c.a2.toFixed(5);
            el.coeffR.textContent = c.r.toFixed(5);

            el.resultFrequency.textContent = `${p.notchFreq} Hz`;
            el.resultBandwidth.textContent = `${c.bandwidth.toFixed(2)} Hz`;
            el.resultQ.textContent = `${p.Q}`;
            el.resultOmega.textContent = `${c.omega0.toFixed(4)} rad`;

            el.diffEqText.textContent =
                `y[n] = ${c.b0.toFixed(4)}x[n] ${c.b1 >= 0 ? "+" : "-"} ${Math.abs(c.b1).toFixed(4)}x[n-1] + ${c.b2.toFixed(4)}x[n-2] ` +
                `${-c.a1 >= 0 ? "+" : "-"} ${Math.abs(c.a1).toFixed(4)}y[n-1] ${-c.a2 >= 0 ? "+" : "-"} ${Math.abs(c.a2).toFixed(4)}y[n-2]`;
        } else {
            [el.coeffB0, el.coeffB1, el.coeffB2, el.coeffA1, el.coeffA2, el.coeffR].forEach((n) => (n.textContent = "--"));
            el.resultFrequency.textContent = "--";
            el.resultBandwidth.textContent = "--";
            el.resultQ.textContent = "--";
            el.resultOmega.textContent = "--";
            el.diffEqText.textContent = "y[n] = b0*x[n] + b1*x[n-1] + b2*x[n-2] - a1*y[n-1] - a2*y[n-2] (Invalid: f0 >= fs/2)";
        }

        const m = state.metrics;
        el.resultAttenuation.textContent = m.attenuationDb !== null ? `${m.attenuationDb.toFixed(2)} dB` : "--";
        el.resultSnrIn.textContent = m.snrInDb !== null ? `${m.snrInDb.toFixed(2)} dB` : "--";
        el.resultSnrOut.textContent = m.snrOutDb !== null ? `${m.snrOutDb.toFixed(2)} dB` : "--";
        el.resultSnrGain.textContent =
            m.snrGainDb !== null ? `${m.snrGainDb >= 0 ? "+" : ""}${m.snrGainDb.toFixed(2)} dB` : "--";
        el.resultRmse.textContent = m.rmse !== null ? m.rmse.toFixed(4) : "--";
        el.resultCorrelation.textContent = m.correlation !== null ? `${(m.correlation * 100).toFixed(2)}%` : "--";

        // Update dynamic conclusion summary
        if (c && c.valid && state.hasStarted && state.filterEnabled && m.snrOutDb !== null) {
            const attenTxt = m.attenuationDb !== null ? `${m.attenuationDb.toFixed(1)} dB` : "N/A";
            const corrTxt = m.correlation !== null ? `${(m.correlation * 100).toFixed(2)}%` : "--";
            const obsNote = state.observations.length > 0
                ? ` (${state.observations.length} observation${state.observations.length > 1 ? "s" : ""} recorded in table.)`
                : "";
            el.conclusionSummary.textContent =
                `With the 2nd-order IIR notch filter active at f0 = ${p.notchFreq} Hz (fs = ${p.fs} Hz, Q = ${p.Q}, BW = ${c.bandwidth.toFixed(2)} Hz, r = ${c.r.toFixed(4)}), ` +
                `50 Hz interference is attenuated by ${attenTxt}, SNR improves from ${m.snrInDb !== null ? m.snrInDb.toFixed(2) : "--"} dB to ${m.snrOutDb.toFixed(2)} dB, ` +
                `and waveform correlation with s[n] reaches ${corrTxt}.${obsNote}`;
        } else if (state.hasStarted && !state.filterEnabled) {
            el.conclusionSummary.textContent =
                `Signal generation is active without filtering (Input SNR = ${m.snrInDb !== null ? m.snrInDb.toFixed(2) : "--"} dB). ` +
                `Click "Apply Notch Filter" to suppress the ${p.interferenceFreq} Hz interference and evaluate filter performance.`;
        } else {
            el.conclusionSummary.textContent =
                "Start the simulation and apply the 50 Hz digital IIR notch filter to observe real-time interference attenuation, signal preservation, and the effect of Quality Factor (Q) on notch bandwidth.";
        }
    }

    function recomputeFilterAndRedraw() {
        readInputsIntoState();
        state.coeffs = computeNotchCoefficients(state.params.notchFreq, state.params.fs, state.params.Q);
        updateUiDisplays();
        renderAllPlots();
    }

    /* ------------------------------------------------------------------
     * Real-Time Simulation Loop
     * ------------------------------------------------------------------ */
    function pushSamples(count) {
        for (let i = 0; i < count; i++) {
            const { clean, noisy, filtered } = generateSample(state.sampleIndex++);
            state.cleanBuf.push(clean);
            state.inputBuf.push(noisy);
            state.outputBuf.push(filtered);
            if (state.cleanBuf.length > MAX_BUFFER) state.cleanBuf.shift();
            if (state.inputBuf.length > MAX_BUFFER) state.inputBuf.shift();
            if (state.outputBuf.length > MAX_BUFFER) state.outputBuf.shift();
        }
    }

    function tick(timestamp) {
        if (!state.running) return;

        if (state.lastTimestamp === null) {
            state.lastTimestamp = timestamp;
        }
        const dtSec = Math.min(0.05, (timestamp - state.lastTimestamp) / 1000);
        state.lastTimestamp = timestamp;

        state.sampleAccumulator += dtSec * state.params.fs;
        const samplesToStep = Math.floor(state.sampleAccumulator);
        if (samplesToStep > 0) {
            state.sampleAccumulator -= samplesToStep;
            pushSamples(samplesToStep);
            updatePerformanceMetrics();
            updateUiDisplays();
            renderAllPlots();
        }

        state.animFrameId = requestAnimationFrame(tick);
    }

    function startSimulation() {
        if (state.running) return;

        state.hasStarted = true;
        state.running = true;
        state.lastTimestamp = null;
        if (state.inputBuf.length === 0) {
            // Pre-fill 256 samples for immediate visual feedback on start
            pushSamples(256);
            updatePerformanceMetrics();
        }
        el.status.textContent = state.filterEnabled
            ? "Real-time simulation running with 2nd-order IIR notch filter active."
            : "Real-time signal generation running (notch filter bypassed). Click 'Apply Notch Filter' to suppress 50 Hz interference.";
        updateUiDisplays();
        renderAllPlots();
        state.animFrameId = requestAnimationFrame(tick);
    }

    function stopSimulation() {
        if (!state.running) return;
        state.running = false;
        state.lastTimestamp = null;
        if (state.animFrameId !== null) cancelAnimationFrame(state.animFrameId);
        el.status.textContent = "Simulation stopped. Adjust parameters or click Resume to continue.";
        updateUiDisplays();
    }

    function toggleNotchFilter() {
        if (!state.coeffs || !state.coeffs.valid) {
            el.status.textContent = "Cannot apply filter: ensure Notch Frequency f0 < fs/2 (Nyquist limit).";
            return;
        }

        state.filterEnabled = !state.filterEnabled;
        resetFilterStates();

        if (!state.hasStarted) {
            startSimulation();
            return;
        }

        el.status.textContent = state.filterEnabled
            ? `IIR Notch Filter applied at ${state.params.notchFreq} Hz (Q = ${state.params.Q}, BW = ${state.coeffs.bandwidth.toFixed(2)} Hz).`
            : "Notch filter bypassed. Output mirrors unfiltered noisy input.";
        updateUiDisplays();
        renderAllPlots();
    }

    function resetExperiment() {
        state.running = false;
        state.hasStarted = false;
        state.filterEnabled = false;
        state.sampleIndex = 0;
        state.lastTimestamp = null;
        state.sampleAccumulator = 0;
        if (state.animFrameId !== null) cancelAnimationFrame(state.animFrameId);

        state.cleanBuf = [];
        state.inputBuf = [];
        state.outputBuf = [];
        resetFilterStates();

        // Restore default control values
        el.signalType.value = "sine";
        el.signalFreq.value = 10;
        el.signalFreqRange.value = 10;
        el.signalAmp.value = 1.0;
        el.signalAmpRange.value = 1.0;
        el.interferenceToggle.checked = true;
        el.frequency.value = 50;
        el.frequencyRange.value = 50;
        el.interferenceAmp.value = 0.6;
        el.interferenceAmpRange.value = 0.6;
        el.noiseToggle.checked = false;
        el.noiseAmp.value = 0.08;
        el.noiseAmpRange.value = 0.08;
        el.sampling.value = 1000;
        el.samplingRange.value = 1000;
        el.lockNotch.checked = true;
        el.notchFrequency.value = 50;
        el.notchFrequencyRange.value = 50;
        el.quality.value = 30;
        el.qualityRange.value = 30;
        el.showCleanOverlay.checked = true;

        state.metrics = { attenuationDb: null, snrInDb: null, snrOutDb: null, snrGainDb: null, rmse: null, correlation: null };
        el.status.textContent = "Experiment reset to default parameters (fs = 1000 Hz, f0 = 50 Hz, Q = 30).";
        recomputeFilterAndRedraw();
    }

    /* ------------------------------------------------------------------
     * Observation Table & CSV Export
     * ------------------------------------------------------------------ */
    function renderObservationTable() {
        if (state.observations.length === 0) {
            el.observationBody.innerHTML =
                '<tr class="empty-row"><td colspan="12">No observations recorded yet. Start the simulation, apply the notch filter, and click "Record Observation".</td></tr>';
            return;
        }

        el.observationBody.innerHTML = state.observations
            .map(
                (obs, idx) => `
                <tr>
                    <td>${idx + 1}</td>
                    <td>${obs.signal}</td>
                    <td>${obs.fs}</td>
                    <td>${obs.f0}</td>
                    <td>${obs.Q}</td>
                    <td>${obs.bw}</td>
                    <td>${obs.r}</td>
                    <td>${obs.atten}</td>
                    <td>${obs.snrIn}</td>
                    <td>${obs.snrOut}</td>
                    <td>${obs.snrGain}</td>
                    <td>${obs.rmse}</td>
                </tr>`
            )
            .join("");
    }

    function recordObservation() {
        if (!state.hasStarted || state.inputBuf.length < FFT_SIZE) {
            el.status.textContent = "Please run the simulation until the 1024-sample FFT buffer fills before recording an observation.";
            return;
        }
        if (!state.coeffs || !state.coeffs.valid) {
            el.status.textContent = "Cannot record observation with invalid filter parameters.";
            return;
        }

        const m = state.metrics;
        const p = state.params;
        const sigLabel = p.signalType === "sine" ? `Sine ${p.signalFreq}Hz` : p.signalType === "ecg" ? "ECG 72BPM" : `Multi ${p.signalFreq}Hz`;

        state.observations.push({
            signal: sigLabel,
            fs: p.fs,
            f0: p.notchFreq,
            Q: p.Q,
            bw: state.coeffs.bandwidth.toFixed(2),
            r: state.coeffs.r.toFixed(4),
            atten: m.attenuationDb !== null ? m.attenuationDb.toFixed(2) : "--",
            snrIn: m.snrInDb !== null ? m.snrInDb.toFixed(2) : "--",
            snrOut: m.snrOutDb !== null ? m.snrOutDb.toFixed(2) : "--",
            snrGain: m.snrGainDb !== null ? `${m.snrGainDb >= 0 ? "+" : ""}${m.snrGainDb.toFixed(2)}` : "--",
            rmse: m.rmse !== null ? m.rmse.toFixed(4) : "--"
        });

        renderObservationTable();
        el.status.textContent = `Recorded observation #${state.observations.length} (Q = ${p.Q}, fs = ${p.fs} Hz).`;
    }

    function exportObservationsCsv() {
        if (state.observations.length === 0) {
            el.status.textContent = "No observations available to export.";
            return;
        }

        const headers = ["No", "Signal", "fs_Hz", "f0_Hz", "Q", "BW_Hz", "Pole_r", "Attenuation_dB", "SNR_in_dB", "SNR_out_dB", "Delta_SNR_dB", "RMSE"];
        const rows = state.observations.map((o, i) => [i + 1, o.signal, o.fs, o.f0, o.Q, o.bw, o.r, o.atten, o.snrIn, o.snrOut, o.snrGain, o.rmse].join(","));
        const csvContent = [headers.join(","), ...rows].join("\n");

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "notch_filter_observations.csv";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    /* ------------------------------------------------------------------
     * Event Bindings
     * ------------------------------------------------------------------ */
    function bindPairedControl(rangeEl, numberEl, onUpdate) {
        rangeEl.addEventListener("input", () => {
            numberEl.value = rangeEl.value;
            onUpdate();
        });
        numberEl.addEventListener("input", () => {
            const val = Number(numberEl.value);
            if (Number.isFinite(val)) {
                rangeEl.value = Math.min(Number(rangeEl.max), Math.max(Number(rangeEl.min), val));
            }
            onUpdate();
        });
    }

    function initEventListeners() {
        bindPairedControl(el.signalFreqRange, el.signalFreq, recomputeFilterAndRedraw);
        bindPairedControl(el.signalAmpRange, el.signalAmp, recomputeFilterAndRedraw);
        bindPairedControl(el.frequencyRange, el.frequency, recomputeFilterAndRedraw);
        bindPairedControl(el.interferenceAmpRange, el.interferenceAmp, recomputeFilterAndRedraw);
        bindPairedControl(el.noiseAmpRange, el.noiseAmp, recomputeFilterAndRedraw);
        bindPairedControl(el.samplingRange, el.sampling, () => {
            // Reset buffer on sampling rate change to keep time axis consistent
            state.cleanBuf = [];
            state.inputBuf = [];
            state.outputBuf = [];
            resetFilterStates();
            recomputeFilterAndRedraw();
        });
        bindPairedControl(el.notchFrequencyRange, el.notchFrequency, recomputeFilterAndRedraw);
        bindPairedControl(el.qualityRange, el.quality, recomputeFilterAndRedraw);

        [
            el.signalType,
            el.interferenceToggle,
            el.noiseToggle,
            el.lockNotch,
            el.showCleanOverlay,
            el.responseDbToggle,
            el.showPhaseToggle
        ].forEach((node) => {
            node.addEventListener("change", recomputeFilterAndRedraw);
        });

        document.querySelectorAll(".preset-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const fsVal = Number(btn.dataset.fs);
                el.sampling.value = fsVal;
                el.samplingRange.value = fsVal;
                state.cleanBuf = [];
                state.inputBuf = [];
                state.outputBuf = [];
                resetFilterStates();
                recomputeFilterAndRedraw();
            });
        });

        document.querySelectorAll(".q-preset-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const qVal = Number(btn.dataset.q);
                el.quality.value = qVal;
                el.qualityRange.value = qVal;
                recomputeFilterAndRedraw();
            });
        });

        el.startBtn.addEventListener("click", startSimulation);
        el.stopBtn.addEventListener("click", stopSimulation);
        el.filterBtn.addEventListener("click", toggleNotchFilter);
        el.recordBtn.addEventListener("click", recordObservation);
        el.resetBtn.addEventListener("click", resetExperiment);
        el.exportCsvBtn.addEventListener("click", exportObservationsCsv);
        el.clearObsBtn.addEventListener("click", () => {
            state.observations = [];
            renderObservationTable();
        });

        window.addEventListener("resize", renderAllPlots);
    }

    // Initialize
    initEventListeners();
    recomputeFilterAndRedraw();
})();
