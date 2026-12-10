### Aim of the Experiment

To design, implement, and analyze a real-time second-order digital Infinite Impulse Response (IIR) notch filter for suppressing 50 Hz power-line interference from contaminated signals, and to study the impact of sampling frequency ($f_s$) and quality factor ($Q$) on notch bandwidth, frequency response, and signal preservation.

#### Specific Objectives

1. **Signal Contamination Modeling:** To generate clean desired signals (such as a 10 Hz sinusoid, multi-tone signal, or synthetic ECG waveform) and observe the distortion caused by additive 50 Hz power-line interference and random noise.
2. **Digital IIR Notch Filter Design:** To compute the second-order biquad IIR notch filter coefficients ($b_0, b_1, b_2, a_1, a_2$) and pole-zero locations from a specified notch frequency ($f_0$), sampling frequency ($f_s$), and quality factor ($Q$).
3. **Real-Time Time-Domain Filtering:** To apply the difference equation in real time and compare the noisy input waveform against the filtered output waveform.
4. **Frequency-Domain & Spectral Analysis:** To examine the filter magnitude and phase response $|H(e^{j\omega})|$ and compare the input and output FFT power spectra before and after filtering.
5. **Performance & Trade-Off Evaluation:** To quantitatively evaluate interference suppression (50 Hz attenuation in dB, Input/Output SNR, SNR improvement, and RMSE) across varying $Q$ values and sampling rates while respecting the Nyquist criterion ($f_s > 2 f_{\max}$).
