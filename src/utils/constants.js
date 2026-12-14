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
  eventTitle: 'SYNORA 2026',
  collegeName: 'Department of Computer Science and Applications, The Gandhigram Rural Institute',
  eventDate: '2026-12-18',
  logoUrl: '',
  eventStatus: 'LIVE',
  liveRotationSeconds: 12,
  showSampleBadge: true,
}

export const OFFICIAL_EVENTS_CATALOG = [
  {
    eventId: 'evt-technical-fun',
    eventCode: '01',
    eventName: 'RJ CODER',
    category: 'Technical + Fun',
    venue: 'I MCA Classroom',
    inchargeName: 'REVATHI M',
    inchargeContact: '9942680966',
    description:
      'Team event (2 members per team) featuring Dumb Charades and gesture-based technical communication rounds.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-rj-coder-main',
        subEventName: 'RJ Coder',
        venue: 'I MCA Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-ewaste',
    eventCode: '02',
    eventName: 'RETECH REVOLUTION',
    category: 'Non-Technical / Awareness',
    venue: 'Multi-Purpose Auditorium',
    inchargeName: 'VIJAY PRADHAP S',
    inchargeContact: '9080441431',
    description:
      'E-waste model presentation (2 members per team; minimum 70% safe disconnected E-waste materials).',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-retech-revolution-main',
        subEventName: 'ReTech Revolution (E-Waste Model)',
        venue: 'Multi-Purpose Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-hackathon',
    eventCode: '03',
    eventName: 'TECHFUSION',
    category: 'Technical',
    venue: 'I B.Sc. CS Classroom',
    inchargeName: 'GURU PRAKASH A',
    inchargeContact: '6383820653',
    description:
      'Dual-track hackathon: Software Hackathon (up to 4 members, 90 min on-the-spot problem) & Hardware Hackathon (up to 2 members, IoT prototype).',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-techfusion-software',
        subEventName: 'Software Hackathon',
        venue: 'I B.Sc. CS Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-techfusion-hardware',
        subEventName: 'Hardware Hackathon',
        venue: 'I B.Sc. CS Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-my-idea',
    eventCode: '04',
    eventName: 'IDEA SPARK',
    category: 'Technical / Innovation',
    venue: 'III B.Sc. CS Classroom',
    inchargeName: 'AKASH S',
    inchargeContact: '9751974945',
    description:
      'My Idea challenge (2–3 members per team) across Round 1 (Mystery Envelope – Future Startup Owner) and Round 2 (Spin the Wheel).',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-idea-spark-main',
        subEventName: 'Idea Spark (My Idea)',
        venue: 'III B.Sc. CS Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-quiz',
    eventCode: '05',
    eventName: 'BRAINBYTE',
    category: 'Technical',
    venue: 'II B.Sc.CS Classroom',
    inchargeName: 'JAGANATH P',
    inchargeContact: '95976161606',
    description:
      'The Ultimate Quiz & Connection Challenge (2 members per team) with Preliminary round and 5-round Mains.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-brainbyte-main',
        subEventName: 'BrainByte (Quiz & Connection)',
        venue: 'II B.Sc.CS Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-prompt-engineering',
    eventCode: '06',
    eventName: 'PROMPTX',
    category: 'Technical',
    venue: 'II MCA Classroom',
    inchargeName: 'APSERNA BANU R',
    inchargeContact: '7358923967',
    description:
      'The AI Prompt Engineering Challenge (individual UG & PG participation) using generative AI tools.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-promptx-main',
        subEventName: 'PromptX (AI Prompt Engineering)',
        venue: 'II MCA Classroom',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: false,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-as-you-like-it',
    eventCode: '07',
    eventName: 'AS YOU LIKE IT',
    category: 'Non-Technical / Cultural',
    venue: 'Open Auditorium',
    inchargeName: 'DHANASHRI M P',
    inchargeContact: '8189878899',
    description:
      'Cultural showcase featuring Solo/Group Dance, Solo/Group Singing, Drama, Skit, Mime, Beatboxing, and Instrumental Music.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-ayli-solo-dance',
        subEventName: 'Solo Dance',
        venue: 'Open Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: false,
        isActive: true,
      },
      {
        subEventId: 'sub-ayli-group-dance',
        subEventName: 'Group Dance',
        venue: 'Open Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-ayli-solo-singing',
        subEventName: 'Solo Singing',
        venue: 'Open Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: false,
        isActive: true,
      },
      {
        subEventId: 'sub-ayli-group-singing',
        subEventName: 'Group Singing',
        venue: 'Open Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-ayli-drama',
        subEventName: 'Drama',
        venue: 'Open Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-ayli-skit',
        subEventName: 'Skit',
        venue: 'Open Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-ayli-mime',
        subEventName: 'Mime',
        venue: 'Open Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-ayli-beatboxing',
        subEventName: 'Beatboxing',
        venue: 'Open Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-ayli-instrumental',
        subEventName: 'Instrumental Music',
        venue: 'Open Auditorium',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-debugging',
    eventCode: '08',
    eventName: 'BUG BUSTERS',
    category: 'Technical',
    venue: 'Lab II',
    inchargeName: 'TAMILVANAN V',
    inchargeContact: '9442517757',
    description:
      'UG Debugging competition (2 members per team) with Preliminary MCQ Challenge and Live Debugging Mains.',
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-bug-busters-main',
        subEventName: 'Bug Busters (Debugging)',
        venue: 'Lab II',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
  {
    eventId: 'evt-paper-presentation',
    eventCode: '09',
    eventName: 'PAPER PRESENTATION',
    category: 'Technical',
    venue: 'VC Hall',
    inchargeName: 'NAVEEN M',
    inchargeContact: '6383691858',
    description:
      "Tech Vista '26 AI-Powered PPT Competition (2 members per team) with separate UG and PG categories.",
    isActive: true,
    subEvents: [
      {
        subEventId: 'sub-paper-ug',
        subEventName: "UG Category – Tech Vista '26",
        venue: 'VC Hall',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
      {
        subEventId: 'sub-paper-pg',
        subEventName: "PG Category – Tech Vista '26",
        venue: 'VC Hall',
        prizeConfiguration: ['First Prize', 'Second Prize', 'Third Prize'],
        isTeamEvent: true,
        isActive: true,
      },
    ],
  },
]
