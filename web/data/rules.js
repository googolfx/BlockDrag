/* 게임 규칙 수치. 원작에서 확인되지 않은 값은 [추정]으로 표시했습니다 (docs/RULES.md 참고).
   width·towerLevels·visibleRows·push·rotateFragments 를 바꾸면
   node tools/gen-towers.js 와 node tools/gen-puzzles.js 로 스테이지를 다시 만들어야 합니다. */
(function (root) {
  const RULES = {
    width: 10,               // [추정] 타워 가로 칸 수
    visibleRows: 12,         // [추정] 직접 만질 수 있는 아래쪽 줄 수 (원작의 하단 터치 화면)
    push: true,              // 옆 블록을 함께 밀기. 밀 수 있는 범위는 [추정]
    rotateFragments: false,  // [추정] 줄이 지워져 쪼개진 조각도 회전할 수 있는가
    lineScore: [0, 100, 300, 500, 800], // [추정] 동시에 지운 줄 수별 기본 점수
    chainMultiplier: 2,      // [추정] 연쇄 1회마다 곱해지는 배수
    doubleTapMs: 380,
    towerLevels: [           // 4·5단계 회전 불가는 원작 확인. 높이와 블록 종류는 [추정]
      { height: 12, types: 'IOLJ',    rotate: true },
      { height: 16, types: 'IOLJT',   rotate: true },
      { height: 20, types: 'IOLJTSZ', rotate: true },
      { height: 16, types: 'IOLJT',   rotate: false },
      { height: 22, types: 'IOLJTSZ', rotate: false },
    ],
  };
  if (typeof module !== 'undefined') module.exports = RULES;
  root.BD_RULES = RULES;
})(typeof window !== 'undefined' ? window : globalThis);
