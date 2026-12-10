"""合成稽核實戰遊戲的語音（Microsoft Edge 神經網路語音）。
用法（在專案根目錄）：
  node audit-game/tools/build-voice.js > audit-game/tools/voice-script.json
  python3 audit-game/tools/gen_voice.py
需要：pip install edge-tts；ffmpeg。只會重新合成有變動的句子（快取在 tools/.tts-cache）。
每個 mp3 含多句台詞，audio/manifest.js 記錄每句所在檔案與起訖秒數。
"""
import asyncio, hashlib, json, os, ssl, subprocess, sys, wave

import edge_tts
import edge_tts.communicate as C

if os.environ.get("TTS_CA_BUNDLE"):  # 經過企業代理時使用其 CA
    C._SSL_CTX = ssl.create_default_context(cafile=os.environ["TTS_CA_BUNDLE"])

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".tts-cache")
OUT = os.path.join(os.path.dirname(HERE), "audio")
RATE, GAP = 24000, 0.6


async def synth(v, text, sem):
    h = hashlib.sha1(json.dumps([v, text], ensure_ascii=False).encode()).hexdigest()[:16]
    path = os.path.join(CACHE, h + ".wav")
    if os.path.exists(path):
        return path
    async with sem:
        for attempt in range(7):
            try:
                mp3 = path[:-4] + ".mp3"
                await edge_tts.Communicate(text, v["voice"], pitch=v["pitch"], rate=v["rate"],
                                           proxy=os.environ.get("HTTPS_PROXY")).save(mp3)
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-ac", "1", "-ar", str(RATE),
                                "-sample_fmt", "s16", path], check=True)
                os.remove(mp3)
                return path
            except Exception as e:  # 服務端偶發中斷，重試
                print("retry", attempt, text[:16], str(e)[:60], file=sys.stderr, flush=True)
                await asyncio.sleep(min(30, 2 ** attempt))
    raise RuntimeError("TTS failed: " + text[:40])


async def main():
    os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    script = json.load(open(os.path.join(HERE, "voice-script.json"), encoding="utf-8"))
    sem = asyncio.Semaphore(5)
    files, keys, total = [], {}, 0.0
    gap = b"\x00\x00" * int(RATE * GAP)
    for gi, g in enumerate(script["groups"]):
        v = script["voices"][g["who"]]
        paths = await asyncio.gather(*[synth(v, it["speak"], sem) for it in g["items"]])
        frames, t = [], 0.0
        for it, p in zip(g["items"], paths):
            with wave.open(p) as w:
                data = w.readframes(w.getnframes())
            dur = len(data) / 2 / RATE
            keys[it["key"]] = [gi, round(t, 2), round(t + dur, 2)]
            frames += [data, gap]; t += dur + GAP
        wav = os.path.join(CACHE, "_all.wav")
        with wave.open(wav, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(b"".join(frames))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-codec:a", "libmp3lame", "-b:a", "32k",
                        "-ac", "1", "-ar", str(RATE), os.path.join(OUT, g["file"])], check=True)
        os.remove(wav)
        files.append(g["file"]); total += t
        print(f"[{gi + 1}/{len(script['groups'])}] {g['file']} {len(g['items'])} 句 {t:.0f} 秒", flush=True)
    with open(os.path.join(OUT, "manifest.js"), "w", encoding="utf-8") as f:
        f.write("/* 語音清單：由 tools/gen_voice.py 產生，請勿手動編修。keys：台詞代碼 → [檔案索引, 起, 訖（秒）] */\n")
        f.write("window.AUDIT_VOICE = " + json.dumps({"files": files, "keys": keys}, separators=(",", ":")) + ";\n")
    print(f"完成：{len(files)} 個檔案、{len(keys)} 句、共 {total / 60:.0f} 分鐘", flush=True)


asyncio.run(main())
