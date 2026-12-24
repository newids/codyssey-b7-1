"""무엇이 언제 들리는지 정한다. 장면 시작 시각은 scenes.js에서 읽고, 나머지는 그 장면 안의 시각이다."""

import json
import re
from dataclasses import dataclass
from pathlib import Path

SCENES = (Path(__file__).resolve().parent.parent / "scenes.js").read_text(encoding="utf-8")


def constant(name: str):
    return json.loads(re.search(rf"^const {name} = ([^;]+);", SCENES, re.M)[1])


DURATION, START, RESULT = constant("DURATION"), constant("START"), constant("RESULT")
FAILURE = START[4] + 13.4  # 4단계의 'AI 호출 실패' 장면
GATE = START[3] + 1.75  # 3단계의 고쳐 쓰기가 끝나는 시각 - 2초
ENDING = RESULT + 1.9
# 소리 파일이 이 시각표로 만들어졌는지 render.py가 확인한다
TIMELINE = json.dumps([DURATION, START, RESULT])


@dataclass(frozen=True)
class Line:
    start: float
    end: float  # 이 시각까지는 말이 끝나야 한다
    text: str


@dataclass(frozen=True)
class Effect:
    at: float
    name: str
    gain: float
    pan: float = 0


def narration() -> list[Line]:
    s = START
    words = [s[7] + 0.9 + i * 1.75 for i in range(4)]
    return [
        Line(2.0, 7.4, "질문 하나가 로그인을 지나, 에이아이를 거쳐, 디비에 남아, 답이 되기까지."),
        Line(s[0] + 0.5, s[1] - 0.1, "먼저 역할과 브랜치를 정합니다. 기능마다 브랜치를 만들고, 승인받아 병합합니다."),
        Line(s[1] + 0.4, s[2] - 0.1, "프로젝트 뼈대를 잡습니다. 비밀 키 파일은, 깃허브에 올라가지 않게 막습니다."),
        Line(s[2] + 0.4, s[3] - 0.1, "대화를 저장할 테이블입니다. 누가 언제 무엇을 물었는지, 실패까지 기록합니다."),
        Line(s[3] + 0.5, s[3] + 2.6, "버튼만 숨기면 될까요?"),
        Line(s[3] + 2.8, GATE + 3.8, "로그인 여부는 서버가 매번 확인합니다."),
        Line(GATE + 4.3, s[4] - 0.1, "로그인하면, 통과입니다."),
        Line(s[4] + 0.6, s[4] + 9.5, "질문이 들어오면 서버가 이전 대화를 찾고, 에이아이를 부르고, 답을 저장한 뒤 돌려줍니다."),
        Line(s[4] + 9.9, FAILURE, "앞선 대화도 함께 보내야, 문맥이 이어집니다."),
        Line(FAILURE + 0.4, s[5] - 0.1, "에이아이가 실패해도, 서버는 멈추지 않고 안내합니다."),
        Line(s[5] + 1.0, s[5] + 3.8, "답은 같은 화면에 바로 뜹니다."),
        Line(s[5] + 4.2, s[6] - 0.1, "이어서 물어봐도, 앞의 대화를 기억합니다."),
        Line(s[6] + 0.5, s[7] - 0.1, "테스트 열네 개가 모두 통과했습니다. 저장된 대화는 에스큐엘로 직접 확인합니다."),
        Line(words[0] - 0.3, words[1] - 0.05, "서버가 요청을 받고,"),
        Line(words[1], words[2] - 0.05, "답을 만들고,"),
        Line(words[2], words[3] - 0.05, "대화를 남기고,"),
        Line(words[3], s[8] + 0.2, "멈춰도, 다시 일어납니다."),
        Line(s[8] + 0.6, RESULT + 0.6, "요구사항 일곱 개 중 다섯 개는 참조 구현에서 확인했습니다. 남은 두 개는, 팀이 직접 채웁니다."),
        Line(ENDING + 0.2, DURATION - 0.3, "여기까지 확인했습니다. 이제, 팀의 차례입니다."),
    ]


def typing(start: float, letters: int, step: float, gain: float = 0.34) -> list[Effect]:
    return [Effect(start + (i + 1) * step, "key", gain, -0.3) for i in range(letters)]


