### Theory: Real-Time Digital Notch Filter Design for 50 Hz Power-Line Interference Removal

## 1. Introduction

Power-line interference is an unwanted electrical noise commonly present in biomedical, instrumentation, and electronic measurement signals. In countries such as India, the electrical power supply operates at a fundamental frequency of 50 Hz.

This interference can affect the accuracy of measured signals and reduce the quality of signal processing systems.

A digital notch filter is used to suppress a specific unwanted frequency while allowing other frequency components to pass with minimal attenuation.

## 2. What is 50 Hz Power-Line Interference?

Power-line interference is unwanted noise coupled into electronic circuits and measurement systems from nearby electrical equipment, power cables, and electromagnetic fields.

Its fundamental frequency is 50 Hz, although harmonics such as 100 Hz and 150 Hz may also be present.

The contaminated signal can be represented as:

\[
x[n] = s[n] + A\sin(2\pi f_0 n/f_s) + \eta[n]
\]

Where:

- \(x[n]\) = Noisy input signal
- \(s[n]\) = Desired signal
- \(A\) = Interference amplitude
- \(f_0\) = Interference frequency (50 Hz)
- \(f_s\) = Sampling frequency
- \(\eta[n]\) = Additional noise

## 3. What is a Digital Notch Filter?

A digital notch filter is a narrow band-stop filter designed to attenuate a particular frequency.

For this experiment, the target frequency is 50 Hz.

The filter suppresses the unwanted frequency component while preserving other useful frequency components as much as possible.

## 4. Working Principle of an IIR Notch Filter

An Infinite Impulse Response (IIR) notch filter uses poles and zeros in the Z-plane to create a narrow rejection band.

Its normalized transfer function can be represented in pole-zero form as:

\[
H(z)=b_0\frac{1-2\cos(\omega_0)z^{-1}+z^{-2}}
{1+a_1 z^{-1}+a_2 z^{-2}}
\]

Where:

- \(\omega_0=2\pi f_0/f_s\) is the normalized angular frequency (rad/sample).
- \(f_0\) is the notch frequency (50 Hz).
- \(f_s\) is the sampling frequency.
- \(b_0\) ensures unity passband gain (\(0\text{ dB}\)) at DC and Nyquist.
- \(r = \sqrt{a_2}\) is the pole radius inside the unit circle, which controls the notch bandwidth and selectivity.

The complex conjugate zeros are placed directly on the unit circle at angle \(\pm\omega_0\) (producing complete cancellation at \(f_0\)), while the complex conjugate poles are placed nearby inside the unit circle at radius \(r < 1\) to ensure Bounded-Input Bounded-Output (BIBO) stability and flatten the passband away from \(f_0\).

## 5. Important Filter Parameters

**Notch Frequency (f0):**

The frequency that needs to be removed. In this experiment, it is 50 Hz.

**Sampling Frequency (fs):**

The number of samples taken per second. It must be greater than twice the highest frequency being represented, according to the Nyquist sampling criterion.

**Quality Factor (Q):**

The quality factor determines the selectivity and bandwidth of the notch filter.

\[
Q=\frac{f_0}{BW}
\]

Where BW represents the approximate bandwidth of the notch filter.

A higher \(Q\) produces a narrower notch and better preservation of nearby signal frequencies, while a lower \(Q\) produces a wider notch. However, increasing \(Q\) moves the poles closer to the unit circle (\(r \to 1\)), which increases the filter's transient settling time and step-response ringing.

## 6. Digital IIR Notch Filter Design

A common second-order notch filter can be implemented using the following coefficients:

\[
\omega_0=\frac{2\pi f_0}{f_s}
\]

\[
\alpha=\frac{\sin(\omega_0)}{2Q}
\]

\[
b_0=\frac{1}{1+\alpha}
\]

\[
b_1=\frac{-2\cos(\omega_0)}{1+\alpha}
\]

\[
b_2=\frac{1}{1+\alpha}
\]

\[
a_1=\frac{-2\cos(\omega_0)}{1+\alpha}
\]

\[
a_2=\frac{1-\alpha}{1+\alpha}
\]

The resulting difference equation is:

\[
y[n]=b_0x[n]+b_1x[n-1]+b_2x[n-2]
-a_1y[n-1]-a_2y[n-2]
\]

Where x[n] is the input and y[n] is the filtered output.

## 7. Frequency Response

The frequency response describes how the filter affects different frequency components of an input signal.

At 50 Hz, the notch filter produces strong attenuation. Other frequencies outside the rejection band are allowed to pass.

The frequency response can be represented using a magnitude-versus-frequency graph (\(|H(e^{j\omega})|\) in dB) and a phase-versus-frequency graph (\(\angle H(e^{j\omega})\)).

## 8. Performance Analysis Metrics

To quantitatively evaluate the digital notch filter, the following metrics are used:

1. **50 Hz Spectral Attenuation (dB):** Reduction in magnitude of the 50 Hz spectral peak between the noisy input spectrum \(X(f_0)\) and filtered output spectrum \(Y(f_0)\):

\[
\text{Attenuation (dB)} = 20\log_{10}\left(\frac{|X(f_0)|}{|Y(f_0)|}\right)
\]

2. **Signal-to-Noise Ratio (SNR):** Ratio of desired clean signal power \(P_s\) to residual noise/interference power \(P_e\) (evaluated after filter transient settling):

\[
\text{SNR}_{\text{in}} = 10\log_{10}\left(\frac{\sum s^2[n]}{\sum (x[n]-s[n])^2}\right), \quad
\text{SNR}_{\text{out}} = 10\log_{10}\left(\frac{\sum s^2[n]}{\sum (y[n]-s[n])^2}\right)
\]

\[
\Delta\text{SNR} = \text{SNR}_{\text{out}} - \text{SNR}_{\text{in}}
\]

3. **Root Mean Square Error (RMSE):** Measures waveform fidelity between the filtered output \(y[n]\) and the reference clean signal \(s[n]\).

## 9. Expected Experimental Observations

During the simulation, students will observe:

1. A clean input signal.
2. Addition of 50 Hz power-line interference.
3. A noisy input waveform.
4. Application of the digital IIR notch filter.
5. A filtered output waveform.
6. Comparison of input and output frequency spectra.
7. The effect of changing the quality factor.

## 10. Applications

Digital notch filters are widely used in:

- Biomedical signal processing (ECG and EEG).
- Audio signal processing.
- Industrial measurement systems.
- Communication systems.
- Electronic instrumentation.

## 11. Conclusion

A digital IIR notch filter provides an effective method for suppressing unwanted 50 Hz power-line interference.

Through this experiment, students can understand digital filter design, frequency response, signal interference, and practical implementation of a notch filter.