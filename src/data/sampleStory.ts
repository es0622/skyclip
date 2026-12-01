import type { ExpressionItem, SceneConfig, StoryboardBeat, VisualStyle } from '../types/skyclip';

export const STYLE_OPTIONS: Array<{
  id: VisualStyle;
  label: string;
  koreanLabel: string;
  description: string;
  previewImage: string;
}> = [
  {
    id: '2d_animation',
    label: '2D Animation',
    koreanLabel: '2D 애니메이션',
    description: 'Clean cel-shaded outlines, expressive faces, soft sunlit colors',
    previewImage: '/src/assets/images/style_2d_animation_1795580546942.jpg',
  },
  {
    id: 'clay',
    label: 'Clay',
    koreanLabel: '클레이 스톱모션',
    description: 'Warm sculpted clay textures with tactile stop-motion rhythm',
    previewImage: '/src/assets/images/style_clay_1795580546912.jpg',
  },
  {
    id: 'watercolor',
    label: 'Watercolor',
    koreanLabel: '수채화 일러스트',
    description: 'Delicate ink lines with soft cotton-paper watercolor washes',
    previewImage: '/src/assets/images/style_watercolor_1795580547503.jpg',
  },
  {
    id: 'live_action',
    label: 'Live-Action Style',
    koreanLabel: '실사 영화 스타일',
    description: '35mm indie film framing, gentle depth of field, warm sunlight',
    previewImage: '/src/assets/images/style_live_action_1795580547903.jpg',
  },
];

export const SAMPLE_EXPRESSIONS: ExpressionItem[] = [
  {
    id: 'exp-1',
    expression: 'look like',
    koreanMeaning: '~처럼 보이다',
    movie: '미나리',
  },
  {
    id: 'exp-2',
    expression: 'jerk',
    koreanMeaning: '무례하고 재수 없는 사람',
    movie: '인사이드 아웃',
  },
  {
    id: 'exp-4',
    expression: 'feel suffocated',
    koreanMeaning: '숨이 막히고 갑갑하다',
    movie: '미나리',
  },
  {
    id: 'exp-5',
    expression: 'surreal',
    koreanMeaning: '초현실적인 / 믿기지 않는',
    movie: '노팅힐',
  },
  {
    id: 'exp-6',
    expression: 'freak out',
    koreanMeaning: '기겁하다 / 흥분해서 날뛰다',
    movie: '인사이드 아웃',
  },
  {
    id: 'exp-7',
    expression: "I'm mortified",
    koreanMeaning: '너무 창피해서 쥐구멍에 숨고 싶다',
    movie: '인사이드 아웃',
  },
];

export const SAMPLE_SCENE_CONFIG: SceneConfig = {
  place: '동네 작은 카페 카운터, 홀 소파, 창고 구석, 그리고 매장 출입문',
  situation:
    '카페 알바생 하늘이 까다로운 손님과 잔소리 많은 사장님 사이에서 지쳐가던 중, 창고에서 긁은 복권에 당첨된 줄 알고 당당하게 사직을 선언했다가 날짜를 잘못 본 걸 깨닫는다.',
  style: '2d_animation',
  scriptAuthor: 'eunsoo lee',
  characters: [
    {
      id: 'char-haneul',
      name: 'Haneul',
      role: 'Part-time barista (Korean university student)',
      outfitDescription: 'Soft sky-blue shirt, cream canvas apron, dark bob hair',
      shirtColor: '#8FBCE6',
      apronColor: '#F5EFE6',
      hairColor: '#2B303A',
      skinTone: '#F7D9C4',
      hairStyle: 'bob',
      glasses: false,
      voiceName: 'Kore',
    },
    {
      id: 'char-customer',
      name: 'Customer',
      role: 'Impatient café customer',
      outfitDescription: 'Slate charcoal coat, silver-rim glasses',
      shirtColor: '#4A5568',
      hairColor: '#3E352F',
      skinTone: '#F2CCB4',
      hairStyle: 'short',
      glasses: true,
      voiceName: 'Fenrir',
    },
    {
      id: 'char-manager',
      name: 'Manager',
      role: 'Demanding café owner',
      outfitDescription: 'Sage olive knit sweater, parted hair',
      shirtColor: '#6B7F6E',
      hairColor: '#292730',
      skinTone: '#F0C9B2',
      hairStyle: 'parted',
      glasses: false,
      voiceName: 'Charon',
    },
  ],
};

