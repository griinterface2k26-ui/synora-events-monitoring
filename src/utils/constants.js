export const WINNER_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  PUBLISHED: 'PUBLISHED',
  REJECTED: 'REJECTED',
}

export const PRIZE_POSITIONS = [
  'First Prize',
  'Second Prize',
  'Third Prize',
  'Consolation Prize',
]

export const DEFAULT_PRIZE_CONFIG = ['First Prize', 'Second Prize', 'Third Prize']

export const EVENT_STATUS_OPTIONS = ['UPCOMING', 'LIVE', 'COMPLETED']

export const DEFAULT_SETTINGS = {
  eventTitle: 'Inter-College Meet 2026',
  collegeName: 'Department of Computer Science and Applications, The Gandhigram Rural Institute',
  eventDate: '2026-12-18',
  logoUrl: '',
  eventStatus: 'LIVE',
  liveRotationSeconds: 12,
  showSampleBadge: true,
}

export const OFFICIAL_EVENTS_CATALOG = [
  {
    eventId: 'evt-paper-presentation',
    eventName: 'Paper Presentation – TechVista',
    category: 'Technical',
    venue: 'VC Hall',
    description:
      'Participants present research papers on AI, IoT, Cybersecurity, Cloud Computing, and emerging technologies. Evaluated on technical content, originality, and presentation skills.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-paper-presentation-main',
        subEventName: 'Paper Presentation (TechVista)',
        venue: 'VC Hall',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-prompt-engineering',
    eventName: 'Prompt Engineering – PromptX',
    category: 'Technical',
    venue: 'II MCA Classroom',
    description:
      'AI-powered creation challenge across short video generation and AI website creation.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-promptx-level-1',
        subEventName: 'Level 1 – AI Video Creation',
        venue: 'II MCA Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: false,
        isActive: true,
      },
      {
        subEventId: 'sub-promptx-level-2',
        subEventName: 'Level 2 – AI Website Creation',
        venue: 'II MCA Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: false,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-debugging',
    eventName: 'Debugging – Bug Busters',
    category: 'Technical',
    venue: 'Lab II',
    description:
      'Participants identify and correct programming errors in C, C++, Java, or Python within the given time limit.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-debugging-main',
        subEventName: 'Debugging (Bug Busters)',
        venue: 'Lab II',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: false,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-hackathon',
    eventName: 'Hardware & Software Hackathon – QUBORA',
    category: 'Technical',
    venue: 'I B.Sc. CS Classroom',
    description:
      'Combined technical innovation event featuring Software-Only interactive prototyping and IoT-Based hardware prototype making.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-qubora-software',
        subEventName: 'Software-Only Category',
        venue: 'I B.Sc. CS Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-qubora-hardware',
        subEventName: 'IoT-Based Prototype Making',
        venue: 'I B.Sc. CS Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-quiz',
    eventName: 'Quiz – BrainByte',
    category: 'Technical',
    venue: 'II B.Sc.CS Classroom',
    description:
      'Two-level technical quiz covering programming, AI, cybersecurity, computer fundamentals, and visual clue connections.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-brainbyte-level-1',
        subEventName: 'Level 1 – Tech Quiz',
        venue: 'II B.Sc.CS Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-brainbyte-level-2',
        subEventName: 'Level 2 – ConnectIQ',
        venue: 'II B.Sc.CS Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-my-idea',
    eventName: 'My Idea – IdeaSpark',
    category: 'Technical / Innovation',
    venue: 'III B.Sc. CS Classroom',
    description:
      'Participants present innovative ideas addressing real-world problems evaluated on creativity, feasibility, and impact.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-ideaspark-main',
        subEventName: 'My Idea (IdeaSpark)',
        venue: 'III B.Sc. CS Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-technical-fun',
    eventName: 'Technical and Fun – Code & Chaos',
    category: 'Technical + Fun',
    venue: 'I MCA Classroom',
    description:
      'Gesture-based word explanation and tech dumb charades for teams.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-codechaos-level-1',
        subEventName: 'Level 1 – Riddle Raiders (Whisper Challenge)',
        venue: 'I MCA Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-codechaos-level-2',
        subEventName: 'Level 2 – Tech Dumb Charades',
        venue: 'I MCA Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-ewaste',
    eventName: 'E-Waste – ReTech Revolution',
    category: 'Non-Technical / Awareness',
    venue: 'Multi-Purpose Auditorium',
    description:
      'Creative products from safe, reusable electronic waste materials or innovative e-waste management solutions.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-retech-main',
        subEventName: 'E-Waste (ReTech Revolution)',
        venue: 'Multi-Purpose Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-as-you-like-it',
    eventName: 'As You Like It – Talent Fiesta',
    category: 'Non-Technical / Cultural',
    venue: 'Open Auditorium',
    description:
      'Individual talent showcase including singing, dancing, mimicry, storytelling, poetry, acting, or creative performances.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-talent-fiesta-main',
        subEventName: 'As You Like It (Talent Fiesta)',
        venue: 'Open Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: false,
        isActive: true,
      },
    ],
  },
]

