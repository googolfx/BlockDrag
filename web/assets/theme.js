/* 리소스 목록. 그래픽·사운드를 바꾸려면 이 폴더의 파일을 덮어쓰거나 아래 경로만 고치면 됩니다.
   - 이미지: svg, png, webp, jpg / 소리: wav, mp3, ogg
   - 경로는 index.html 기준. 파일이 없으면 이미지는 fallback 색으로, 소리는 무음으로 동작합니다. */
window.BD_THEME = {
  images: {
    background: 'assets/images/background.svg', // 화면 전체 배경 (세로형, 아래쪽 기준으로 맞춤)
    logo: 'assets/images/logo.svg',
    ground: 'assets/images/ground.svg',         // 판 아래 바닥 띠 (20:1)
    cageClosed: 'assets/images/cage_closed.svg', // 2x2칸 정사각형
    cageOpen: 'assets/images/cage_open.svg',
    firefly: 'assets/images/firefly.svg',       // 줄 지움·클리어 때 날아오르는 입자
    // 블록 한 칸짜리 정사각형. 테두리 없이 그리면 한 조각이 이어져 보입니다
    I: 'assets/images/block_I.svg', O: 'assets/images/block_O.svg', T: 'assets/images/block_T.svg',
    S: 'assets/images/block_S.svg', Z: 'assets/images/block_Z.svg', J: 'assets/images/block_J.svg',
    L: 'assets/images/block_L.svg',
  },
  colors: {
    // 블록 이미지가 없을 때의 색이자 위쪽 전체 보기 색
    fallback: { I: '#efe6cf', O: '#e8804f', T: '#86b45c', S: '#35a79c', Z: '#dc5b78', J: '#6d8cea', L: '#b98ae0', CAGE: '#a86f3f' },
    board: '#19143a', gridLine: 'rgba(255,255,255,.055)', outline: '#120e2c', held: '#ffd95e', popup: '#ffe9a3',
  },
  sounds: {
    grab: 'assets/sounds/grab.wav', slide: 'assets/sounds/slide.wav', rotate: 'assets/sounds/rotate.wav',
    blocked: 'assets/sounds/blocked.wav', land: 'assets/sounds/land.wav',
    clear1: 'assets/sounds/clear1.wav', clear2: 'assets/sounds/clear2.wav',
    clear3: 'assets/sounds/clear3.wav', clear4: 'assets/sounds/clear4.wav',
    chain: 'assets/sounds/chain.wav', win: 'assets/sounds/win.wav', stuck: 'assets/sounds/stuck.wav',
    button: 'assets/sounds/button.wav',
  },
  music: { title: 'assets/sounds/bgm_title.mp3', game: 'assets/sounds/bgm_game.mp3' },
  volume: { sound: 0.8, music: 0.35 },
};
