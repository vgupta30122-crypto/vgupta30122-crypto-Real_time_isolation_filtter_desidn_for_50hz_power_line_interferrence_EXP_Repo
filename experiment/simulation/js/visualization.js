/**
 * Visualization Module (Chart.js)
 * Manages the 3 synchronized time-domain waveform charts, FFT spectrum chart,
 * theoretical notch frequency response chart, and observation comparison chart.
 */
(function (root) {
  'use strict';

  var NotchLab = (root.NotchLab = root.NotchLab || {});

  var charts = {
    clean: null,
    noisy: null,
    filtered: null,
    fft: null,
    freqResp: null,
    obsComparison: null
  };

  function toPoints(xArr, yArr, startIdx, endIdx) {
    var s = startIdx || 0;
    var e = endIdx != null ? Math.min(xArr.length, endIdx) : xArr.length;
    var pts = new Array(Math.max(0, e - s));
    for (var i = s; i < e; i++) {
      pts[i - s] = { x: xArr[i], y: yArr[i] };
    }
    return pts;
  }

  function createTimeChart(canvas, label, color, extraDataset) {
    var datasets = [
      {
        label: label,
        data: [],
        borderColor: color,
        borderWidth: 1.8,
        pointRadius: 0,
        tension: 0.12
      }
    ];
    if (extraDataset) {
      datasets.push(extraDataset);
    }

    return new root.Chart(canvas.getContext('2d'), {
      type: 'line',
      data: { datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        parsing: false,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            labels: { boxWidth: 14, font: { size: 11 } }
          },
          tooltip: {
            callbacks: {
              title: function (items) {
                return items.length ? 't = ' + Number(items[0].parsed.x).toFixed(4) + ' s' : '';
              },
              label: function (ctx) {
                return ctx.dataset.label + ': ' + Number(ctx.parsed.y).toFixed(4);
              }
            }
          }
        },
        scales: {
          x: {
            type: 'linear',
            title: { display: true, text: 'Time (s)', font: { size: 11 } },
            ticks: { maxTicksLimit: 8, font: { size: 10 } },
            grid: { color: '#e2e8f0' }
          },
          y: {
            title: { display: true, text: 'Amplitude', font: { size: 11 } },
            ticks: { maxTicksLimit: 6, font: { size: 10 } },
            grid: { color: '#e2e8f0' }
          }
        }
      }
    });
  }

  function createFftChart(canvas) {
    return new root.Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        datasets: [
          {
            label: 'Before Filtering (Noisy FFT)',
            data: [],
            borderColor: '#dc2626',
            backgroundColor: 'rgba(220, 38, 38, 0.14)',
            borderWidth: 1.8,
            fill: true,
            pointRadius: 0
          },
          {
            label: 'After Filtering (Output FFT)',
            data: [],
            borderColor: '#288ec8',
            backgroundColor: 'rgba(40, 142, 200, 0.14)',
            borderWidth: 2,
            fill: true,
            pointRadius: 0
          },
          {
            label: '50 Hz Reference',
            data: [],
            borderColor: '#d97706',
            borderWidth: 1.4,
            borderDash: [5, 4],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        parsing: false,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            labels: { boxWidth: 14, font: { size: 11 } }
          },
          tooltip: {
            callbacks: {
              title: function (items) {
                return items.length ? 'f = ' + Number(items[0].parsed.x).toFixed(2) + ' Hz' : '';
              },
              label: function (ctx) {
                return ctx.dataset.label + ': ' + Number(ctx.parsed.y).toFixed(4);
              }
            }
          }
        },
        scales: {
          x: {
            type: 'linear',
            min: 0,
            title: { display: true, text: 'Frequency (Hz)', font: { size: 11 } },
            ticks: { maxTicksLimit: 10, font: { size: 10 } },
            grid: { color: '#e2e8f0' }
          },
          y: {
            min: 0,
            title: { display: true, text: 'Magnitude', font: { size: 11 } },
            ticks: { maxTicksLimit: 6, font: { size: 10 } },
            grid: { color: '#e2e8f0' }
          }
        }
      }
    });
  }

  function createFreqRespChart(canvas) {
    return new root.Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        datasets: [
          {
            label: '|H(e^jω)| Magnitude (dB)',
            data: [],
            borderColor: '#288ec8',
            backgroundColor: 'rgba(40, 142, 200, 0.12)',
            borderWidth: 2,
            fill: true,
            pointRadius: 0
          },
          {
            label: '-3 dB Cutoff Level',
            data: [],
            borderColor: '#ff6600',
            borderWidth: 1.3,
            borderDash: [4, 4],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        parsing: false,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            labels: { boxWidth: 14, font: { size: 11 } }
          },
          tooltip: {
            callbacks: {
              title: function (items) {
                return items.length ? 'f = ' + Number(items[0].parsed.x).toFixed(2) + ' Hz' : '';
              },
              label: function (ctx) {
                return ctx.dataset.label + ': ' + Number(ctx.parsed.y).toFixed(2) + ' dB';
              }
            }
          }
        },
        scales: {
          x: {
            type: 'linear',
            min: 0,
            title: { display: true, text: 'Frequency (Hz)', font: { size: 11 } },
            ticks: { maxTicksLimit: 10, font: { size: 10 } },
            grid: { color: '#e2e8f0' }
          },
          y: {
            max: 5,
            min: -60,
            title: { display: true, text: 'Gain (dB)', font: { size: 11 } },
            ticks: { maxTicksLimit: 7, font: { size: 10 } },
            grid: { color: '#e2e8f0' }
          }
        }
      }
    });
  }

  function initCharts() {
    if (typeof root.Chart === 'undefined') {
      return false;
    }
    var cClean = document.getElementById('chart-clean');
    var cNoisy = document.getElementById('chart-noisy');
    var cFiltered = document.getElementById('chart-filtered');
    var cFft = document.getElementById('chart-fft');
    var cResp = document.getElementById('chart-freq-response');

    if (cClean && !charts.clean) {
      charts.clean = createTimeChart(cClean, 'Clean Useful Signal s[n]', '#288ec8');
    }
    if (cNoisy && !charts.noisy) {
      charts.noisy = createTimeChart(cNoisy, 'Noisy Input x[n] (with 50 Hz)', '#dc2626');
    }
    if (cFiltered && !charts.filtered) {
      charts.filtered = createTimeChart(cFiltered, 'Filtered Output y[n]', '#198754', {
        label: 'Clean Reference s[n]',
        data: [],
        borderColor: 'rgba(100, 116, 139, 0.55)',
        borderWidth: 1.3,
        borderDash: [4, 3],
        pointRadius: 0
      });
    }
    if (cFft && !charts.fft) {
      charts.fft = createFftChart(cFft);
    }
    if (cResp && !charts.freqResp) {
      charts.freqResp = createFreqRespChart(cResp);
    }
    return true;
  }

  /**
   * Computes slice bounds for synchronized time-domain display window.
   */
  function getDisplaySlice(totalLength, Fs, windowSeconds, preferTail) {
    var count = Math.min(totalLength, Math.max(20, Math.round(Fs * windowSeconds)));
    var start = preferTail ? Math.max(0, totalLength - count) : 0;
    return { start: start, end: start + count };
  }

  function updateTimeCharts(state) {
    if (!charts.clean) return;
    var time = state.time;
    if (!time || !time.length) return;

    var slice = getDisplaySlice(
      time.length,
      state.params.Fs,
      state.displayWindowSec || 0.5,
      state.viewSteadyTail !== false
    );

    // Synchronize y-axis scale across all three waveform charts for honest comparison
    var minVal = Infinity;
    var maxVal = -Infinity;
    var arraysToCheck = [state.clean, state.noisy, state.filtered];
    for (var a = 0; a < arraysToCheck.length; a++) {
      var arr = arraysToCheck[a];
      if (!arr) continue;
      for (var i = slice.start; i < slice.end; i++) {
        if (arr[i] < minVal) minVal = arr[i];
        if (arr[i] > maxVal) maxVal = arr[i];
      }
    }
    if (!Number.isFinite(minVal) || minVal === maxVal) {
      minVal = -2;
      maxVal = 2;
    } else {
      var pad = Math.max(0.2, (maxVal - minVal) * 0.12);
      minVal -= pad;
      maxVal += pad;
    }

    var tMin = time[slice.start];
    var tMax = time[slice.end - 1];

    [charts.clean, charts.noisy, charts.filtered].forEach(function (ch) {
      ch.options.scales.x.min = tMin;
      ch.options.scales.x.max = tMax;
      ch.options.scales.y.min = Number(minVal.toFixed(2));
      ch.options.scales.y.max = Number(maxVal.toFixed(2));
    });

    charts.clean.data.datasets[0].data = toPoints(time, state.clean, slice.start, slice.end);
    charts.clean.update('none');

    charts.noisy.data.datasets[0].data = state.noisy
      ? toPoints(time, state.noisy, slice.start, slice.end)
      : [];
    charts.noisy.update('none');

    charts.filtered.data.datasets[0].data = state.filtered
      ? toPoints(time, state.filtered, slice.start, slice.end)
      : [];
    charts.filtered.data.datasets[1].data =
      state.showCleanOverlay && state.filtered
        ? toPoints(time, state.clean, slice.start, slice.end)
        : [];
    charts.filtered.update('none');
  }

  function updateFftChart(spectrumBefore, spectrumAfter, Fs, viewMaxHz) {
    if (!charts.fft) return;
    var maxFreq = Math.min(Fs / 2, viewMaxHz || Math.min(125, Fs / 2));
    charts.fft.options.scales.x.max = maxFreq;

    var beforePts = [];
    var afterPts = [];
    var peakMag = 0.5;

    if (spectrumBefore) {
      for (var i = 0; i < spectrumBefore.frequencies.length; i++) {
        var f = spectrumBefore.frequencies[i];
        if (f > maxFreq) break;
        var m = spectrumBefore.magnitudes[i];
        if (m > peakMag) peakMag = m;
        beforePts.push({ x: f, y: m });
      }
    }

    if (spectrumAfter) {
      for (var j = 0; j < spectrumAfter.frequencies.length; j++) {
        var fa = spectrumAfter.frequencies[j];
        if (fa > maxFreq) break;
        var ma = spectrumAfter.magnitudes[j];
        if (ma > peakMag) peakMag = ma;
        afterPts.push({ x: fa, y: ma });
      }
    }

    charts.fft.data.datasets[0].data = beforePts;
    charts.fft.data.datasets[1].data = afterPts;
    charts.fft.data.datasets[2].data = [
      { x: 50, y: 0 },
      { x: 50, y: peakMag * 1.1 }
    ];
    charts.fft.update('none');
  }

  function updateFreqResponseChart(freqResp, Fs, viewMaxHz) {
    if (!charts.freqResp || !freqResp) return;
    var maxFreq = Math.min(Fs / 2, viewMaxHz || Math.min(125, Fs / 2));
    charts.freqResp.options.scales.x.max = maxFreq;

    var pts = [];
    for (var i = 0; i < freqResp.frequencies.length; i++) {
      var f = freqResp.frequencies[i];
      if (f > maxFreq) break;
      pts.push({ x: f, y: Math.max(-60, freqResp.magnitudeDb[i]) });
    }

    charts.freqResp.data.datasets[0].data = pts;
    charts.freqResp.data.datasets[1].data = [
      { x: 0, y: -3 },
      { x: maxFreq, y: -3 }
    ];
    charts.freqResp.update('none');
  }

  function updateObservationComparisonChart(trials) {
    var canvas = document.getElementById('chart-obs-comparison');
    if (!canvas || typeof root.Chart === 'undefined') return;

    if (!charts.obsComparison) {
      charts.obsComparison = new root.Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: [],
          datasets: [
            {
              label: '50 Hz Attenuation (dB)',
              data: [],
              backgroundColor: 'rgba(40, 142, 200, 0.85)'
            },
            {
              label: 'SNR Improvement (dB)',
              data: [],
              backgroundColor: 'rgba(25, 135, 84, 0.82)'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top' }
          },
          scales: {
            y: {
              title: { display: true, text: 'Decibels (dB)' }
            }
          }
        }
      });
    }

    var labels = trials.map(function (t, idx) {
      return 'Trial ' + (idx + 1) + ' (Fs=' + t.Fs + ', Q=' + t.Q + ')';
    });
    charts.obsComparison.data.labels = labels;
    charts.obsComparison.data.datasets[0].data = trials.map(function (t) {
      return Number(t.attenuation50HzDb.toFixed(2));
    });
    charts.obsComparison.data.datasets[1].data = trials.map(function (t) {
      return Number(t.snrImprovementDb.toFixed(2));
    });
    charts.obsComparison.update();
  }

  NotchLab.Visualization = {
    initCharts: initCharts,
    updateTimeCharts: updateTimeCharts,
    updateFftChart: updateFftChart,
    updateFreqResponseChart: updateFreqResponseChart,
    updateObservationComparisonChart: updateObservationComparisonChart
  };
})(typeof window !== 'undefined' ? window : globalThis);
