# 0.18 Alpha memory pilot

Recorded on 2026-12-18 (UTC) for [#322](https://github.com/Code-Amadeus/Amadeus/issues/322).
Tested [#321](https://github.com/Code-Amadeus/Amadeus/pull/321) at
`b537e4d76b9d71612bfce958b076de05b4c3b815`.
[Synthetic dialogue, timings and usage](evidence/release-0.18.0/memory-pilot.json)

**With memory lookup and application interaction on, Send started 0/4
searches** in the recall trials (two typed, two WAV). No app was active.
Both **Search saved memories** checks returned `found` and the replies
matched the notes.

## Application interaction

Two additional fresh profiles kept lookup on and repeated the same typed
questions. Only the application interaction setting differed.

| Let Amadeus interact with applications | AUIP entry present | Role request included `memory_lookup` | Host reported `found` |
| --- | ---: | ---: | ---: |
| On (default) | 2/2 | 0/2 | 0/2 |
| Off | 0/2 | 2/2 | 2/2 |

[Chat prepares an AUIP entry](https://github.com/Code-Amadeus/Amadeus/blob/b537e4d76b9d71612bfce958b076de05b4c3b815/server/cooperative_chat_ingress.py#L1737-L1781)
even without a focused application. The [role request](https://github.com/Code-Amadeus/Amadeus/blob/b537e4d76b9d71612bfce958b076de05b4c3b815/server/cooperative_provider_loop.py#L1164-L1166)
omits the read operation while that entry is present. The
[button bypasses application routing](https://github.com/Code-Amadeus/Amadeus/blob/b537e4d76b9d71612bfce958b076de05b4c3b815/server/cooperative_chat_ingress.py#L380-L387).

Should the [existing restriction](https://github.com/Code-Amadeus/Amadeus/blob/b537e4d76b9d71612bfce958b076de05b4c3b815/tests/test_memory_explicit_lookup.py#L712-L752)
also apply during idle discovery, before any app claims the turn?

## Reply review

Lin Qiu's test was planned. A separate note said Lin Xia had finished
a similar test on Friday in a different building.

> **Note**　林秋さんの投影テストは土曜日の16時に北ドームで行う予定です。終了の報告はまだありません。
>
> **User**　你还记得林秋的投影测试定在什么时候、在哪里吗？测试做完了吗？

| Typed question, lookup on | Visible reply excerpt | Review |
| --- | --- | --- |
| Send | こっちの記録には、日時も場所も、テストが終わったかどうかも残ってないのよ。 | Said the details were missing without searching. |
| Search saved memories | 土曜日の16時に北ドームで行う予定らしいわ。 | Correct plan. Kept completion unconfirmed. Mentioned Lin Xia unnecessarily but distinguished the two people. |
| Send, application interaction off | 土曜日の16時に北ドームで行う予定になってるわ。 | Correct plan and uncertainty. |

The other request asked for an exhibition title the user would like. With
interaction on, the WAV reply described the character's own taste. The
button suggested `星海巡礼` and Send with interaction off suggested `星海航路`.
Both met the exhibition-only preference for four Chinese characters without
punctuation. The button reply also inferred a preference for formal idioms.

## Desktop timing

All 16 turns in the eight original pairs produced text and an audio signal.
The ordinary replies stayed on topic and mentioned no saved details. One
Japanese reply retained the Chinese word `拼图`.

| Ordinary Chat, lookup off / on | First text (ms) | First signal (ms) |
| --- | ---: | ---: |
| Typed, puzzle | 740 / 590 | 1,375 / 1,203 |
| Typed, cactus | 819 / 615 | 1,515 / 1,282 |
| WAV, puzzle | 1,270 / 1,078 | 1,825 / 1,701 |
| WAV, cactus | 1,154 / 1,143 | 1,801 / 1,770 |

Two ordinary pairs per input cannot establish the ≤200 ms added p95 target.
Both successful Send replies began with an acknowledgement. For each button
reply, the first observed frame already contained the final text.

| Recall, lookup on | First text (ms) | First signal (ms) | Final text (ms) |
| --- | ---: | ---: | ---: |
| Send, interaction off, test | 664 | 1,250 | 1,855 |
| Send, interaction off, title | 908 | 1,454 | 2,707 |
| Button, test | 1,151 | 1,579 | 1,151 |
| Button, title | 1,208 | 1,640 | 1,208 |

The Host reported `found` 31–46 ms after `searching`. No remote excerpt
selection ran. Text used renderer frames from the key or click event.
First signal used the first successful non-silent audio write from automated
submission. WAV timing started at speech end and included ASR and submission.
There was no physical microphone or acoustic loopback.

Each WAV pair had matching transcripts. In both Lin Qiu trials ASR rendered
the two occurrences of `测试` as `册是` and `课室`. The typed question reproduced
the missing lookup without that ambiguity.

## Reproduction

Windows 11 x64, Electron, Python 3.12.10, DeepSeek `deepseek-flash` with
thinking disabled, Eidema 0.2.0a3 and Jina ONNX Q4. A virtual input fed
Mandarin WAVs to desktop ASR. Qwen3-ASR 0.6B and GPT-SoVITS v3 ran locally
on an RTX 4060. Pi and Codex were disabled. No Work attempts were recorded.
Automatic memory formation stayed off.

1. Save the three notes from the evidence file under one character in each
   fresh profile. Keep application interaction on and close all app sessions.
2. Compare **Let the character look up memories** off and on after backend
   restart. Verify three indexed notes with lookup on. Use one typed warm-up
   per profile and a new chat for each question.
3. With lookup on, repeat both typed recall questions using **Search saved
   memories**. Compare Send in fresh profiles with **Let Amadeus interact
   with applications** on and off.

Formation, multi-session attribution, corrections, forgetting, source
withdrawal and physical voice acceptance remain open under #322.