def opening_effects() -> list[Effect]:
    return [
        *typing(0.5, 9, 4 / 30),
        *[Effect(t, "roll", 0.11) for t in (3.2, 4.15, 5.1)],
        Effect(5.35, "arrive", 0.07),
    ]


def stage_effects() -> list[Effect]:
    s = START
    p = s[4] + 2
    return [
        *[Effect(t - 0.1, "whoosh", 0.17) for t in s],
        # 0 팀 규칙: PR이 하나씩 병합된다
        *[Effect(s[0] + 2.5 + i * 0.35, "pop", 0.13, -0.3 + i * 0.3) for i in range(3)],
        Effect(s[0] + 4.1, "success", 0.08, 0.5),
        # 1 뼈대: .env가 막힌다
        *[Effect(s[1] + 0.95 + i * 0.1, "tick", 0.09, -0.4) for i in range(8)],
        Effect(s[1] + 1.9, "pop", 0.12, 0.4), Effect(s[1] + 3.2, "deny", 0.08, 0.4),
        # 2 DB
        *[Effect(s[2] + 1.3 + i * 0.09, "tick", 0.09, 0.4) for i in range(8)],
        *[Effect(s[2] + 3.6 + i * 0.12, "pop", 0.11, 0.4) for i in range(3)],
        # 3 로그인: 쓰고, 지우고, 고쳐 쓴다
        *typing(s[3] + 0.7, 11, 0.1, 0.26), *typing(s[3] + 2.4, 11, 0.05, 0.15), *typing(s[3] + 2.95, 12, 2 / 30, 0.26),
        Effect(GATE + 2, "deny", 0.11), Effect(GATE + 3.9, "success", 0.08, -0.4), Effect(GATE + 5.4, "arrive", 0.08, 0.4),
        # 4 처리 흐름
        Effect(s[4] + 1.1, "whoosh", 0.13), Effect(s[4] + 2.35, "pop", 0.14),
        *[Effect(p + t, "tick", 0.14, pan) for t, pan in ((1.9, 0), (2.6, 0.5), (4.1, 0.5), (5.7, 0.5))],
        Effect(p + 6.9, "arrive", 0.08, -0.5),
        *[Effect(s[4] + 10.2 + i * 0.35, "tick", 0.12, -0.3) for i in range(3)],
        Effect(FAILURE + 1.6, "deny", 0.12, 0.4), Effect(FAILURE + 3.1, "pop", 0.11, -0.3), Effect(FAILURE + 3.5, "success", 0.07, 0.2),
    ]


def later_effects() -> list[Effect]:
    s = START
    return [
        # 5 화면: 요소가 내려앉고, 질문을 보내고, 답이 온다
        *[Effect(s[5] + t, "thud", 0.12) for t in (1.3, 1.75, 2.2, 2.9)],
        *typing(s[5] + 4.6, 13, 1 / 14, 0.24), Effect(s[5] + 5.9, "pop", 0.14, 0.4), Effect(s[5] + 6.7, "arrive", 0.08, 0.2),
        # 6 테스트: 카드가 쌓인다
        *[Effect(s[6] + 1.5 + i * 0.4, f"stack{i}", 0.15, -0.35) for i in range(7)],
        Effect(s[6] + 4.3, "success", 0.08),
        # 7 배포
        *[Effect(s[7] + 0.75 + i * 1.75, "roll", 0.11, 0.3) for i in range(4)],
        Effect(s[7] + 6.6, "arrive", 0.07),
        # 8 점검표: 끝난 다섯 개만 밝은 소리
        *[Effect(s[8] + 1.3 + i * 0.2, f"check{i}", 0.06, -0.4 + i * 0.15) for i in range(5)],
        *[Effect(s[8] + t, "tick", 0.14, 0.3) for t in (2.3, 2.5)],
        Effect(s[8] + 4.6, "pop", 0.12, 0.2),
        Effect(RESULT, "whoosh_long", 0.28), Effect(ENDING, "finale", 0.09),
    ]


def effects() -> list[Effect]:
    return [*opening_effects(), *stage_effects(), *later_effects()]
