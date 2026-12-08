# Cherry Mine Fire picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 66.595 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 3.94, 2: 8.64, 3: 12.25, 4: 15.54, 5: 19.41, 6: 21.82, 7: 23.99, 8: 25.57, 9: 28.26, 10: 29.97, 11: 32.15, 12: 34.42, 13: 36.57, 14: 39.22, 15: 41.31, 16: 45.18, 17: 48.19, 18: 50.36, 19: 52.25, 20: 55.44, 21: 58.65, 22: 62.68}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting, Cherry Illinois
SETTING_END = SENT[4]                    # hay-car fire sentence
HOOP = SENT[2]
SLIP = SENT[2]                           # eighteen routine dives
BURST = 36.572                           # Luckily, barricade built
BURST_SENT = 39.215                      # Unluckily
BLAST = SENT[8]                          # rescuers ride the cage
WALL = 51.637                            # hope grew thinner
GALLONS = 19.14                          # hay catches fire
WAVE = SENT[19]                          # eighth day, rescue party
TEA = 42.101                             # sealing a jar
WAKE = SENT[20]                          # climbed into daylight
SNAP = 31.898                            # seventh cage too late, soft thud then quiet
DIED2 = SENT[21]
LUCKILY = SENT[13]
UNLUCKY = SENT[14]
VAT = SENT[15]                           # jar analogy
HOOPS = SENT[15]
STRAIN = 42.101                          # jar lid seals
BALLOON = 56.361                         # into daylight
POP = 55.185                             # met a rescue party
AFTER = SENT[21]                         # Cherry changed America
CENTURY = SENT[22]
THEATRE = SENT[22]                       # memorial
STILL = SENT[22]
END = DUR

# music dropout: silent through the plainly stated loss (259) and
# the sealing, returning at Luckily / the barricade. Respectful.
QUAKE = 32.15                            # "259 men and boys were lost"
DROPOUT_START = QUAKE
RETURN = SENT[13]                        # Luckily, barricade
CRASH = SNAP
BOWL_ANALOGY = SENT[15]
LAKE = SENT[22]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
