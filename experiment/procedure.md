### Procedure

## Experiment: Real-Time Digital Notch Filter Design for 50 Hz Power-Line Interference Removal

### Step 1: Open the Experiment

1. Open the Digital Notch Filter simulation page (`experiment/simulation/index.html`).
2. Read the experiment aim and theoretical background.
3. Review the concept of 50 Hz power-line interference and second-order IIR notch filtering.

### Step 2: Configure the Desired Input Signal

1. Select the desired signal type (e.g., **Sinusoidal**, **Synthetic ECG**, or **Multi-Tone**).
2. Set the **Sampling Frequency ($f_s$)** to `1000 Hz`.
3. Set the **Desired Signal Frequency** to `10 Hz` (for sinusoidal mode) and **Desired Signal Amplitude** to `1.0`.
4. Verify that all signal frequencies satisfy the Nyquist sampling criterion ($f_s > 2 f_{\max}$).

### Step 3: Add 50 Hz Power-Line Interference and Noise

1. Enable **50 Hz Power-Line Interference** and set the **Interference Frequency** to `50 Hz` with amplitude `0.6`.
2. Optionally enable **Additional Random Noise ($\eta[n]$)** to simulate realistic sensor noise.
3. Click **Start** to begin real-time signal generation.
4. Compare the clean waveform in **Original Signal $s[n]$** with the contaminated waveform in **Noisy Input Signal $x[n]$** and identify the superimposed 50 Hz oscillation.

### Step 4: Configure the Digital IIR Notch Filter

1. Verify the **Notch Frequency ($f_0$)** is set to `50 Hz`.
2. Set the initial **Quality Factor ($Q$)** to `30`.
3. Inspect the live computed **Filter Parameters & Coefficients**:
   - Normalized angular frequency ($\omega_0$)
   - $-3\text{ dB}$ Bandwidth ($BW = f_0 / Q$)
   - Pole radius ($r = \sqrt{a_2}$)
   - Difference equation coefficients ($b_0, b_1, b_2, a_1, a_2$)
4. Inspect the **Pole-Zero Plot** to verify that the zeros lie on the unit circle at $\pm\omega_0$ and the poles lie strictly inside the unit circle.

### Step 5: Apply the Notch Filter in Real Time

1. Click **Apply Notch Filter** to engage the causal IIR difference equation.
2. Observe the **Original Signal $s[n]$**, **Noisy Input Signal $x[n]$**, and **Filtered Output Signal $y[n]$** waveforms in real time.
3. Toggle the clean reference signal overlay if needed to verify that the desired 10 Hz (or ECG) waveform is preserved while the 50 Hz interference is suppressed.
4. Observe the brief initial transient settling behavior before steady-state removal is reached.

### Step 6: Observe the Frequency Response and FFT Spectrum

1. Examine the **Frequency Response $|H(e^{j\omega})|$** plot and verify the deep attenuation notch centered exactly at `50 Hz` with `0 dB` passband gain elsewhere.
2. Examine the **FFT Magnitude Spectrum** comparing the noisy input spectrum and filtered output spectrum.
3. Confirm that the `50 Hz` spectral peak is strongly attenuated in the filtered output while the desired `10 Hz` peak remains intact.

### Step 7: Study the Effect of Quality Factor ($Q$) and Sampling Frequency ($f_s$)

1. Vary the **Quality Factor ($Q$)** (e.g., `5`, `15`, `30`, `60`, `80`) while keeping $f_s = 1000\text{ Hz}$.
2. Observe how increasing $Q$ narrows the notch bandwidth ($BW = f_0 / Q$), pushes poles closer to the unit circle, and increases transient settling time.
3. Vary the **Sampling Frequency ($f_s$)** (e.g., `250 Hz`, `500 Hz`, `1000 Hz`, `2000 Hz`) and observe how $\omega_0$ and the digital coefficients adapt to keep the notch fixed at `50 Hz`.

### Step 8: Record the Observations

For each parameter configuration, click **Record Observation** to log:

- Sampling frequency ($f_s$)
- Notch frequency ($f_0$) and Quality factor ($Q$)
- Bandwidth ($BW$) and Pole radius ($r$)
- 50 Hz spectral attenuation ($\text{dB}$)
- Input SNR, Output SNR, SNR Improvement ($\Delta\text{SNR}$), and RMSE

### Step 9: Analyze the Results

1. Compare the recorded observations across low, medium, and high $Q$ values.
2. Evaluate the trade-off between notch selectivity (narrow bandwidth) and transient ringing / frequency sensitivity.
3. Verify the suppression of 50 Hz interference and preservation of the desired signal.

### Step 10: Complete the Experiment

1. Click **Stop** or **Reset Experiment** once all trials are recorded.
2. Review your observation table (optionally export it as CSV) and inspect the **Experimental Conclusion** summary.
3. Answer the post-test questions in `posttest.json` and draw conclusions from the experimental data.

### Expected Outcome

The experiment demonstrates the real-time design and implementation of a second-order digital IIR notch filter for suppressing 50 Hz power-line interference. Students observe time-domain waveforms, FFT spectra, Z-plane pole-zero geometry, frequency response curves, and quantitative SNR improvements across varying filter parameters.
