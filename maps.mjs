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
  {
    id:'hong-kong-mtr', name:'Hong Kong MTR Station', shortName:'MTR · MONG KOK', localName:'港鐵 · 旺角站',
    description:'Red-tiled concourse, platform screen doors, and a last-train showdown at Mong Kok.',
    startLabel:'ENTER THE STATION', objective:'TAKE BACK THE STATION', clearTitle:'PLATFORM CLEARED.',
    winTitle:'BACK ON TRACK.', winDescription:'Concourse clear. Last train saved. The Collector’s journey ends here.',
    fogDensity:.012,
    stages:[
      {name:'MTR / CONCOURSE', sign:'大堂 CONCOURSE / 旺角', accent:0xff767e, fog:0x201b2c},
      {name:'MTR / PLATFORM', sign:'月台 PLATFORM / 荃灣綫', accent:0x80e5df, fog:0x142b33},
      {name:'MTR / LAST TRAIN', sign:'尾班車 / LAST TRAIN', accent:0xffd578, fog:0x281d2a},
    ],
  },
  {
    id:'sacred-heart', name:'Sacred Heart Canossian College', shortName:'SACRED HEART · SHCC', localName:'嘉諾撒聖心書院 · 薄扶林',
    description:'A hillside campus inspired by Pok Fu Lam: courtyard, reading corner, and College Hall.',
    startLabel:'ENTER THE CAMPUS', objective:'RECLAIM THE CAMPUS', clearTitle:'COURTYARD CLEARED.',
    winTitle:'HEART OF THE CREW.', winDescription:'From the courtyard to College Hall, the crew sent The Collector packing.',
    fogDensity:.011,
    stages:[
      {name:'SHCC / COURTYARD', sign:'嘉諾撒聖心書院 / COURTYARD', accent:0xffb4b4, fog:0x283548},
      {name:'SHCC / READING CORNER', sign:'閱讀角 / READING CORNER', accent:0x9ae4c3, fog:0x223d42},
      {name:'SHCC / COLLEGE HALL', sign:'禮堂 / COLLEGE HALL', accent:0xffd78b, fog:0x3a2938},
    ],
  },
  {
    id:'ocean-park', name:'Ocean Park', shortName:'OCEAN PARK · HONG KONG', localName:'海洋公園 · 黃竹坑',
    description:'A seaside adventure through the Waterfront, an aquarium promenade, and the Summit.',
    startLabel:'ENTER THE PARK', objective:'TAKE BACK THE PARK', clearTitle:'PROMENADE CLEARED.',
    winTitle:'A WILD DAY OUT.', winDescription:'Waterfront to Summit. One unforgettable ride. The Collector’s ticket has expired.',
    fogDensity:.008,
    stages:[
      {name:'OCEAN PARK / WATERFRONT', sign:'海濱樂園 / THE WATERFRONT', accent:0x7ee9ff, fog:0x123c53},
      {name:'OCEAN PARK / AQUARIUM', sign:'海洋奇觀 / GRAND AQUARIUM', accent:0x97f0d1, fog:0x123a48},
      {name:'OCEAN PARK / SUMMIT', sign:'高峰樂園 / THE SUMMIT', accent:0xffbb76, fog:0x30334e},
    ],
  },
];

export const getMap = id => MAPS.find(map=>map.id===id) || MAPS[0];