export const SAMPLE_STORYBOARD: StoryboardBeat[] = [
  {
    id: 'beat-1',
    beatNumber: 1,
    label: 'Hook',
    startSec: 0,
    endSec: 7,
    sceneDescription:
      "카페 카운터. 손님이 라떼를 한 모금 마시더니 컵을 '탁' 내려놓는다. 손가락으로 하늘을 가리키며 다시 만들라고 한다. 하늘은 웃으며 컵을 받지만 속으로 중얼거린다.",
    usedExpressions: ['look like', 'jerk'],
    sourceMovies: ['미나리', '인사이드 아웃'],
    lines: [
      {
        id: 'b1-l1',
        speaker: 'Customer',
        text: 'This latte looks like dishwater. Remake it. Now. Are you even listening?',
        koreanText: '이 라떼가 설거지물 같잖아. 다시 만들어. 지금. 내 말 듣고 있어?',
        emotionStyle: 'Impatient, annoyed, sharp customer tone',
      },
      {
        id: 'b1-l2',
        speaker: 'Haneul',
        text: 'Of course, sir...',
        koreanText: '그럼요, 손님...',
        emotionStyle: 'Polite forced customer-service smile',
      },
      {
        id: 'b1-l3',
        speaker: 'Haneul',
        stageDirection: 'to herself',
        text: 'What a jerk...',
        koreanText: '진짜 재수 없네...',
        emotionStyle: 'Quiet annoyed whisper under her breath',
      },
    ],
    choreography: {
      setting: 'cafe_counter',
      camera: 'slow_push',
      prop: 'latte_cup',
      ambientColor: '#E9F1F7',
      characterCues: [
        { name: 'Customer', xPercent: 32, facing: 'right', pose: 'pointing_angry', mood: 'annoyed' },
        { name: 'Haneul', xPercent: 68, facing: 'left', pose: 'holding_cup', mood: 'forced_smile' },
      ],
    },
  },
  {
    id: 'beat-2',
    beatNumber: 2,
    label: 'Problem',
    startSec: 7,
    endSec: 15,
    sceneDescription:
      '사장님이 소파에 앉아 휴대폰을 보며 손짓으로 하늘을 부른다. 하늘의 양손에는 걸레와 쓰레기봉투가 들려 있다. 사장님이 나간 뒤 하늘이 앞치마를 움켜쥐고 한숨을 쉰다.',
    usedExpressions: ['feel suffocated'],
    sourceMovies: ['미나리'],
    lines: [
      {
        id: 'b2-l1',
        speaker: 'Manager',
        text: 'Mop the floor, clean the restroom, and smile more. Oh, and no break today.',
        koreanText: '바닥 닦고 화장실 청소하고, 좀 더 웃어. 아, 오늘 쉬는 시간 없어.',
        emotionStyle: 'Casual, dismissive, bossy manager tone',
      },
      {
        id: 'b2-l2',
        speaker: 'Haneul',
        stageDirection: 'sighing',
        text: 'I feel suffocated.',
        koreanText: '진짜 숨 막혀 죽겠네.',
        emotionStyle: 'Exhausted sigh, drained young barista',
      },
    ],
    choreography: {
      setting: 'cafe_sofa',
      camera: 'pan_right',
      prop: 'mop_bucket',
      ambientColor: '#EAECEF',
      characterCues: [
        { name: 'Manager', xPercent: 30, facing: 'right', pose: 'sitting_couch', mood: 'smug' },
        { name: 'Haneul', xPercent: 70, facing: 'left', pose: 'holding_mop', mood: 'exhausted' },
      ],
    },
  },
  {
    id: 'beat-3',
    beatNumber: 3,
    label: 'Turn',
    startSec: 15,
    endSec: 23,
    sceneDescription:
      '창고 구석에서 하늘이 무심하게 복권을 긁다가 멈춘다. 번호를 두 번 확인하더니 입을 틀어막고 제자리에서 펄쩍 뛴다.',
    usedExpressions: ['surreal', 'freak out'],
    sourceMovies: ['노팅힐', '인사이드 아웃'],
    lines: [
      {
        id: 'b3-l1',
        speaker: 'Haneul',
        text: "Wait... I actually won?! This feels surreal. I'm freaking out",
        koreanText: '잠깐... 나 진짜 당첨된 거야?! 꿈만 같아. 미치겠네!',
        emotionStyle: 'Gasping disbelief turning into ecstatic excitement',
      },
    ],
    choreography: {
      setting: 'back_storage',
      camera: 'dramatic_zoom',
      prop: 'lottery_ticket',
      ambientColor: '#F5EFE2',
      characterCues: [
        { name: 'Haneul', xPercent: 50, facing: 'right', pose: 'jumping_joy', mood: 'ecstatic' },
      ],
    },
  },
  {
    id: 'beat-4',
    beatNumber: 4,
    label: 'Close',
    startSec: 23,
    endSec: 30,
    sceneDescription:
      '하늘이 당당하게 걸어 나와 앞치마를 풀어 사장님께 던진다. 문 앞까지 가다가 손에 든 복권을 무심코 다시 본다. 날짜를 확인한 순간 표정이 굳는다. 천천히 돌아서서 바닥에 떨어진 앞치마를 주워 다시 입는다. 사장님은 어이없다는 표정으로 쳐다본다.',
    usedExpressions: ["I'm mortified"],
    sourceMovies: ['인사이드 아웃'],
    lines: [
      {
        id: 'b4-l1',
        speaker: 'Haneul',
        stageDirection: 'to the manager',
        text: 'I quit!',
        koreanText: '저 그만둡니다!',
        emotionStyle: 'Bold, triumphant, confident declaration, fast pace, quick delivery',
        speed: 1.15,
      },
      {
        id: 'b4-l2',
        speaker: 'Haneul',
        stageDirection: 'looking at the ticket',
        text: "...Wait. This is last week's ticket.",
        koreanText: '...잠깐만. 이거 저번 주 복권이잖아.',
        emotionStyle: 'Sudden quiet freeze, stunned realization, fast pace, quick delivery',
        speed: 1.15,
      },
      {
        id: 'b4-l3',
        speaker: 'Haneul',
        stageDirection: 'quietly',
        text: "I'm mortified... I'll get back to work.",
        koreanText: '창피해 죽겠네... 다시 일할게요.',
        emotionStyle: 'Tiny embarrassed mumble, meekly apologetic, fast pace, quick delivery',
        speed: 1.15,
      },
    ],
    choreography: {
      setting: 'cafe_exit',
      camera: 'pull_back',
      prop: 'apron_drop',
      ambientColor: '#EBF0F7',
      characterCues: [
        { name: 'Manager', xPercent: 28, facing: 'right', pose: 'standing_calm', mood: 'annoyed' },
        { name: 'Haneul', xPercent: 68, facing: 'left', pose: 'frozen_shock', mood: 'mortified' },
      ],
    },
  },
];
