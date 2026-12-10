/**
 * Main Application Controller
 * Coordinates Virtual Labs navigation, simulation state machine, real-time streaming loop,
 * parameter validation, UI synchronization, and trial recording.
 */
(function (root) {
  'use strict';

  var NotchLab = (root.NotchLab = root.NotchLab || {});

  var SECTIONS = [
    { id: 'sec-aim', label: 'Aim' },
    { id: 'sec-theory', label: 'Theory' },
    { id: 'sec-pretest', label: 'Pretest' },
    { id: 'sec-procedure', label: 'Procedure' },
    { id: 'sec-simulation', label: 'Simulation' },
    { id: 'sec-posttest', label: 'Posttest' },
    { id: 'sec-references', label: 'References' },
    { id: 'sec-feedback', label: 'Feedback' }
  ];

  var DEFAULT_PARAMS = {
    f1: 10,
    A: 1.0,
    Fs: 500,
    B: 1.2,
    noiseStd: 0.12,
    f0: 50.0,
    Q: 20,
    seed: 42
  };

  var appState = {
    currentSectionIdx: 0,
    visitedSections: { 'sec-aim': true },
    params: Object.assign({}, DEFAULT_PARAMS),
    filterEnabled: true,
    displayWindowSec: 0.5,
    showCleanOverlay: true,

    // Signal & filter buffers
    time: new Float64Array(0),
    clean: new Float64Array(0),
    powerline50: new Float64Array(0),
    randomNoise: new Float64Array(0),
    noisy: new Float64Array(0),
    filtered: new Float64Array(0),

    coeffs: null,
    filterInstance: null,
    freqResp: null,
    spectrumBefore: null,
    spectrumAfter: null,
    metrics: null,

    // Workflow & streaming flags
    noiseAdded: false,
    filterDesigned: false,
    filterApplied: false,
    isRunning: false,
    streamTimerId: null,
    sampleCursor: 0,
    streamRng: null,
    workflowFlags: {}
  };

  function el(id) {
    return document.getElementById(id);
  }

  /* ------------------------------------------------------------------------
     Navigation & Virtual Labs Shell
     ------------------------------------------------------------------------ */
  function navigateToSection(index) {
    if (index < 0 || index >= SECTIONS.length) return;
    appState.currentSectionIdx = index;
    var target = SECTIONS[index];
    appState.visitedSections[target.id] = true;

    document.querySelectorAll('.section-panel').forEach(function (panel) {
      panel.classList.toggle('active', panel.id === target.id);
    });
    document.querySelectorAll('.nav-btn').forEach(function (btn, idx) {
      btn.classList.toggle('active', idx === index);
      var chk = btn.querySelector('.nav-check');
      if (chk) {
        chk.textContent = appState.visitedSections[SECTIONS[idx].id] ? '✓' : '';
      }
    });

    var bc = el('breadcrumb-current');
    if (bc) bc.textContent = target.label;

    var visitedCount = Object.keys(appState.visitedSections).length;
    var pct = Math.round((visitedCount / SECTIONS.length) * 100);
    var pText = el('progress-text');
    if (pText) pText.textContent = visitedCount + ' / ' + SECTIONS.length + ' sections visited (' + pct + '%)';

    // Close mobile sidebar after selection
    var sidebar = el('vlabs-sidebar');
    if (sidebar) sidebar.classList.remove('open');

    // Initialize charts and summaries when navigating to Simulation
    if (target.id === 'sec-simulation') {
      NotchLab.Visualization.initCharts();
      refreshAllCharts();
      NotchLab.Visualization.updateObservationComparisonChart(NotchLab.Experiment.getTrials());
      NotchLab.Experiment.updateDynamicResult(getSnapshot());
    }

    root.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setupNavigation() {
    document.querySelectorAll('.nav-btn').forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        navigateToSection(idx);
      });
    });

    document.querySelectorAll('[data-nav-dir]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dir = btn.getAttribute('data-nav-dir');
        if (dir === 'prev') navigateToSection(appState.currentSectionIdx - 1);
        if (dir === 'next') navigateToSection(appState.currentSectionIdx + 1);
      });
    });

    document.querySelectorAll('[data-jump-sec]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var secId = btn.getAttribute('data-jump-sec');
        var idx = SECTIONS.findIndex(function (s) {
          return s.id === secId;
        });
        if (idx >= 0) navigateToSection(idx);
      });
    });

    var toggleBtn = el('sidebar-toggle-btn');
    var closeBtn = el('sidebar-close-btn');
    var sidebar = el('vlabs-sidebar');
    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener('click', function () {
        sidebar.classList.toggle('open');
      });
    }
    if (closeBtn && sidebar) {
      closeBtn.addEventListener('click', function () {
        sidebar.classList.remove('open');
      });
    }
  }

  /* ------------------------------------------------------------------------
     Parameter Reading & Validation
     ------------------------------------------------------------------------ */
  function readParamsFromControls() {
    return {
      f1: parseFloat(el('ctrl-f1-num').value),
      A: parseFloat(el('ctrl-amp-num').value),
      Fs: parseInt(el('ctrl-fs').value, 10),
      B: parseFloat(el('ctrl-noise50-num').value),
      noiseStd: parseFloat(el('ctrl-randnoise-num').value),
      f0: parseFloat(el('ctrl-f0-num').value),
      Q: parseFloat(el('ctrl-q-num').value),
      seed: appState.params.seed || 42
    };
  }

  function writeParamsToControls(p) {
    el('ctrl-f1-range').value = p.f1;
    el('ctrl-f1-num').value = p.f1;
    el('val-f1').textContent = p.f1 + ' Hz';

    el('ctrl-amp-range').value = p.A;
    el('ctrl-amp-num').value = p.A;
    el('val-amp').textContent = Number(p.A).toFixed(2);

    el('ctrl-fs').value = String(p.Fs);
    el('ctrl-filter-fs').value = String(p.Fs);

    el('ctrl-noise50-range').value = p.B;
    el('ctrl-noise50-num').value = p.B;
    el('val-noise50').textContent = Number(p.B).toFixed(2);

    el('ctrl-randnoise-range').value = p.noiseStd;
    el('ctrl-randnoise-num').value = p.noiseStd;
    el('val-randnoise').textContent = Number(p.noiseStd).toFixed(2);

    el('ctrl-f0-range').value = p.f0;
    el('ctrl-f0-num').value = p.f0;
    el('val-f0').textContent = Number(p.f0).toFixed(1) + ' Hz';

    el('ctrl-q-range').value = p.Q;
    el('ctrl-q-num').value = p.Q;
    el('val-q').textContent = p.Q;

    el('ctrl-filter-enable').checked = appState.filterEnabled;
  }

  function renderValidationAlerts(validation) {
    var box = el('sim-alert-area');
    if (!box) return;
    var html = '';
    validation.errors.forEach(function (err) {
      html += '<div class="sim-alert error"><strong>Invalid Parameter:</strong> ' + err + '</div>';
    });
    validation.warnings.forEach(function (warn) {
      html += '<div class="sim-alert warning"><strong>Engineering Note:</strong> ' + warn + '</div>';
    });
    box.innerHTML = html;
  }

  function setStatus(text, mode) {
    var txt = el('sim-status-text');
    var dot = el('sim-status-dot');
    if (txt) txt.textContent = text;
    if (dot) {
      dot.className = 'status-dot ' + (mode || 'ready');
    }
  }

  /* ------------------------------------------------------------------------
     Core DSP Operations (Explicit Lab Actions)
     ------------------------------------------------------------------------ */
  function stepGenerateSignal() {
    var params = readParamsFromControls();
    var validation = NotchLab.SignalGenerator.validateParameters(params);
    renderValidationAlerts(validation);
    if (!validation.valid) {
      setStatus('Parameter Error — check input limits', 'error');
      return false;
    }
    appState.params = params;
    var N = NotchLab.SignalGenerator.getBufferLengthForFs(params.Fs);
    var gen = NotchLab.SignalGenerator.generateCleanSignal(params, 0, N);
    appState.time = gen.time;
    appState.clean = gen.clean;
    appState.sampleCursor = N;
    appState.streamRng = NotchLab.SignalGenerator.createPrng(params.seed + 100);

    appState.powerline50 = new Float64Array(N);
    appState.randomNoise = new Float64Array(N);
    appState.noisy = null;
    appState.filtered = null;
    appState.spectrumBefore = null;
    appState.spectrumAfter = null;
    appState.metrics = null;
    appState.noiseAdded = false;
    appState.filterApplied = false;

    appState.workflowFlags.step1 = true;
    appState.workflowFlags.step2 = false;
    appState.workflowFlags.step3 = false;
    appState.workflowFlags.step6 = false;
    appState.workflowFlags.step7 = false;
    appState.workflowFlags.step8 = false;
    appState.workflowFlags.step9 = false;

    setStatus('Clean signal generated (' + params.f1 + ' Hz at Fs=' + params.Fs + ' Hz)', 'ready');
    updateReadouts();
    refreshAllCharts();
    NotchLab.Experiment.updateProcedureSync(appState.coeffs, appState.workflowFlags);
    return true;
  }

  function stepAddNoise() {
    if (!appState.clean || !appState.clean.length) {
      if (!stepGenerateSignal()) return false;
    } else {
      var params = readParamsFromControls();
      var validation = NotchLab.SignalGenerator.validateParameters(params);
      renderValidationAlerts(validation);
      if (!validation.valid) {
        setStatus('Parameter Error — check input limits', 'error');
        return false;
      }
      appState.params = params;
      var N = NotchLab.SignalGenerator.getBufferLengthForFs(params.Fs);
      var gen = NotchLab.SignalGenerator.generateCleanSignal(params, 0, N);
      appState.time = gen.time;
      appState.clean = gen.clean;
      appState.sampleCursor = N;
    }

    var len = appState.clean.length;
    var inf = NotchLab.SignalGenerator.generateInterference(appState.params, 0, len);
    appState.powerline50 = inf.powerline50;
    appState.randomNoise = inf.randomNoise;
    var comb = NotchLab.SignalGenerator.combineSignals(appState.clean, inf.powerline50, inf.randomNoise);
    appState.noisy = comb.noisy;
    appState.noiseAdded = true;

    var steady = NotchLab.Calculations.getSteadyStateRange(len);
    appState.spectrumBefore = NotchLab.FFT.computeSpectrum(appState.noisy, appState.params.Fs, steady);

    appState.filtered = null;
    appState.spectrumAfter = null;
    appState.metrics = null;
    appState.filterApplied = false;

    appState.workflowFlags.step1 = true;
    appState.workflowFlags.step2 = true;
    appState.workflowFlags.step3 = true;

    setStatus('50 Hz interference added (B=' + appState.params.B.toFixed(2) + ')', 'ready');
    updateReadouts();
    refreshAllCharts();
    NotchLab.Experiment.updateProcedureSync(appState.coeffs, appState.workflowFlags);
    return true;
  }

  function stepDesignFilter() {
    var params = readParamsFromControls();
    var validation = NotchLab.SignalGenerator.validateParameters(params);
    renderValidationAlerts(validation);
    if (!validation.valid) {
      setStatus('Parameter Error — cannot design filter', 'error');
      return false;
    }
    appState.params = params;

    var coeffs = NotchLab.NotchFilter.designNotchFilter(params.f0, params.Q, params.Fs);
    appState.coeffs = coeffs;
    if (!appState.filterInstance) {
      appState.filterInstance = new NotchLab.NotchFilter.BiquadNotchFilter(coeffs);
    } else {
      appState.filterInstance.setCoefficients(coeffs);
    }
    appState.freqResp = NotchLab.NotchFilter.computeFrequencyResponse(coeffs, params.Fs, 512);
    appState.filterDesigned = true;

    appState.workflowFlags.step4 = true;
    appState.workflowFlags.step5 = true;

    setStatus('Biquad Notch designed (f₀=' + params.f0.toFixed(1) + ' Hz, Q=' + params.Q + ')', 'ready');
    updateReadouts();
    refreshAllCharts();
    NotchLab.Experiment.updateProcedureSync(appState.coeffs, appState.workflowFlags);
    return true;
  }

  function stepApplyFilter() {
    if (!appState.noiseAdded || !appState.noisy) {
      if (!stepAddNoise()) return false;
    }
    if (!appState.filterDesigned || !appState.coeffs) {
      if (!stepDesignFilter()) return false;
    }

    if (appState.filterEnabled) {
      appState.filtered = appState.filterInstance.processArray(appState.noisy, true);
    } else {
      appState.filtered = new Float64Array(appState.noisy);
    }

    var steady = NotchLab.Calculations.getSteadyStateRange(appState.clean.length);
    appState.spectrumBefore = NotchLab.FFT.computeSpectrum(appState.noisy, appState.params.Fs, steady);
    appState.spectrumAfter = NotchLab.FFT.computeSpectrum(appState.filtered, appState.params.Fs, steady);
    appState.metrics = NotchLab.Calculations.analyzePerformance({
      clean: appState.clean,
      noisy: appState.noisy,
      filtered: appState.filtered,
      spectrumBefore: appState.spectrumBefore,
      spectrumAfter: appState.spectrumAfter
    });
    appState.filterApplied = true;

    appState.workflowFlags.step6 = true;
    appState.workflowFlags.step7 = true;
    appState.workflowFlags.step8 = true;

    setStatus(
      appState.filterEnabled
        ? 'Notch Filter Applied — 50 Hz Reduced by ' + appState.metrics.reduction50HzPercent.toFixed(2) + '%'
        : 'Filter Bypassed (Disabled) — Output equals Noisy Input',
      'ready'
    );

    updateReadouts();
    refreshAllCharts();
    NotchLab.Experiment.updateProcedureSync(appState.coeffs, appState.workflowFlags);
    NotchLab.Experiment.updateDynamicResult(getSnapshot());
    return true;
  }

  /**
   * Runs the full pipeline (used when sliders/controls change after initial run or on presets).
   */
  function runFullPipeline() {
    var params = readParamsFromControls();
    var validation = NotchLab.SignalGenerator.validateParameters(params);
    renderValidationAlerts(validation);
    if (!validation.valid) {
      setStatus('Parameter Error — check input limits', 'error');
      return false;
    }
    appState.params = params;

    var N = NotchLab.SignalGenerator.getBufferLengthForFs(params.Fs);
    var cleanGen = NotchLab.SignalGenerator.generateCleanSignal(params, 0, N);
    var infGen = NotchLab.SignalGenerator.generateInterference(params, 0, N);
    var comb = NotchLab.SignalGenerator.combineSignals(cleanGen.clean, infGen.powerline50, infGen.randomNoise);

    appState.time = cleanGen.time;
    appState.clean = cleanGen.clean;
    appState.powerline50 = infGen.powerline50;
    appState.randomNoise = infGen.randomNoise;
    appState.noisy = comb.noisy;
    appState.sampleCursor = N;
    appState.streamRng = NotchLab.SignalGenerator.createPrng(params.seed + N);
    appState.noiseAdded = true;

    var coeffs = NotchLab.NotchFilter.designNotchFilter(params.f0, params.Q, params.Fs);
    appState.coeffs = coeffs;
    if (!appState.filterInstance) {
      appState.filterInstance = new NotchLab.NotchFilter.BiquadNotchFilter(coeffs);
    } else {
      appState.filterInstance.setCoefficients(coeffs);
    }
    appState.freqResp = NotchLab.NotchFilter.computeFrequencyResponse(coeffs, params.Fs, 512);
    appState.filterDesigned = true;

    if (appState.filterEnabled) {
      appState.filtered = appState.filterInstance.processArray(appState.noisy, true);
    } else {
      appState.filtered = new Float64Array(appState.noisy);
    }

    var steady = NotchLab.Calculations.getSteadyStateRange(N);
    appState.spectrumBefore = NotchLab.FFT.computeSpectrum(appState.noisy, params.Fs, steady);
    appState.spectrumAfter = NotchLab.FFT.computeSpectrum(appState.filtered, params.Fs, steady);
    appState.metrics = NotchLab.Calculations.analyzePerformance({
      clean: appState.clean,
      noisy: appState.noisy,
      filtered: appState.filtered,
      spectrumBefore: appState.spectrumBefore,
      spectrumAfter: appState.spectrumAfter
    });
    appState.filterApplied = true;

    for (var s = 1; s <= 10; s++) appState.workflowFlags['step' + s] = true;

    if (!appState.isRunning) {
      setStatus(
        appState.filterEnabled
          ? 'Simulation Ready — 50 Hz Reduction: ' + appState.metrics.reduction50HzPercent.toFixed(2) + '%'
          : 'Filter Disabled (Bypass Mode)',
        'ready'
      );
    }

    updateReadouts();
    refreshAllCharts();
    NotchLab.Experiment.updateProcedureSync(appState.coeffs, appState.workflowFlags);
    NotchLab.Experiment.updateDynamicResult(getSnapshot());
    return true;
  }

  /* ------------------------------------------------------------------------
     Real-Time Streaming Simulation Engine
     ------------------------------------------------------------------------ */
  function shiftAndAppend(arr, chunk) {
    var N = arr.length;
    var k = chunk.length;
    if (k >= N) {
      arr.set(chunk.subarray(k - N));
      return;
    }
    arr.copyWithin(0, k);
    arr.set(chunk, N - k);
  }

  function startSimulation() {
    if (appState.isRunning) return;
    if (!appState.filterApplied) {
      if (!runFullPipeline()) return;
    }

    appState.isRunning = true;
    el('btn-start-sim').disabled = true;
    el('btn-pause-sim').disabled = false;
    setStatus('Live Streaming Active (Real-Time Sample Processing)', 'running');

    var tickCount = 0;
    var intervalMs = 50; // 20 Hz visual refresh

    appState.streamTimerId = root.setInterval(function () {
      var p = appState.params;
      var chunkLen = Math.max(4, Math.round((p.Fs * intervalMs) / 1000));
      var cleanChunk = NotchLab.SignalGenerator.generateCleanSignal(p, appState.sampleCursor, chunkLen);
      var infChunk = NotchLab.SignalGenerator.generateInterference(
        p,
        appState.sampleCursor,
        chunkLen,
        appState.streamRng
      );
      var combChunk = NotchLab.SignalGenerator.combineSignals(
        cleanChunk.clean,
        infChunk.powerline50,
        infChunk.randomNoise
      );

      var filtChunk = new Float64Array(chunkLen);
      for (var i = 0; i < chunkLen; i++) {
        var xVal = combChunk.noisy[i];
        // Always feed filter to maintain continuous delay state, output bypasses if disabled
        var yVal = appState.filterInstance.processSample(xVal);
        filtChunk[i] = appState.filterEnabled ? yVal : xVal;
      }

      appState.sampleCursor += chunkLen;

      shiftAndAppend(appState.time, cleanChunk.time);
      shiftAndAppend(appState.clean, cleanChunk.clean);
      shiftAndAppend(appState.noisy, combChunk.noisy);
      shiftAndAppend(appState.filtered, filtChunk);

      NotchLab.Visualization.updateTimeCharts(appState);

      tickCount++;
      if (tickCount % 4 === 0) {
        var steady = NotchLab.Calculations.getSteadyStateRange(appState.clean.length);
        appState.spectrumBefore = NotchLab.FFT.computeSpectrum(appState.noisy, p.Fs, steady);
        appState.spectrumAfter = NotchLab.FFT.computeSpectrum(appState.filtered, p.Fs, steady);
        appState.metrics = NotchLab.Calculations.analyzePerformance({
          clean: appState.clean,
          noisy: appState.noisy,
          filtered: appState.filtered,
          spectrumBefore: appState.spectrumBefore,
          spectrumAfter: appState.spectrumAfter
        });
        updateReadouts();
        NotchLab.Visualization.updateFftChart(
          appState.spectrumBefore,
          appState.spectrumAfter,
          p.Fs,
          Math.min(125, p.Fs / 2)
        );
      }
    }, intervalMs);
  }

  function pauseSimulation() {
    if (!appState.isRunning) return;
    root.clearInterval(appState.streamTimerId);
    appState.streamTimerId = null;
    appState.isRunning = false;
    el('btn-start-sim').disabled = false;
    el('btn-pause-sim').disabled = true;
    setStatus('Simulation Paused at t = ' + appState.time[appState.time.length - 1].toFixed(2) + ' s', 'ready');
    NotchLab.Experiment.updateDynamicResult(getSnapshot());
  }

  function resetExperiment() {
    pauseSimulation();
    appState.params = Object.assign({}, DEFAULT_PARAMS);
    appState.filterEnabled = true;
    appState.displayWindowSec = 0.5;
    appState.showCleanOverlay = true;
    el('ctrl-window-sec').value = '0.5';
    el('ctrl-clean-overlay').checked = true;
    writeParamsToControls(appState.params);
    if (appState.filterInstance) appState.filterInstance.resetState();
    runFullPipeline();
    setStatus('Experiment Reset to Default Baseline', 'ready');
  }

  /* ------------------------------------------------------------------------
     UI Readouts & Chart Refresh
     ------------------------------------------------------------------------ */
  function refreshAllCharts() {
    NotchLab.Visualization.initCharts();
    NotchLab.Visualization.updateTimeCharts(appState);
    NotchLab.Visualization.updateFftChart(
      appState.spectrumBefore,
      appState.spectrumAfter,
      appState.params.Fs,
      Math.min(125, appState.params.Fs / 2)
    );
    NotchLab.Visualization.updateFreqResponseChart(
      appState.freqResp,
      appState.params.Fs,
      Math.min(125, appState.params.Fs / 2)
    );
  }

  function updateReadouts() {
    var p = appState.params;
    var c = appState.coeffs;
    var m = appState.metrics;

    el('readout-fs').textContent = p.Fs + ' Hz';
    el('readout-f0').textContent = p.f0.toFixed(1) + ' Hz';
    el('readout-q').textContent = p.Q + (c ? ' (Δf=' + c.bandwidthHz.toFixed(2) + ' Hz)' : '');

    if (c) {
      el('coeff-b0').textContent = c.b0.toFixed(6);
      el('coeff-b1').textContent = c.b1.toFixed(6);
      el('coeff-b2').textContent = c.b2.toFixed(6);
      el('coeff-a1').textContent = c.a1.toFixed(6);
      el('coeff-a2').textContent = c.a2.toFixed(6);
      el('coeff-r').textContent = c.poleRadius.toFixed(6);
    }

    if (m) {
      el('readout-atten-db').textContent = m.attenuation50HzDb.toFixed(2) + ' dB';
      el('readout-red-pct').textContent = m.reduction50HzPercent.toFixed(2) + '%';
      el('readout-input-rms').textContent = m.inputRms.toFixed(4);
      el('readout-output-rms').textContent = m.outputRms.toFixed(4);
      el('readout-snr-before').textContent = m.snrBeforeDb.toFixed(2) + ' dB';
      el('readout-snr-after').textContent = m.snrAfterDb.toFixed(2) + ' dB';
      el('readout-snr-gain').textContent = (m.snrImprovementDb >= 0 ? '+' : '') + m.snrImprovementDb.toFixed(2) + ' dB';
    } else {
      var cleanRmsOnly = appState.clean && appState.clean.length
        ? NotchLab.Calculations.computeRMS(appState.clean, 0, appState.clean.length).toFixed(4)
        : '—';
      var noisyRmsOnly = appState.noisy && appState.noisy.length
        ? NotchLab.Calculations.computeRMS(appState.noisy, 0, appState.noisy.length).toFixed(4)
        : '—';
      el('readout-atten-db').textContent = '—';
      el('readout-red-pct').textContent = '—';
      el('readout-input-rms').textContent = noisyRmsOnly !== '—' ? noisyRmsOnly : cleanRmsOnly;
      el('readout-output-rms').textContent = '—';
      el('readout-snr-before').textContent = '—';
      el('readout-snr-after').textContent = '—';
      el('readout-snr-gain').textContent = '—';
    }
  }

  function getSnapshot() {
    return {
      params: Object.assign({}, appState.params),
      coeffs: appState.coeffs,
      metrics: appState.metrics,
      filterEnabled: appState.filterEnabled,
      filterApplied: appState.filterApplied
    };
  }

  /* ------------------------------------------------------------------------
     Control Binding
     ------------------------------------------------------------------------ */
  function bindPairedControl(rangeId, numId, valId, suffix, onChangeFn) {
    var r = el(rangeId);
    var n = el(numId);
    var v = el(valId);

    function sync(sourceVal) {
      r.value = sourceVal;
      n.value = sourceVal;
      if (v) v.textContent = sourceVal + (suffix || '');
      onChangeFn();
    }

    r.addEventListener('input', function () { sync(r.value); });
    n.addEventListener('change', function () { sync(n.value); });
  }

  function handleLiveParameterChange() {
    if (appState.isRunning) {
      // Update parameters smoothly mid-stream if valid
      var params = readParamsFromControls();
      var validation = NotchLab.SignalGenerator.validateParameters(params);
      renderValidationAlerts(validation);
      if (validation.valid) {
        var fsChanged = params.Fs !== appState.params.Fs;
        appState.params = params;
        var coeffs = NotchLab.NotchFilter.designNotchFilter(params.f0, params.Q, params.Fs);
        appState.coeffs = coeffs;
        appState.filterInstance.setCoefficients(coeffs);
        appState.freqResp = NotchLab.NotchFilter.computeFrequencyResponse(coeffs, params.Fs, 512);
        NotchLab.Visualization.updateFreqResponseChart(
          appState.freqResp,
          params.Fs,
          Math.min(125, params.Fs / 2)
        );
        updateReadouts();
        if (fsChanged) {
          pauseSimulation();
          runFullPipeline();
          startSimulation();
        }
      }
      return;
    }
    runFullPipeline();
  }

  function setupSimulationControls() {
    bindPairedControl('ctrl-f1-range', 'ctrl-f1-num', 'val-f1', ' Hz', handleLiveParameterChange);
    bindPairedControl('ctrl-amp-range', 'ctrl-amp-num', 'val-amp', '', handleLiveParameterChange);
    bindPairedControl('ctrl-noise50-range', 'ctrl-noise50-num', 'val-noise50', '', handleLiveParameterChange);
    bindPairedControl('ctrl-randnoise-range', 'ctrl-randnoise-num', 'val-randnoise', '', handleLiveParameterChange);
    bindPairedControl('ctrl-f0-range', 'ctrl-f0-num', 'val-f0', ' Hz', handleLiveParameterChange);
    bindPairedControl('ctrl-q-range', 'ctrl-q-num', 'val-q', '', handleLiveParameterChange);

    el('ctrl-fs').addEventListener('change', function () {
      el('ctrl-filter-fs').value = el('ctrl-fs').value;
      handleLiveParameterChange();
    });

    el('ctrl-filter-fs').addEventListener('change', function () {
      el('ctrl-fs').value = el('ctrl-filter-fs').value;
      handleLiveParameterChange();
    });

    el('ctrl-filter-enable').addEventListener('change', function () {
      appState.filterEnabled = el('ctrl-filter-enable').checked;
      handleLiveParameterChange();
    });

    el('ctrl-window-sec').addEventListener('change', function () {
      appState.displayWindowSec = parseFloat(el('ctrl-window-sec').value);
      NotchLab.Visualization.updateTimeCharts(appState);
    });

    el('ctrl-clean-overlay').addEventListener('change', function () {
      appState.showCleanOverlay = el('ctrl-clean-overlay').checked;
      NotchLab.Visualization.updateTimeCharts(appState);
    });

    // Presets
    document.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var preset = btn.getAttribute('data-preset');
        if (preset === 'eeg-alpha') {
          appState.params = Object.assign({}, DEFAULT_PARAMS, { f1: 10, A: 1.0, Fs: 500, B: 1.2, noiseStd: 0.1, f0: 50, Q: 20 });
        } else if (preset === 'ecg-low') {
          appState.params = Object.assign({}, DEFAULT_PARAMS, { f1: 2.0, A: 1.5, Fs: 500, B: 1.0, noiseStd: 0.08, f0: 50, Q: 25 });
        } else if (preset === 'emg-high') {
          appState.params = Object.assign({}, DEFAULT_PARAMS, { f1: 25, A: 1.0, Fs: 1000, B: 1.5, noiseStd: 0.15, f0: 50, Q: 30 });
        }
        writeParamsToControls(appState.params);
        runFullPipeline();
      });
    });

    // Primary Workflow Buttons
    el('btn-generate-signal').addEventListener('click', function () {
      pauseSimulation();
      stepGenerateSignal();
    });
    el('btn-add-noise').addEventListener('click', function () {
      pauseSimulation();
      stepAddNoise();
    });
    el('btn-design-filter').addEventListener('click', function () {
      stepDesignFilter();
    });
    el('btn-apply-filter').addEventListener('click', function () {
      pauseSimulation();
      stepApplyFilter();
    });
    el('btn-start-sim').addEventListener('click', startSimulation);
    el('btn-pause-sim').addEventListener('click', pauseSimulation);
    el('btn-reset-exp').addEventListener('click', resetExperiment);

    // Record Trial button in Simulation Lab
    el('btn-record-trial').addEventListener('click', function () {
      if (!appState.filterApplied || !appState.metrics) {
        if (!stepApplyFilter()) return;
      }
      var m = appState.metrics;
      var p = appState.params;
      NotchLab.Experiment.addTrial({
        Fs: p.Fs,
        f1: p.f1,
        f0: p.f0,
        Q: p.Q,
        A: p.A,
        B: p.B,
        noiseStd: p.noiseStd,
        inputRms: m.inputRms,
        outputRms: m.outputRms,
        snrBeforeDb: m.snrBeforeDb,
        snrAfterDb: m.snrAfterDb,
        snrImprovementDb: m.snrImprovementDb,
        attenuation50HzDb: m.attenuation50HzDb,
        reduction50HzPercent: m.reduction50HzPercent
      });
      setStatus('Trial recorded to Observation Table (Total: ' + NotchLab.Experiment.getTrials().length + ')', 'ready');
    });

    // Observation section buttons
    el('btn-obs-record-current').addEventListener('click', function () {
      if (!appState.filterApplied || !appState.metrics) {
        runFullPipeline();
      }
      el('btn-record-trial').click();
    });

    document.querySelectorAll('[data-run-trial]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var spec = btn.getAttribute('data-run-trial').split(',');
        var trialParams = Object.assign({}, appState.params, {
          Fs: parseInt(spec[0], 10),
          f0: parseFloat(spec[1]),
          Q: parseFloat(spec[2])
        });
        var result = NotchLab.Experiment.runHeadlessTrial(trialParams);
        NotchLab.Experiment.addTrial(result);
      });
    });

    el('btn-obs-clear').addEventListener('click', function () {
      NotchLab.Experiment.clearTrials();
    });

    el('btn-obs-export').addEventListener('click', function () {
      NotchLab.Experiment.exportTrialsCsv();
    });

    var printBtn = el('btn-print-report');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        root.print();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', function () {
    setupNavigation();
    NotchLab.Experiment.initPedagogicalSections();
    writeParamsToControls(appState.params);
    setupSimulationControls();

    // Populate initial baseline calculations & procedure sync
    runFullPipeline();
    navigateToSection(0);
  });
})(typeof window !== 'undefined' ? window : globalThis);

