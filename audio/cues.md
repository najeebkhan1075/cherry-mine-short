# Cherry Mine Fire - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,196,540 samples = 66.595 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.9 LU, max momentary -8.3 LUFS, max short-term -11.3 LUFS
- Stems: voice -13.4 LUFS, music -24.2 LUFS, sfx -33.1 LUFS (voice gain +7.35 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 5.83 dB, active (>0.1 dB) on 19.91 % of samples, >0.5 dB on 10.36 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.2 LUFS
  Loudness range:
    LRA:         2.9 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.7 LUFS
    LRA high:  -12.8 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-3.94 | -11.0 | -20.6 | -35.8 | -20.5 | 9.5 | 8.3 | 2.7 |
| setting | 3.94-15.54 | -12.9 | -23.4 | -30.1 | -22.8 | 9.9 | 8.0 | 3.0 |
| action | 15.54-32.15 | -13.5 | -23.5 | -35.2 | -23.2 | 9.7 | 8.9 | 3.3 |
| burst (dropout) | 32.15-36.57 | -12.8 | -29.7 | -31.4 | -27.8 | 15.0 | 14.8 | 10.5 |
| return | 36.57-41.31 | -12.6 | - | -38.4 | -38.4 | 25.8 | 27.6 | 14.9 |
| bowl | 41.31-58.65 | -14.2 | -26.1 | -29.2 | -25.8 | 11.6 | 10.9 | 5.3 |
| consequence | 58.65-62.68 | -14.5 | -25.0 | -41.4 | -24.9 | 10.4 | 9.7 | 4.3 |
| callback | 62.68-66.59 | -16.2 | -27.5 | -37.1 | -27.1 | 10.9 | 10.7 | 6.7 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.4, setting -9.0, action -11.7, return +0.0, bowl -10.6, consequence -11.3, callback -13.3, dropout -11.7.

Rides (music only, dB): 3.55-4.05 s -3.0, 51.20-51.65 s -4.0, 64.90-65.40 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'walked out of a mine' |
| 4.45 | 134 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under three coal seams, two shafts |
| 12.45 | 374 | action march: torches, hay fire, alarm, cage trips (theme repeats) |
| 13.30 | 399 | action: snare roll into the dead stop on the stated loss |
| 14.25 | 428 | DEAD STOP at 259 lost - music silent through loss and sealing, respectful |
| 18.70 | 561 | warm pad under fire/rescue, returning after dropout for barricade hope |
| 43.00 | 1290 | analogy: music-box theme A1 over the sealing-a-jar analogy |
| 46.75 | 1402 | waiting/searching: march returns, 6 whistlers, theme A1-A4 |
| 51.69 | 1551 | DEAD STOP on hope grew thinner - held breath below |
| 53.90 | 1617 | eighth day: warm pad returns, twenty-one met rescuers |
| 60.85 | 1826 | callback: laws and memorial, relaxed swung version, vibes, pizzicato, brushes |
| 65.15 | 1955 | final Bb chord on never forgotten, rings out to the end |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.4 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | mine-yard air: breeze, birds (hook-setting-fire-rescue) | -29 | -29.0 | -42.4 | +0.00 |
| 2 | 1.090 | 32.7 | bell_knock | cage clank as it rises into daylight (hook) | -8 | -14.0 | -27.4 | +0.00 |
| 3 | 3.940 | 118.2 | family_murmur | mine-town murmur at Cherry, Illinois | -10 | -16.0 | -29.6 | +0.00 |
| 4 | 8.640 | 259.2 | warning_clank | shaft cage clank + chain rattle | -7 | -13.0 | -26.4 | +0.00 |
| 5 | 19.140 | 574.2 | doors_smash | hay catches fire: whoosh of flame (no voices) | -5 | -11.0 | -24.4 | +0.00 |
| 6 | 25.570 | 767.1 | exploded_hit | rescue cage trips: cable clink + soft thud | -6 | -12.0 | -25.4 | +0.00 |
| 7 | 31.898 | 956.9 | impact_boom | seventh cage too late: soft thud, then quiet | -12 | -18.0 | -31.4 | +0.00 |
| 8 | 32.150 | 964.5 | amb_blast (bed, integrated) | low rumble bed under the stated loss and sealing (gentle, respectful) | -18 | -18.0 | -31.4 | +0.00 |
| 9 | 36.570 | 1097.1 | amb_farm2 (bed, integrated) | warm air returns (barricade-jar-waiting-daylight-memorial) | -30 | -30.0 | -43.4 | +0.00 |
| 10 | 36.572 | 1097.2 | release_clank | barricade timbers settled: soft thud + wood | -10 | -16.0 | -29.4 | +0.00 |
| 11 | 41.310 | 1239.3 | squeeze_creak | jar seal creak | -9 | -15.0 | -28.4 | +0.00 |
| 12 | 42.101 | 1263.0 | cat_bell | jar lid clink (gentle) | -16 | -22.0 | -35.4 | +0.20 |
| 13 | 42.101 | 1263.0 | hands_strain | lid seals: soft whoosh + seal creak | -10 | -16.0 | -29.4 | +0.00 |
| 14 | 51.637 | 1549.1 | house_wreck | hope thinner: strain whoosh + soft thud (gentle) | -5 | -11.0 | -24.4 | +0.00 |
| 15 | 52.250 | 1567.5 | fall_whistle | rescue party meets them: tunnel whoosh | -6 | -12.0 | -25.4 | +0.00 |
| 16 | 55.185 | 1655.6 | empty_pop | rescue party met: soft pop + relief | -5 | -11.0 | -24.4 | +0.00 |
| 17 | 55.440 | 1663.2 | chickens_gone | daylight quiet murmur, families | -13 | -19.0 | -32.7 | +0.00 |
| 18 | 56.361 | 1690.8 | empty_swell | daylight swell as men emerge | -10 | -16.0 | -29.4 | +0.00 |
| 19 | 58.650 | 1759.5 | survived_clank | mine laws: quiet brass clanks | -11 | -17.0 | -30.4 | +0.00 |
| 20 | 62.680 | 1880.4 | crater_steps | quiet steps at the memorial | -16 | -22.0 | -35.4 | +0.00 |
| 21 | 63.480 | 1904.4 | theatre_step | quiet memorial step 2/3 | -16 | -22.0 | -35.4 | +0.20 |
| 22 | 64.280 | 1928.4 | theatre_step | quiet memorial step 3/3 | -16 | -22.0 | -35.4 | +0.00 |
| 23 | 65.695 | 1970.8 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.4 | +0.30 |
