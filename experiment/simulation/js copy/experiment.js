/**
 * Experiment Pedagogical Module
 * Manages Pre-Test, Post-Test, Viva Voce, Procedure progress tracking,
 * Observation Table trials, CSV export, and Dynamic Result & Conclusion generation.
 */
(function (root) {
  'use strict';

  var NotchLab = (root.NotchLab = root.NotchLab || {});

  var PRETEST_QUESTIONS = [
    {
      q: 'What is the fundamental frequency of AC power-line interference in India and most of Europe/Asia?',
      options: ['25 Hz', '50 Hz', '100 Hz', '120 Hz'],
      answer: 1,
      explanation: 'Standard AC mains power grids in India, Europe, and most of Asia operate at 50 Hz, causing electromagnetic and capacitive coupling into biomedical and sensor cables at 50 Hz.'
    },
    {
      q: 'According to the Nyquist-Shannon sampling theorem, what minimum sampling frequency Fs is strictly required to avoid aliasing a 50 Hz interference component?',
      options: ['Fs > 50 Hz', 'Fs > 100 Hz', 'Fs = 75 Hz', 'Fs = 50 Hz'],
      answer: 1,
      explanation: 'The Nyquist criterion requires Fs > 2 * f_max. For a 50 Hz component, Fs must exceed 2 × 50 = 100 Hz (in practice 250–1000 Hz is used for adequate spectral margin and waveform fidelity).'
    },
    {
      q: 'What type of frequency response does a notch filter implement?',
      options: [
        'Passes only a very narrow band and rejects all others',
        'Attenuates all frequencies above a cutoff',
        'Rejects/attenuates a narrow frequency band while passing frequencies above and below it',
        'Amplifies DC and suppresses all AC components'
      ],
      answer: 2,
      explanation: 'A notch (band-stop) filter provides unity gain across the passbands while creating a deep, narrow attenuation notch centered at the unwanted interference frequency f0.'
    },
    {
      q: 'Why is a digital IIR notch filter often preferred over a long FIR filter for real-time 50 Hz removal?',
      options: [
        'IIR filters never require feedback coefficients',
        'A 2nd-order IIR biquad achieves a very sharp notch with only 5 multiply-accumulate operations per sample',
        'FIR filters cannot attenuate 50 Hz signals',
        'IIR filters do not depend on sampling frequency Fs'
      ],
      answer: 1,
      explanation: 'Because IIR filters place poles close to the zeros on the unit circle, a 2nd-order biquad achieves high Q selectivity with minimal computational latency (only 2 delay elements and 5 multiplications per sample).'
    },
    {
      q: 'How is the -3 dB notch bandwidth (Δf) related to centre frequency (f0) and Quality factor (Q)?',
      options: ['Δf = f0 × Q', 'Δf = Q / f0', 'Δf = f0 / Q', 'Δf = 2π f0 Q'],
      answer: 2,
      explanation: 'The -3 dB stopband width is Δf = f0 / Q. A higher Q-factor produces a narrower, more selective notch.'
    },
    {
      q: 'In the discrete-time signal x[n] = A sin(2πf1n/Fs) + B sin(2π50n/Fs), what does the FFT display?',
      options: [
        'Amplitude versus sample index n',
        'Phase versus time',
        'Frequency spectrum showing distinct peaks at f1 and 50 Hz',
        'Filter pole locations in the s-plane'
      ],
      answer: 2,
      explanation: 'The Fast Fourier Transform (FFT) converts the discrete time-domain signal into its frequency-domain representation, revealing spectral peaks at useful frequency f1 and interference frequency 50 Hz.'
    },
    {
      q: 'What is the RMS value of a pure sinusoidal signal x(t) = A sin(2πft)?',
      options: ['A', 'A / 2', 'A / √2 (≈ 0.7071 A)', '2 A'],
      answer: 2,
      explanation: 'The Root Mean Square (RMS) of a pure sinusoid of peak amplitude A is A / √2 ≈ 0.7071 A.'
    },
    {
      q: 'Signal-to-Noise Ratio (SNR) in decibels (dB) using RMS amplitudes is defined as:',
      options: [
        '10 log10(RMS_signal / RMS_noise)',
        '20 log10(RMS_signal / RMS_noise)',
        '20 log10(RMS_noise / RMS_signal)',
        '(RMS_signal - RMS_noise) × 100'
      ],
      answer: 1,
      explanation: 'Since power is proportional to squared RMS amplitude, SNR_dB = 10 log10(P_signal / P_noise) = 20 log10(RMS_signal / RMS_noise).'
    }
  ];

  var POSTTEST_QUESTIONS = [
    {
      q: 'When Q is increased from 10 to 40 at f0 = 50 Hz, how do the notch bandwidth and transient settling time change?',
      options: [
        'Bandwidth narrows (5 Hz → 1.25 Hz) and transient settling time increases',
        'Bandwidth widens and transient settling time decreases',
        'Both bandwidth and settling time remain unchanged',
        'The notch centre frequency shifts to 60 Hz'
      ],
      answer: 0,
      explanation: 'Higher Q moves the poles closer to the unit circle (r = √a2 approaches 1), narrowing Δf = f0 / Q from 5 Hz to 1.25 Hz while increasing the impulse-response decay time constant τ ≈ Q / (π f0).'
    },
    {
      q: 'In the standard biquad notch filter formulas, what is always true about b0, b2 and b1, a1?',
      options: [
        'b0 = -b2 and b1 = -a1',
        'b0 = b2 = 1/(1+α) and b1 = a1 = -2cos(ω0)/(1+α)',
        'b0 = 1 and a2 = 0',
        'b1 = 0 for all f0 ≠ Fs/4'
      ],
      answer: 1,
      explanation: 'By symmetry of conjugate zeros on the unit circle, b0 = b2 = 1/(1+α) and b1 = a1 = -2cos(ω0)/(1+α). This ensures unity DC and Nyquist gain and an exact zero at ω0.'
    },
    {
      q: 'Why does detuning the notch frequency to f0 = 46 Hz fail to remove 50 Hz interference effectively?',
      options: [
        'The filter becomes unstable whenever f0 ≠ 50 Hz',
        'The transfer function zeros sit at 46 Hz instead of 50 Hz, so 50 Hz falls outside the narrow stopband',
        'Sampling frequency automatically changes to 46 Hz',
        'FFT cannot measure 50 Hz when f0 = 46 Hz'
      ],
      answer: 1,
      explanation: 'With a high-Q notch (e.g., Δf = 2.5 Hz at Q=20), shifting f0 by 4 Hz moves 50 Hz into the passband, drastically dropping 50 Hz attenuation.'
    },
    {
      q: 'For Fs = 500 Hz and f0 = 50 Hz, what is the normalized digital angular frequency ω0?',
      options: ['π / 10 rad/sample', 'π / 5 rad/sample', 'π / 2 rad/sample', '2π rad/sample'],
      answer: 1,
      explanation: 'ω0 = 2π f0 / Fs = 2π (50) / 500 = 0.2π = π/5 rad/sample (36° on the z-plane unit circle).'
    },
    {
      q: 'Which condition guarantees BIBO stability of the 2nd-order IIR notch filter?',
      options: [
        'All zeros lie strictly outside the unit circle',
        'All poles lie strictly inside the unit circle (|a2| < 1 and |a1| < 1 + a2)',
        'a1 = a2 = 0',
        'Q < 1'
      ],
      answer: 1,
      explanation: 'For positive f0 < Fs/2 and Q > 0, α > 0, so a2 = (1 - α)/(1 + α) < 1 and poles lie at radius r = √a2 < 1 inside the unit circle, guaranteeing BIBO stability.'
    },
    {
      q: 'If a noisy signal has SNR_before = -2.0 dB and after notch filtering SNR_after = +21.5 dB, what is the SNR improvement?',
      options: ['19.5 dB', '23.5 dB', '-23.5 dB', '10.75 dB'],
      answer: 1,
      explanation: 'SNR improvement ΔSNR = SNR_after - SNR_before = 21.5 - (-2.0) = +23.5 dB.'
    },
    {
      q: 'Why are Fs = 500 Hz or 1000 Hz preferred over Fs = 110 Hz for observing a 50 Hz contaminated biomedical waveform?',
      options: [
        '110 Hz violates Nyquist for 50 Hz',
        'Higher Fs provides clean time-domain visualization (10–20 samples per 50 Hz cycle), wider spectral margin, and less frequency warping near Nyquist',
        'Biquad filters only compile at 500 Hz and 1000 Hz',
        '50 Hz vanishes naturally at 1000 Hz'
      ],
      answer: 1,
      explanation: 'While 110 Hz technically exceeds 2×50 = 100 Hz, it yields only 2.2 samples per 50 Hz cycle. Fs = 500 Hz (10 samples/cycle) or 1000 Hz (20 samples/cycle) gives smooth waveforms and clean spectral separation.'
    },
    {
      q: 'When comparing Fs = 500 Hz vs Fs = 1000 Hz at fixed Q = 20 and f0 = 50 Hz, how does pole radius r change?',
      options: [
        'At Fs = 1000 Hz, ω0 is halved, α decreases, and pole radius r moves closer to 1',
        'At Fs = 1000 Hz, pole radius drops to 0',
        'Pole radius depends only on signal amplitude A',
        'At Fs = 1000 Hz, the filter becomes unstable'
      ],
      answer: 0,
      explanation: 'Doubling Fs halves ω0 = 2πf0/Fs, reducing α = sin(ω0)/(2Q) and moving a2 = (1-α)/(1+α) closer to 1 so the physical bandwidth Δf = f0/Q stays constant in Hz.'
    }
  ];

  var trials = [];
  var feedbackSubmissions = [];

  function renderQuiz(containerId, questions, prefix) {
    var container = document.getElementById(containerId);
    if (!container) return;
    var html = '';
    questions.forEach(function (item, idx) {
      html += '<div class="quiz-question" id="' + prefix + '-q-' + idx + '">';
      html += '<div class="quiz-q-title">Q' + (idx + 1) + '. ' + item.q + '</div>';
      html += '<div class="quiz-options">';
      item.options.forEach(function (opt, optIdx) {
        html +=
          '<label class="quiz-option">' +
          '<input type="radio" name="' + prefix + '-q-' + idx + '" value="' + optIdx + '"> ' +
          '<span>' + opt + '</span>' +
          '</label>';
      });
      html += '</div>';
      html += '<div class="quiz-feedback" id="' + prefix + '-fb-' + idx + '" style="display:none;"></div>';
      html += '</div>';
    });
    container.innerHTML = html;
  }

  function evaluateQuiz(questions, prefix, summaryId) {
    var score = 0;
    var answered = 0;
    questions.forEach(function (item, idx) {
      var box = document.getElementById(prefix + '-q-' + idx);
      var fb = document.getElementById(prefix + '-fb-' + idx);
      var selected = document.querySelector('input[name="' + prefix + '-q-' + idx + '"]:checked');

      box.classList.remove('correct', 'incorrect');
      if (!selected) {
        fb.style.display = 'block';
        fb.innerHTML = '<strong>Not answered.</strong> Correct answer: <em>' + item.options[item.answer] + '</em>. ' + item.explanation;
        box.classList.add('incorrect');
        return;
      }

      answered++;
      var val = Number(selected.value);
      fb.style.display = 'block';
      if (val === item.answer) {
        score++;
        box.classList.add('correct');
        fb.innerHTML = '<strong style="color:#047857;">Correct!</strong> ' + item.explanation;
      } else {
        box.classList.add('incorrect');
        fb.innerHTML =
          '<strong style="color:#b91c1c;">Incorrect.</strong> Correct answer: <em>' +
          item.options[item.answer] +
          '</em>. ' +
          item.explanation;
      }
    });

    var summary = document.getElementById(summaryId);
    if (summary) {
      var pct = Math.round((score / questions.length) * 100);
      summary.style.display = 'block';
      summary.className = 'callout ' + (pct >= 70 ? 'callout-success' : 'callout-warn');
      summary.innerHTML =
        '<strong>Quiz Score: ' +
        score +
        ' / ' +
        questions.length +
        ' (' +
        pct +
        '%)</strong> — Answered ' +
        answered +
        ' of ' +
        questions.length +
        ' questions. Review the explanations below each question.';
    }
    return { score: score, total: questions.length };
  }

  function resetQuiz(questions, prefix, summaryId) {
    questions.forEach(function (_, idx) {
      var box = document.getElementById(prefix + '-q-' + idx);
      var fb = document.getElementById(prefix + '-fb-' + idx);
      var radios = document.querySelectorAll('input[name="' + prefix + '-q-' + idx + '"]');
      radios.forEach(function (r) {
        r.checked = false;
      });
      if (box) box.classList.remove('correct', 'incorrect');
      if (fb) {
        fb.style.display = 'none';
        fb.innerHTML = '';
      }
    });
    var summary = document.getElementById(summaryId);
    if (summary) {
      summary.style.display = 'none';
      summary.innerHTML = '';
    }
  }

  /**
   * Executes the full DSP pipeline headlessly for a preset trial so observation table
   * presets contain 100% genuine calculated measurements (never hardcoded numbers).
   */
  function runHeadlessTrial(params) {
    var SG = NotchLab.SignalGenerator;
    var NF = NotchLab.NotchFilter;
    var FFT = NotchLab.FFT;
    var Calc = NotchLab.Calculations;

    var N = SG.getBufferLengthForFs(params.Fs);
    var cleanData = SG.generateCleanSignal(params, 0, N);
    var interfData = SG.generateInterference(params, 0, N);
    var combined = SG.combineSignals(cleanData.clean, interfData.powerline50, interfData.randomNoise);

    var coeffs = NF.designNotchFilter(params.f0, params.Q, params.Fs);
    var filter = new NF.BiquadNotchFilter(coeffs);
    var filtered = filter.processArray(combined.noisy, true);

    var steadyRange = Calc.getSteadyStateRange(N);
    var specBefore = FFT.computeSpectrum(combined.noisy, params.Fs, steadyRange);
    var specAfter = FFT.computeSpectrum(filtered, params.Fs, steadyRange);

    var metrics = Calc.analyzePerformance({
      clean: cleanData.clean,
      noisy: combined.noisy,
      filtered: filtered,
      spectrumBefore: specBefore,
      spectrumAfter: specAfter
    });

    return {
      Fs: params.Fs,
      f1: params.f1,
      f0: params.f0,
      Q: params.Q,
      A: params.A,
      B: params.B,
      noiseStd: params.noiseStd,
      inputRms: metrics.inputRms,
      outputRms: metrics.outputRms,
      snrBeforeDb: metrics.snrBeforeDb,
      snrAfterDb: metrics.snrAfterDb,
      snrImprovementDb: metrics.snrImprovementDb,
      attenuation50HzDb: metrics.attenuation50HzDb,
      reduction50HzPercent: metrics.reduction50HzPercent
    };
  }

  function addTrial(trialObj) {
    trials.push(trialObj);
    renderObservationTable();
    if (NotchLab.Visualization) {
      NotchLab.Visualization.updateObservationComparisonChart(trials);
    }
  }

  function deleteTrial(index) {
    trials.splice(index, 1);
    renderObservationTable();
    if (NotchLab.Visualization) {
      NotchLab.Visualization.updateObservationComparisonChart(trials);
    }
  }

  function clearTrials() {
    trials = [];
    renderObservationTable();
    if (NotchLab.Visualization) {
      NotchLab.Visualization.updateObservationComparisonChart(trials);
    }
  }

  function getTrials() {
    return trials.slice();
  }

  function renderObservationTable() {
    var tbody = document.getElementById('obs-table-body');
    var emptyBanner = document.getElementById('obs-empty-note');
    var analysisBox = document.getElementById('obs-analysis-summary');
    if (!tbody) return;

    if (trials.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="12" style="text-align:center;color:#64748b;padding:18px;">No trials recorded yet. Run the simulation or click a trial button above to record actual measured observations.</td></tr>';
      if (emptyBanner) emptyBanner.style.display = 'block';
      if (analysisBox) analysisBox.innerHTML = '';
      return;
    }

    if (emptyBanner) emptyBanner.style.display = 'none';
    var rows = '';
    trials.forEach(function (t, i) {
      rows +=
        '<tr>' +
        '<td><strong>' + (i + 1) + '</strong></td>' +
        '<td class="mono">' + t.Fs + ' Hz</td>' +
        '<td class="mono">' + t.f1 + ' Hz</td>' +
        '<td class="mono">' + Number(t.f0).toFixed(1) + ' Hz</td>' +
        '<td class="mono">' + t.Q + '</td>' +
        '<td class="mono">' + t.inputRms.toFixed(4) + '</td>' +
        '<td class="mono">' + t.outputRms.toFixed(4) + '</td>' +
        '<td class="mono">' + t.snrBeforeDb.toFixed(2) + ' dB</td>' +
        '<td class="mono">' + t.snrAfterDb.toFixed(2) + ' dB</td>' +
        '<td class="mono"><strong>' + (t.snrImprovementDb >= 0 ? '+' : '') + t.snrImprovementDb.toFixed(2) + ' dB</strong></td>' +
        '<td class="mono">' + t.attenuation50HzDb.toFixed(2) + ' dB</td>' +
        '<td class="mono"><strong>' + t.reduction50HzPercent.toFixed(2) + '%</strong></td>' +
        '<td class="no-print" style="text-align:center;"><button type="button" class="btn btn-sm btn-danger" style="padding:2px 7px;" title="Remove trial" aria-label="Remove trial" data-del-trial="' + i + '">&times;</button></td>' +
        '</tr>';
    });
    tbody.innerHTML = rows;

    if (analysisBox) {
      var best = trials.reduce(function (acc, cur) {
        return cur.attenuation50HzDb > acc.attenuation50HzDb ? cur : acc;
      }, trials[0]);
      analysisBox.innerHTML =
        '<div class="callout callout-info">' +
        '<strong>Comparative Observation Analysis (' + trials.length + ' trial' + (trials.length > 1 ? 's' : '') + '):</strong> ' +
        'Highest 50 Hz suppression was achieved at <strong>Fs = ' + best.Fs + ' Hz, f0 = ' + best.f0.toFixed(1) + ' Hz, Q = ' + best.Q + '</strong> ' +
        'with <strong>' + best.attenuation50HzDb.toFixed(2) + ' dB</strong> attenuation (<strong>' + best.reduction50HzPercent.toFixed(2) + '%</strong> reduction) ' +
        'and an SNR gain of <strong>' + (best.snrImprovementDb >= 0 ? '+' : '') + best.snrImprovementDb.toFixed(2) + ' dB</strong>.' +
        '</div>';
    }
  }

  function exportTrialsCsv() {
    if (!trials.length) return;
    var headers = [
      'Trial',
      'Sampling_Freq_Hz',
      'Signal_Freq_Hz',
      'Notch_Freq_Hz',
      'Q_Factor',
      'Input_RMS',
      'Output_RMS',
      'SNR_Before_dB',
      'SNR_After_dB',
      'SNR_Improvement_dB',
      'Attenuation_50Hz_dB',
      'Reduction_50Hz_Percent'
    ];
    var lines = [headers.join(',')];
    trials.forEach(function (t, i) {
      lines.push(
        [
          i + 1,
          t.Fs,
          t.f1,
          t.f0,
          t.Q,
          t.inputRms.toFixed(5),
          t.outputRms.toFixed(5),
          t.snrBeforeDb.toFixed(3),
          t.snrAfterDb.toFixed(3),
          t.snrImprovementDb.toFixed(3),
          t.attenuation50HzDb.toFixed(3),
          t.reduction50HzPercent.toFixed(3)
        ].join(',')
      );
    });
    var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'notch-filter-observations.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /**
   * Updates Procedure Step 5 live coefficient table and step completion highlights.
   */
  function updateProcedureSync(coeffs, workflowFlags) {
    var tbody = document.getElementById('proc-coeff-body');
    if (tbody && coeffs) {
      tbody.innerHTML =
        '<tr><td><strong>Fs</strong></td><td class="mono">' + coeffs.Fs + ' Hz</td><td>Sampling frequency (&gt; 100 Hz Nyquist)</td></tr>' +
        '<tr><td><strong>f₀</strong></td><td class="mono">' + coeffs.f0.toFixed(2) + ' Hz</td><td>Notch centre frequency</td></tr>' +
        '<tr><td><strong>Q</strong></td><td class="mono">' + coeffs.Q + '</td><td>Quality factor (Δf = ' + coeffs.bandwidthHz.toFixed(3) + ' Hz)</td></tr>' +
        '<tr><td><strong>ω₀</strong></td><td class="mono">' + coeffs.omega0.toFixed(6) + ' rad</td><td>Normalized digital angular frequency</td></tr>' +
        '<tr><td><strong>α</strong></td><td class="mono">' + coeffs.alpha.toFixed(6) + '</td><td>Bandwidth parameter sin(ω₀)/(2Q)</td></tr>' +
        '<tr><td><strong>b₀</strong></td><td class="mono">' + coeffs.b0.toFixed(6) + '</td><td>Feedforward coefficient 1/(1+α)</td></tr>' +
        '<tr><td><strong>b₁</strong></td><td class="mono">' + coeffs.b1.toFixed(6) + '</td><td>Feedforward coefficient -2cos(ω₀)/(1+α)</td></tr>' +
        '<tr><td><strong>b₂</strong></td><td class="mono">' + coeffs.b2.toFixed(6) + '</td><td>Feedforward coefficient 1/(1+α)</td></tr>' +
        '<tr><td><strong>a₁</strong></td><td class="mono">' + coeffs.a1.toFixed(6) + '</td><td>Feedback coefficient -2cos(ω₀)/(1+α)</td></tr>' +
        '<tr><td><strong>a₂</strong></td><td class="mono">' + coeffs.a2.toFixed(6) + '</td><td>Feedback coefficient (1-α)/(1+α)</td></tr>';
    }

    if (workflowFlags) {
      for (var s = 1; s <= 8; s++) {
        var stepEl = document.getElementById('proc-step-' + s);
        if (!stepEl) continue;
        var done = Boolean(workflowFlags['step' + s]);
        stepEl.classList.toggle('step-done', done);
        var badge = stepEl.querySelector('.step-badge');
        if (badge) {
          badge.textContent = done ? 'Completed' : 'Pending';
        }
      }
    }
  }

  /**
   * Dynamically generates the Result & Conclusion section from actual simulation measurements.
   */
  function updateDynamicResult(simSnapshot) {
    var box = document.getElementById('dynamic-result-content');
    if (!box) return;

    if (!simSnapshot || !simSnapshot.metrics || !simSnapshot.filterApplied) {
      box.innerHTML =
        '<div class="callout callout-warn">' +
        '<strong>Simulation Pending:</strong> Complete the simulation steps (Generate Signal → Add 50 Hz Noise → Design Filter → Apply Filter) in the <strong>Simulation Lab</strong> to generate your live experimental result and conclusion.' +
        '</div>';
      return;
    }

    var p = simSnapshot.params;
    var c = simSnapshot.coeffs;
    var m = simSnapshot.metrics;
    var enabled = simSnapshot.filterEnabled;
    var isTunedTo50 = Math.abs(p.f0 - 50.0) <= 0.6;

    var statusClass = enabled && isTunedTo50 && m.reduction50HzPercent >= 80 ? 'callout-success' : 'callout-warn';
    var verdictHeading = '';
    var conclusionText = '';

    if (!enabled) {
      verdictHeading = 'Filter Bypassed (Filter Disabled)';
      conclusionText =
        'Because the digital notch filter is currently disabled (bypass mode), the 50 Hz interference remains unattenuated in the output signal (Output RMS = ' +
        m.outputRms.toFixed(4) +
        ', 50 Hz attenuation = ' +
        m.attenuation50HzDb.toFixed(2) +
        ' dB). Enable the filter and re-apply to suppress the 50 Hz power-line component.';
    } else if (!isTunedTo50) {
      verdictHeading = 'Notch Filter Detuned from 50 Hz (f₀ = ' + p.f0.toFixed(1) + ' Hz)';
      conclusionText =
        'The notch filter was configured at f₀ = ' +
        p.f0.toFixed(1) +
        ' Hz rather than 50.0 Hz (bandwidth Δf = ' +
        c.bandwidthHz.toFixed(2) +
        ' Hz). Consequently, 50 Hz power-line interference was only reduced by ' +
        m.reduction50HzPercent.toFixed(2) +
        '% (' +
        m.attenuation50HzDb.toFixed(2) +
        ' dB). Tuning f₀ precisely to 50.0 Hz places the unit-circle zeros directly on the interference frequency.';
    } else {
      verdictHeading = '50 Hz Power-Line Interference Successfully Suppressed';
      conclusionText =
        'The second-order IIR biquad notch filter (f₀ = ' +
        p.f0.toFixed(1) +
        ' Hz, Q = ' +
        p.Q +
        ', Fs = ' +
        p.Fs +
        ' Hz, pole radius r = ' +
        c.poleRadius.toFixed(5) +
        ') successfully suppressed the 50 Hz power-line interference by <strong>' +
        m.reduction50HzPercent.toFixed(2) +
        '%</strong> (<strong>' +
        m.attenuation50HzDb.toFixed(2) +
        ' dB</strong> spectral attenuation). The signal RMS dropped from ' +
        m.inputRms.toFixed(4) +
        ' to ' +
        m.outputRms.toFixed(4) +
        ' (approaching the clean signal RMS of ' +
        m.cleanRms.toFixed(4) +
        '), while the Signal-to-Noise Ratio improved from <strong>' +
        m.snrBeforeDb.toFixed(2) +
        ' dB</strong> to <strong>' +
        m.snrAfterDb.toFixed(2) +
        ' dB</strong> (a net gain of <strong>' +
        (m.snrImprovementDb >= 0 ? '+' : '') +
        m.snrImprovementDb.toFixed(2) +
        ' dB</strong>).';
    }

    var html =
      '<div class="callout ' + statusClass + '">' +
      '<h4 style="margin-top:0;">' + verdictHeading + '</h4>' +
      '<p style="margin-bottom:0;">' + conclusionText + '</p>' +
      '</div>' +
      '<h3>Measured Experimental Summary</h3>' +
      '<div class="table-wrap">' +
      '<table class="academic-table">' +
      '<thead><tr><th>Parameter / Metric</th><th>Measured Value</th><th>Engineering Interpretation</th></tr></thead>' +
      '<tbody>' +
      '<tr><td>Useful Signal Frequency (f₁) &amp; Amplitude (A)</td><td class="mono">' + p.f1 + ' Hz, A = ' + p.A.toFixed(2) + '</td><td>Clean signal RMS = ' + m.cleanRms.toFixed(4) + '</td></tr>' +
      '<tr><td>Sampling Frequency (Fs)</td><td class="mono">' + p.Fs + ' Hz</td><td>Satisfies Nyquist criterion (Fs &gt; 100 Hz; Nyquist = ' + (p.Fs / 2) + ' Hz)</td></tr>' +
      '<tr><td>Filter Configuration (f₀, Q)</td><td class="mono">f₀ = ' + p.f0.toFixed(1) + ' Hz, Q = ' + p.Q + '</td><td>-3 dB Notch Bandwidth Δf = ' + c.bandwidthHz.toFixed(3) + ' Hz; Stable = ' + (c.isStable ? 'Yes' : 'No') + '</td></tr>' +
      '<tr><td>Filter Coefficients</td><td class="mono">b₀=' + c.b0.toFixed(5) + ', b₁=' + c.b1.toFixed(5) + ', b₂=' + c.b2.toFixed(5) + '<br>a₁=' + c.a1.toFixed(5) + ', a₂=' + c.a2.toFixed(5) + '</td><td>Direct Form I Biquad IIR difference equation</td></tr>' +
      '<tr><td>Input RMS (Contaminated)</td><td class="mono">' + m.inputRms.toFixed(4) + '</td><td>Includes useful signal + 50 Hz interference (B=' + p.B.toFixed(2) + ') + noise (σ=' + p.noiseStd.toFixed(2) + ')</td></tr>' +
      '<tr><td>Output RMS (Filtered)</td><td class="mono">' + m.outputRms.toFixed(4) + '</td><td>Closely tracks clean signal RMS (' + m.cleanRms.toFixed(4) + ')</td></tr>' +
      '<tr><td>50 Hz Spectral Peak (Before → After)</td><td class="mono">' + m.mag50Before.toFixed(4) + ' → ' + m.mag50After.toFixed(4) + '</td><td>' + m.attenuation50HzDb.toFixed(2) + ' dB attenuation (' + m.reduction50HzPercent.toFixed(2) + '% reduction)</td></tr>' +
      '<tr><td>SNR (Before → After)</td><td class="mono">' + m.snrBeforeDb.toFixed(2) + ' dB → ' + m.snrAfterDb.toFixed(2) + ' dB</td><td>Net SNR Improvement = ' + (m.snrImprovementDb >= 0 ? '+' : '') + m.snrImprovementDb.toFixed(2) + ' dB</td></tr>' +
      '</tbody></table></div>';

    if (trials.length > 0) {
      html +=
        '<h3>Recorded Trials Summary (' + trials.length + ' Trials)</h3>' +
        '<p>From the recorded trials in the Observation Table, increasing Q narrows the stopband around 50 Hz and preserves adjacent useful frequencies, while higher sampling rates (e.g., 1000 Hz vs 500 Hz) provide finer time-domain waveform resolution without violating stability.</p>';
    }

    box.innerHTML = html;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderFeedbackHistory() {
    var box = document.getElementById('feedback-history');
    if (!box) return;
    if (!feedbackSubmissions.length) {
      box.innerHTML = '';
      return;
    }
    var html = '<h3 style="margin-top:0;">Submitted Feedback (' + feedbackSubmissions.length + ')</h3>';
    feedbackSubmissions.forEach(function (fb) {
      html +=
        '<div class="card card-muted" style="margin-bottom:10px;">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
        '<strong>' + escapeHtml(fb.name) + (fb.email ? ' (' + escapeHtml(fb.email) + ')' : '') + '</strong>' +
        '<span class="step-badge">Rating: ' + fb.rating + ' / 5</span>' +
        '</div>' +
        '<p style="margin:8px 0 4px;">' + escapeHtml(fb.message) + '</p>' +
        '<div style="font-size:11.5px;color:#64748b;">Submitted on ' + fb.timestamp + '</div>' +
        '</div>';
    });
    box.innerHTML = html;
  }

  function initFeedbackForm() {
    var form = document.getElementById('feedback-form');
    var statusBox = document.getElementById('feedback-status');
    var resetBtn = document.getElementById('btn-reset-feedback');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = (document.getElementById('fb-name').value || '').trim();
      var email = (document.getElementById('fb-email').value || '').trim();
      var message = (document.getElementById('fb-message').value || '').trim();
      var ratingInput = document.querySelector('input[name="fb-rating"]:checked');
      var rating = ratingInput ? ratingInput.value : '5';

      if (!name || !message) {
        statusBox.style.display = 'block';
        statusBox.className = 'callout callout-danger';
        statusBox.innerHTML = '<strong>Missing Fields:</strong> Please provide your name and feedback message before submitting.';
        return;
      }

      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        statusBox.style.display = 'block';
        statusBox.className = 'callout callout-danger';
        statusBox.innerHTML = '<strong>Invalid Email:</strong> Please enter a valid email address or leave the optional email field blank.';
        return;
      }

      feedbackSubmissions.unshift({
        name: name,
        email: email,
        rating: rating,
        message: message,
        timestamp: new Date().toLocaleString()
      });

      statusBox.style.display = 'block';
      statusBox.className = 'callout callout-success';
      statusBox.innerHTML =
        '<strong>Thank you, ' + escapeHtml(name) + '!</strong> Your feedback (Rating: ' + rating + '/5) has been recorded.';
      form.reset();
      renderFeedbackHistory();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        form.reset();
        if (statusBox) {
          statusBox.style.display = 'none';
          statusBox.innerHTML = '';
        }
      });
    }
  }

  function initPedagogicalSections() {
    renderQuiz('pretest-container', PRETEST_QUESTIONS, 'pre');
    renderQuiz('posttest-container', POSTTEST_QUESTIONS, 'post');
    renderObservationTable();
    initFeedbackForm();

    var preSubmit = document.getElementById('btn-submit-pretest');
    var preReset = document.getElementById('btn-reset-pretest');
    if (preSubmit) {
      preSubmit.addEventListener('click', function () {
        evaluateQuiz(PRETEST_QUESTIONS, 'pre', 'pretest-summary');
      });
    }
    if (preReset) {
      preReset.addEventListener('click', function () {
        resetQuiz(PRETEST_QUESTIONS, 'pre', 'pretest-summary');
      });
    }

    var postSubmit = document.getElementById('btn-submit-posttest');
    var postReset = document.getElementById('btn-reset-posttest');
    if (postSubmit) {
      postSubmit.addEventListener('click', function () {
        evaluateQuiz(POSTTEST_QUESTIONS, 'post', 'posttest-summary');
      });
    }
    if (postReset) {
      postReset.addEventListener('click', function () {
        resetQuiz(POSTTEST_QUESTIONS, 'post', 'posttest-summary');
      });
    }

    var obsTableBody = document.getElementById('obs-table-body');
    if (obsTableBody) {
      obsTableBody.addEventListener('click', function (e) {
        var delBtn = e.target.closest('[data-del-trial]');
        if (delBtn) {
          deleteTrial(Number(delBtn.getAttribute('data-del-trial')));
        }
      });
    }
  }

  NotchLab.Experiment = {
    initPedagogicalSections: initPedagogicalSections,
    runHeadlessTrial: runHeadlessTrial,
    addTrial: addTrial,
    clearTrials: clearTrials,
    getTrials: getTrials,
    exportTrialsCsv: exportTrialsCsv,
    updateProcedureSync: updateProcedureSync,
    updateDynamicResult: updateDynamicResult
  };
})(typeof window !== 'undefined' ? window : globalThis);
