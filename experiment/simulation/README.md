# Real-Time Digital Notch Filter Design for 50 Hz Power-Line Interference Removal

An interactive, university-grade Virtual Laboratory experiment inspired by the IIT Roorkee Virtual Labs academic workflow.

## Project Structure

```text
notch-filter-virtual-lab/
├── index.html                  # IIT Roorkee Virtual Labs 8-section layout (Aim → Feedback)
├── css/
│   ├── style.css               # IIT Virtual Labs academic layout & responsive theme
│   └── simulation.css          # Simulation workbench, controls, KPIs & chart styles
├── js/
│   ├── vendor/
│   │   └── chart.umd.min.js    # Chart.js v4.4.3 (vendored for offline/online reliability)
│   ├── signal-generator.js     # Clean sine, 50 Hz power-line interference, AWGN & Nyquist validation
│   ├── notch-filter.js         # 2nd-order IIR biquad design, sample-by-sample processor & H(e^jw)
│   ├── fft.js                  # Radix-2 Cooley-Tukey FFT with Hann window coherent-gain normalization
│   ├── calculations.js         # Steady-state RMS, SNR before/after, dB attenuation & % reduction
│   ├── visualization.js        # Synchronized Chart.js time-domain, FFT & frequency-response plots
│   ├── experiment.js           # Pretest, Posttest, Procedure sync, Trial Log & Feedback module
│   └── main.js                 # 8-item navigation controller, bindings & real-time streaming loop
├── assets/
│   ├── images/
│   │   └── vlabs-emblem.svg
│   └── diagrams/
│       ├── biquad-block-diagram.svg
│       ├── z-plane-pole-zero.svg
│       └── notch-frequency-response.svg
└── README.md
```

## Implemented DSP Equations

- **Contaminated Input Signal:**
  `x[n] = A sin(2π f₁ n / Fs) + B sin(2π 50 n / Fs) + noise[n]`
- **Second-Order IIR Biquad Notch Design:**
  - `ω₀ = 2π f₀ / Fs`
  - `α = sin(ω₀) / (2Q)`
  - `b₀ = b₂ = 1 / (1 + α)`
  - `b₁ = a₁ = -2 cos(ω₀) / (1 + α)`
  - `a₂ = (1 - α) / (1 + α)`
- **Difference Equation:**
  `y[n] = b₀x[n] + b₁x[n-1] + b₂x[n-2] - a₁y[n-1] - a₂y[n-2]`

## Running Locally

Serve the `notch-filter-virtual-lab` folder using any static HTTP server (or open `index.html` directly in a browser):

```powershell
python -m http.server 8080 --directory notch-filter-virtual-lab
```

Then open `http://localhost:8080` in your browser.
