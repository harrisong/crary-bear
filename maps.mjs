// Shared map identity and encounter order for the menu, renderer and simulation.
export const MAPS = [
  {
    id:'street', name:'After Dark · Night Market', shortName:'NIGHT MARKET', localName:'雨夜 · MIDNIGHT',
    description:'Neon streets, an elevated railway, and The Collector’s last block.',
    startLabel:'HIT THE STREETS', objective:'TAKE BACK THE BLOCK', clearTitle:'BLOCK’S LOOKING BETTER.',
    winTitle:'DISTRICT RECLAIMED.', winDescription:'Three blocks. One very bad night for The Collector.',
    fogDensity:.021,
    stages:[
      {name:'NIGHT MARKET', sign:'夜市 / NIGHT MARKET', accent:0xdfff64, fog:0x0b1424},
      {name:'NEON UNDERPASS', sign:'NEON UNDERPASS', accent:0x6fe4ed, fog:0x0b1824},
      {name:'THE LAST BLOCK', sign:'THE LAST BLOCK', accent:0xff668e, fog:0x1a1023},
    ],
  },
  {
    id:'hong-kong-airport', name:'Hong Kong International Airport', shortName:'HONG KONG · HKG', localName:'香港國際機場 · 赤鱲角',
    description:'Fight through Terminal 1, the departure gates, and a final boarding showdown.',
    startLabel:'ENTER THE TERMINAL', objective:'CLEAR THE TERMINAL', clearTitle:'CONCOURSE CLEARED.',
    winTitle:'CLEARED FOR TAKEOFF.', winDescription:'Terminal secured. Gates clear. The Collector missed his flight.',
    fogDensity:.009,
    stages:[
      {name:'HKG / TERMINAL 1', sign:'離港 DEPARTURES / T1', accent:0xffd66b, fog:0x142b40},
      {name:'HKG / DEPARTURE GATES', sign:'登機閘口 GATES 40–80 →', accent:0x6fe4ed, fog:0x102b3b},
      {name:'HKG / FINAL BOARDING', sign:'最後召集 / FINAL CALL', accent:0xffa178, fog:0x25273b},
    ],
  },
];

export const getMap = id => MAPS.find(map=>map.id===id) || MAPS[0];
