const paths = {
  star: 'm12 2 3.1 6.4 7 .95-5.1 5 1.25 7-6.25-3.4-6.25 3.4 1.25-7-5.1-5 7-.95Z',
  flip: 'M4 9a8.5 8.5 0 0 1 15-2l1 2M20 4v5h-5M20 15a8.5 8.5 0 0 1-15 2l-1-2m0 5v-5h5',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  close: 'M6 6l12 12M6 18 18 6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  more: 'M4 11h2v2H4zM11 11h2v2h-2zM18 11h2v2h-2z',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  diagonal: 'M5 19 19 5M6 5h13v13',
  right: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  back: 'M20 12H4m6-6-6 6 6 6',
  enter: 'M20 5v10H4m5-5-5 5 5 5',
  time: 'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 6v6l4 2',
  home: 'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-5v-7h-4v7H5a2 2 0 0 1-2-2Z',
  study: 'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1Zm10 1v14',
  library: 'M4 4v16M8 4v16m4-16v16m3-15 5 14',
  class: 'M1.5 9 12 4l10.5 5L12 14Zm4 2v6q6.5 5 13 0v-6m3.5-1v7',
  games: 'M8 5h8q4 0 5 5l1 7c.3 3-2.6 4-4.4 2.2L15 16H9l-2.6 3.2C4.6 21 1.7 20 2 17l1-7q1-5 5-5ZM6 11h4m-2-2v4m7-1h.2M18 10h.2',
  scenarios: 'M5 3h14v18H5zM9 8h6M9 12h3m-3 4h5',
  test: 'M8 5H5v16h14V5h-3M9 3h6v4H9zm-.5 11 2.5 2.5 5-6',
  cards: 'M6 5l12-2 1 3M4 9h16v12H4zM9 15h6',
  duel: 'M4 4h4l12 12-4 4L4 8Zm10 16 6-6m-2 4 3 3M14 10l6-6v4l-4 4M4 14l6 6m-3-3-4 4m5-5 2-2',
  speed: 'M3 18a10 10 0 1 1 18 0ZM12 14l5-6M6 12h1M9 8l.5 1',
  blaster: 'M14 2 4 14h7l-1 8 10-13h-7z',
  match: 'M3 3h7v7H3zM14 14h7v7h-7zM14 3h7v7h-7zM3 14h7v7H3z',
  leaderboard: 'M7 3h10v5c0 5-3 7-5 7s-5-2-5-7zM7 5H3v2q0 4 5 4m9-6h4v2q0 4-5 4m-4 4v5m-4 1h8',
  stats: 'M4 20v-8M10 20V4m6 16V9m5 11H2',
  person: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-1c0-3 3-5 8-5s8 2 8 5v1',
  mail: 'M5 4.5h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2Zm-2 2L12 13l9-6.5',
  lock: 'M6 10h12a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1Zm2 0V7a4 4 0 0 1 8 0v3m-4 4v2',
  send: 'M21 3 3 10l8 3 3 8 7-18Zm-10 10L21 3',
  chat: 'M21 13q0 5-5 5h-6l-6 3v-4q-2-1-2-5V9q0-5 6-5h8q5 0 5 5zM7 10h9m-9 4h5',
  settings: 'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm4 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  support: 'M12 21 4 13C-2 6 7 1 12 7c5-6 14-1 8 6Z',
  streak: 'M12 22c-7 0-11-7-5-14l1.5 4C12 9 13 6 12 2c11 8 10 20 0 20Zm0 0c-4-1-3-4 1-8 3 4 3 7-1 8Z',
  target: 'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-4 0v4h4',
  update: 'M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3',
  theme: 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  logout: 'M10 4H4v16h6m0-8h11m-5-5 5 5-5 5',
  report: 'M12 3 2 21h20Zm0 7v4m0 3v.2',
  check: 'm4 12 5 5L20 6',
}
export type IconKey = keyof typeof paths

export function StudioIcon({ name }: { name: IconKey }) {
  return <svg className="studio-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>
}
