# 观天译历 · Translating the Sky

A browser-based educational game about astronomy and technological exchange between Islamic and Chinese knowledge traditions in the early Ming period.

## Play

Play [in Chinese](https://gezishen81-byte.github.io/translating-the-sky/) or [in English](https://gezishen81-byte.github.io/translating-the-sky/index.en.html). The cover and pause menu include a language switch. Both languages share browser progress on the same origin.

Open `index.html` (Chinese) or `index.en.html` (English) in a current Chrome or Edge browser, or serve this directory with `python -m http.server 8000`. No API key, account, paid service, or build step is required. English dialogue, tasks, books and endings are bundled locally; there is no live translation dependency. The original compatibility view remains Chinese.

On phones, turn on auto-rotate and hold the device in landscape. Portrait orientation displays a rotation prompt and releases held movement. Drag the scene to look around, use the arrow buttons to walk, and tap interaction buttons. A touch menu is available. The browser is not forced into fullscreen or an unsupported orientation lock.

For GitHub Pages: Settings → Pages → Deploy from a branch → main → /(root). The published project URL is shown by GitHub after deployment. Do not treat an unverified URL as already live.

## Concept and historical case

Islamic astronomical tables and solar methods transmitted during the Yuan and early Ming were translated and adapted to Chinese computational conventions. Players take the role of a recorder, compare source materials, recover omitted starting-point conventions, convert inputs, and check a prediction against a simulated observation.

The narrative connects translation in 1382, officials studying Huihui methods from 1385 and returning around 1388, and Yuan Tong's 1396 work *Weidu taiyang tongjing*. Mashayihei, the astronomical official Zhang Fu (not the Duke of Ying), and Yuan Tong represent transmission, active learning, and local adaptation.

## Controls

- Start with the character dialogue; follow the task shown in the interface.
- Mouse: look around; WASD: walk; Shift: run; F: interact; V: dialogue; Tab: task book; T: day/night.
- In the instrument: H points near the target; mouse/arrow keys adjust the sight; right-click records; I changes instrument view.
- Esc first leaves an interaction, or opens the menu when exploring. Browser pointer-lock restrictions may require clicking once to recapture the mouse.
- Open “查看成员” in dialogue and select a person to view the full character illustration and biography.
- Progress is stored locally in the browser. File, localhost and hosted versions have separate browser storage.

## Historical and visual boundaries

The meetings, dialogue, omitted headings, numerical exercises and court reward are teaching dramatizations. They do not establish direct teaching relationships between particular historical figures. The 90-day offset, solar tables and shadow measurements are synthetic examples, not a reconstruction of Yuan Tong's complete algorithm. The rendered sky uses the modern dates stated on screen. The instrument is a simplified interpretation, not a museum-grade reconstruction. Changing an epoch alone is not evidence of improved accuracy.

AI-generated character illustrations based on historical roles, not authentic historical portraits.

## Development

Original project developed through iterative story design, interaction implementation, visual revision and testing, with Codex assisting code and AI image generation assisting artwork. The runtime uses HTML, CSS and JavaScript with local assets. It does not call an AI service during play.

Windows launcher: run `./build-app.ps1` in Windows PowerShell with the .NET Framework C# compiler installed. It builds `观天译历.exe` and embeds the public game assets. A locally installed Edge or Chrome is required.

## Public edition

The third-party guitar recording used in the private classroom build is not included. Music controls are omitted in this public edition; gameplay, character art and generated feedback tones are retained. PPTs, personal presentation scripts, recorded videos with that music and local binary builds are not published in this source repository.

## Sources

1. Shi, Yunli (2012). *Islamic Astronomy in the Service of Yuan and Ming Monarchs*, pp. 29–40. https://harg.kasi.re.kr/pro_plus/down/201205/201205_029-040.pdf
2. 石云里、魏弢 (2009). 元统《纬度太阳通径》的发现——兼论贝琳《回回历法》的原刻本. 中国科技史杂志 30(1), 31–45. https://zgks.cbpt.cnki.net/portal/journal/portal/client/paper/fe5f43c2f702fe9d65f44156d57999b2
3. van Dalen & Yano (1998). *Islamic Astronomy in China: Two New Sources for the Huihui Li*. https://doi.org/10.1017/S1539299600018499
4. 《明史》卷三十七： https://zh.wikisource.org/wiki/明史/卷37
5. 中国国家博物馆，简仪模型： https://www.chnmuseum.cn/zp/zpml/kgfjp/202111/t20211116_252346.shtml

## License and third-party data

Original project code is released under the MIT License. Project-generated artwork is made available under the same terms to the extent the contributor holds rights. Third-party catalogue data and external references are not relicensed by this project; see `THIRD_PARTY_NOTICES.md`.

