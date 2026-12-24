# codyssey-b7-1

웹 기반 AI 챗봇 서비스를 기획부터 배포까지 만드는 팀 프로젝트(Codyssey Term Project)입니다. 로그인한 사용자가 질문하면 FastAPI 서버가 AI API를 호출해 답하고, 대화를 SQLite에 저장하는 서비스를 목표로 합니다.

> **현재 상태:** 미션 문서와 시연 자료까지 준비됐습니다. 팀의 챗봇 앱 코드는 아직 없고, [가이드](docs/01_GUIDE.md)에 실행되는 참조 구현이 들어 있습니다.

## 구성

| 위치 | 내용 |
| --- | --- |
| [mission.md](mission.md) | 미션 요구사항 |
| [docs/01_GUIDE.md](docs/01_GUIDE.md) | 단계별 수행 가이드와 참조 구현 |
| [docs/02_LEARNING.md](docs/02_LEARNING.md) | 개념 학습 정리 |
| [docs/03_ANSWERS.md](docs/03_ANSWERS.md) | 동료 평가 답변서 |
| [demo/player](demo/player) | 참조 구현의 실제 실행 기록을 장면별로 보는 시연 재생기 |
| [demo/motion](demo/motion) | 수행 과정과 결과를 보여 주는 92초 모션 그래픽. 영상에는 한국어 나레이션, 음악, 효과음이 들어 있음 |

## 데모 실행

웹에서 바로 볼 수 있습니다: **[데모 첫 화면](https://newids.github.io/codyssey-b7-1/)**

- [시연 재생기](https://newids.github.io/codyssey-b7-1/player/)
- 영상 [walkthrough.mp4](https://newids.github.io/codyssey-b7-1/motion/walkthrough.mp4) (한국어 나레이션, 음악, 효과음)
- 영상 플레이어 [index.html](https://newids.github.io/codyssey-b7-1/motion/) (같은 화면을 소리 없이 재생, 스페이스바로 재생/일시 정지)

### 내 컴퓨터에서 보기

```bash
git clone https://github.com/newids/codyssey-b7-1.git
cd codyssey-b7-1
```

설치나 서버 없이 아래 파일을 브라우저로 열면 됩니다.

- 시연 재생기: `demo/player/index.html`
- 영상 플레이어: `demo/motion/index.html`

macOS에서는 터미널에서 바로 열 수 있습니다.

```bash
open demo/player/index.html
open demo/motion/index.html
```

## 데모 다시 만들기

내용을 고쳤을 때만 필요합니다. Python 3.13에서 확인했습니다.

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 시연 재생기

가이드의 참조 구현을 임시로 실행해 `demo/player/index.html`을 다시 만듭니다. AI 서버는 대역을 쓰므로 API 키와 비용이 들지 않습니다.

```bash
pip install fastapi==0.168.4 uvicorn==0.58.0 sqlalchemy==2.1.10 jinja2==3.1.6 \
  python-multipart==0.0.37 itsdangerous==2.2.0 bcrypt==5.1.0 python-dotenv==1.2.4 \
  anthropic==2.25.0 httpx2
python demo/player/record.py
```

팀이 만든 앱으로 기록하려면 `python demo/player/record.py --app-dir .`을 실행합니다.

### 모션 그래픽

[ffmpeg](https://ffmpeg.org)가 필요합니다. 시연 재생기의 기록을 읽어 `data.js`와 `walkthrough.mp4`를 다시 만듭니다.

```bash
pip install playwright
playwright install chromium
python demo/motion/render.py
```

mp4는 저장소에 올리지 않습니다. `main`에 푸시하면 [GitHub Actions](.github/workflows/pages.yml)가 영상을 녹화해 GitHub Pages에 배포하고, 화면이 바뀌지 않았으면 전에 녹화한 영상을 다시 씁니다.

### 영상의 소리

나레이션 문구와 소리가 나는 시각은 [cues.py](demo/motion/audio/cues.py)에 있습니다. 문구나 장면 시각을 고쳤으면 `soundtrack.m4a`를 다시 만들어 함께 커밋합니다. 처음 실행할 때 음성 모델(약 400MB)을 내려받습니다.

```bash
pip install numpy supertonic
python demo/motion/audio/build.py
```

나레이션은 사람이 아니라 음성 합성 AI [Supertonic 3](https://huggingface.co/Supertone/supertonic-3)의 목소리입니다. 음악과 효과음은 외부 음원 없이 코드로 합성했습니다.

## 챗봇 앱 실행

앱 코드를 추가한 뒤의 실행 방법과 환경 변수는 [가이드 1단계](docs/01_GUIDE.md#1단계-프로젝트-뼈대), 배포는 [7단계](docs/01_GUIDE.md#7단계-배포)를 따릅니다. API 키 같은 민감정보는 `.env`에만 두고 커밋하지 않습니다.
