# Quiz reel voiceover: Tareq

AI-generated voice (VoiceTut-TTS, speaker `Tareq`). Voiceover only, never for Quran recitation. No Quran text in the script.

## Licence: not cleared for paid ads

- VoiceTut-TTS code and model card: Apache-2.0.
- It is fine-tuned from OmniVoice. OmniVoice's code is Apache-2.0, but its model card says the pre-trained weights are **CC-BY-NC** (non-commercial) because of their training data.
- Neither repo documents who "Tareq" is or what the speaker agreed to.
- Get written permission, or use another voice, before any paid or commercial use.

## Final text, as sent to the model

1. كام سِّورة في القرآن؟ مَعَااك تَلات سَواني!
2. ده «اِخْتِبِر مَعْلُومَاتَك» في طَيْبَة. اِخْتَار إِجَابْتَك وأَكِّدْهَا، ولو صَحّ، كَمِّل على اللي بَعْدُه.
3. أَلْف سؤال، وكُلّ ما تِكَمِّل بِيِصْعَبُوا. وغَلْطَة وَاحْدَة تِرَجَّعَك لِأَوِّل سؤال!
4. وتِقْدَر كمان تِلْعَب مع أَصْحَابَك وأَهْلَك. اِعْمِل غُرْفَة واِبْعَت لُهُم الرابط، وكُلّ واحد يِجَاوِب من مُوبَايْلُه في نَفْس الوقت. ويا تَرَى مِين هَيِطْلَع الأَوِّل؟
5. التطبيق مجّاني، ومن غير إعلانات. نَزِّل طَيْبَة دلوقتي!

The wording is the approved script. Spellings such as «سِّورة», «مَعَااك» and «سَواني» only steer the pronunciation; don't use them as captions.

## Lengths

| Line | Slot | Slot length | Audio | Spare | Speed | Seed |
|---|---|---|---|---|---|---|
| 1 | 0:00.0–0:02.8 | 2.8 s | 2.53 s | 0.27 s | 1.0 | 4 |
| 2 | 0:03.0–0:08.2 | 5.2 s | 4.79 s | 0.41 s | 1.06 | 4 |
| 3 | 0:08.6–0:12.7 | 4.1 s | 3.78 s | 0.32 s | 1.0 | 3 |
| 4 | 0:13.0–0:23.9 | 10.9 s | 8.85 s | 2.05 s | 1.0 | 2 |
| 5 | 0:24.2–0:27.5 | 3.3 s | 3.02 s | 0.28 s | 1.06 | 4 |

## Settings

- VoiceTut-TTS 0.2.0, GitHub main `44cba00`; model revision `b36bdf4`; OmniVoice `e3c7218`.
- CPU, bfloat16, `num_step=32`, `guidance_scale=2.0`, other parameters at their defaults.
- The lexicon option was removed from main (commit `14bdcea`), so the marked spellings above went in directly.
- Post: silence trimmed at the edges only, 24 kHz resampled to 48 kHz, each line at -16 LUFS, peaks limited to -1.5 dBFS. Full track: 27.6 s, mono, 16-bit, -16.1 LUFS.

## Checks and doubtful words

Takes: 19 of line 1 (plus one control), 7 each of lines 2 and 3, 4 of line 4, 8 of line 5. Each was transcribed with Whisper large-v3 and an Egyptian fine-tune of Whisper turbo, without showing them the script. Nobody has listened to the audio yet.

- **سورة (line 1), most doubtful.** Most takes were heard as «صورة». In the chosen take both recognisers wrote «سورة», but on the trimmed file one of them went back to «صورة».
- **كام and معاك (line 1).** Written as «كم» and «معك», so the long «ا» may be short.
- **بيصعبوا (line 3).** Written as «بيصعبه» in most takes; in Egyptian the two sound almost the same.
- **طيبة (lines 2 and 5).** Transcribed correctly every time, but a transcript can't show طَيبة against طِيبة. A phoneme model heard "ay" in both chosen takes.
- **دلوقتي (line 5).** Transcribed correctly. Check that the ق is a glottal stop, not a فصحى ق.
- Lines 2, 4 and 5 matched the script word for word in both recognisers.
