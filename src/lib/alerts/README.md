# src/lib/alerts

The alert that sounds when a rest between sets ends: a tone, vibration and a notification, each off until the user turns it on in settings. The choices are kept on the device.

- `restAlert.ts`: the pure rules for which alerts to give, from the saved preferences.
- `tone.ts`: makes the tone with an oscillator in the Web Audio API, so there is no audio file to ship. Browsers keep the audio context suspended until the user taps, which the code allows for.
- `browserAlert.ts`: connects those rules to the browser. It never asks for a permission itself; that happens only from the settings switch.

`restAlert.test.ts` and `tone.test.ts` are the tests.
