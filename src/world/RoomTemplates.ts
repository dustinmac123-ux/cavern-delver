// Authentic Spelunky-style 10x8 Room Templates + 4x3 Semi-Procedural Micro-Chunks
//
// Tile Legend:
// '0' = Air
// '1' = Solid biome terrain
// '2' = 50% Solid / 50% Air (organic cavern noise)
// '3' = 75% Solid / 25% Air (heavy cave overhang)
// 'P' = One-way wood/stone platform
// 'L' = Ladder (or Vine in Jungle)
// 'l' = 50% Ladder / 50% Air
// '^' = Spikes (placed only if solid below)
// 'T' = Weighted Treasure / Pot / Crate / Chest
// 'E' = Biome Enemy spawn (bats/spiders auto-snap to ceiling)
// 'A' = Smart Arrow Trap (auto-aims down longest open hallway)
// 'B' = Pushable block (50% push block, 50% dirt)
// 'W' = Biome feature (Web in Mines, Water in Jungle, Spring in Ice, Lava in Temple)
// 'C' = 4x3 Semi-Procedural Micro-Chunk anchor (top-left corner of a 4-wide x 3-tall slot)
// '.' = Reserved interior of a 4x3 Micro-Chunk slot (overwritten by the chunk)
// 'S' = Shop stone brick

// ============================================================================
// 4x3 SEMI-PROCEDURAL MICRO-CHUNKS (stamped into 'C...' slots)
// ============================================================================
export const MICRO_CHUNKS: string[][] = [
  // Open cavern with treasure perch
  [
    '00T0',
    '0PP0',
    '0000',
  ],
  // Push-block treasure cache
  [
    '0000',
    'B0T0',
    '1111',
  ],
  // Spike pit with wooden bridge
  [
    '0000',
    'PPPP',
    '0^^0',
  ],
  // Arrow trap ledge
  [
    '0000',
    'A00E',
    '1110',
  ],
  // Spider web / biome feature pocket
  [
    '0W00',
    'W0T0',
    '0110',
  ],
  // Organic rubble & enemy patrol
  [
    '2002',
    '0E00',
    '1221',
  ],
  // Ladder climb with alcove
  [
    'L0T0',
    'L110',
    'L000',
  ],
  // Pure open cave (keeps rooms breathable!)
  [
    '0000',
    '0000',
    '0220',
  ],
];

// ============================================================================
// TYPE 0: SIDE ROOMS (off the main path — treasure, vaults, webs, secrets)
// ============================================================================
export const ROOM_TYPE_0: string[][] = [
  // Treasure alcove with micro-chunk
  [
    '1113333111',
    '1200000021',
    '100C...001',
    '100....001',
    '100....001',
    '1200E0T021',
    '1120000211',
    '1111111111',
  ],
  // Cavern pocket with central pillar
  [
    '1112222111',
    '1200000021',
    '100W00E001',
    '1000110001',
    '120T00T021',
    '1110000111',
    '1122002211',
    '1111111111',
  ],
  // Spiked treasure vault (rewards rope or careful jump)
  [
    '1111111111',
    '1000T0T001',
    '10PPPPPP01',
    '1000000001',
    '100E00E001',
    '1100000011',
    '111^^^^111',
    '1111111111',
  ],
  // Double-decker mine chamber
  [
    '1111221111',
    '10T0000E01',
    '111PP11101',
    '1000000001',
    '10C...00B1',
    '10....0001',
    '10....0011',
    '1111111111',
  ],
  // Buried gem chamber (great to bomb into!)
  [
    '1111111111',
    '1132222311',
    '120T00T021',
    '1200PP0021',
    '120E00W021',
    '1120000211',
    '1113223111',
    '1111111111',
  ],
];

// ============================================================================
// TYPE 1: LEFT-RIGHT CORRIDOR ROOMS (guaranteed open left & right)
// ============================================================================
export const ROOM_TYPE_1: string[][] = [
  // Classic bridged cavern with micro-chunk
  [
    '1112222111',
    '0000000000',
    '000C...000',
    '000....000',
    '000....000',
    '0000E00000',
    '1120000211',
    '1111111111',
  ],
  // Central pillar & arrow trap
  [
    '1111221111',
    '0000000000',
    '0000110000',
    '00A0110T00',
    '0000000000',
    '000E000E00',
    '1100^^0011',
    '1111111111',
  ],
  // Elevated scaffold ledges
  [
    '1113333111',
    '0000000000',
    '000T000000',
    '11PP00PP11',
    '0000000000',
    '0001111000',
    '000E000000',
    '1111111111',
  ],
  // Push-block & ladder loft
  [
    '1112222111',
    '0000000000',
    '00L00T0000',
    '00L1111000',
    '00L00000B0',
    '00L0E00000',
    '1111001111',
    '1111111111',
  ],
  // Stepped terrace corridor
  [
    '1122222211',
    '0000000000',
    '00000T0000',
    '0000111000',
    '0011000110',
    '0000E00000',
    '1100000011',
    '1111111111',
  ],
  // Split-level hallway with micro-chunk
  [
    '1111221111',
    '0000000000',
    '00PP00PP00',
    '000C...000',
    '000....000',
    '000....000',
    '1120000211',
    '1111111111',
  ],
];

// ============================================================================
// TYPE 2: DROP-DOWN EXIT ROOMS (open L/R + guaranteed open bottom)
// ============================================================================
export const ROOM_TYPE_2: string[][] = [
  // Classic ladder drop
  [
    '1112222111',
    '0000000000',
    '0000T00000',
    '11P0000P11',
    '0000E00000',
    '000L000000',
    '111L000111',
    '111L000111',
  ],
  // Central chasm with wood bridge
  [
    '1111221111',
    '0000000000',
    '0000000000',
    '0011PP1100',
    '0000000000',
    '00E0000T00',
    '1110000111',
    '1110000111',
  ],
  // Side ladder shaft with perch
  [
    '1113223111',
    '0000000000',
    '000T000000',
    '00111L0000',
    '00000L0E00',
    '00000L0000',
    '11000L0011',
    '11000L0011',
  ],
  // Micro-chunk overhang drop
  [
    '1112222111',
    '000C...000',
    '000....000',
    '000....000',
    '0000000000',
    '00P0000P00',
    '1110000111',
    '1110000111',
  ],
];

// ============================================================================
// TYPE 3: DROP-IN LANDING ROOMS (open top + L/R + solid bottom)
// ============================================================================
export const ROOM_TYPE_3: string[][] = [
  // Safe platform landing
  [
    '1110000111',
    '0000000000',
    '000PPPP000',
    '0000000000',
    '0000E00000',
    '00T0000T00',
    '1110000111',
    '1111111111',
  ],
  // Ladder return shaft
  [
    '111L000111',
    '000L000000',
    '000L0T0000',
    '000L111000',
    '000L000000',
    '000L00E000',
    '1111000111',
    '1111111111',
  ],
  // Twin side ledges + micro-chunk
  [
    '1100000011',
    '0000000000',
    '11P0000P11',
    '000C...000',
    '000....000',
    '000....000',
    '1112002111',
    '1111111111',
  ],
  // Wide cavern landing
  [
    '1110000111',
    '0000000000',
    '0000000000',
    '0011001100',
    '0000T00000',
    '00E0000E00',
    '1100000011',
    '1111111111',
  ],
];

// ============================================================================
// TYPE 4: VERTICAL SHAFT ROOMS (open BOTH top AND bottom + L/R)
// Authentic Spelunky consecutive drop rooms!
// ============================================================================
export const ROOM_TYPE_4: string[][] = [
  // Staggered platform shaft
  [
    '1110000111',
    '0000000000',
    '00PPP00000',
    '0000000T00',
    '00000PPP00',
    '00E0000000',
    '1110000111',
    '1110000111',
  ],
  // Full vertical ladder shaft
  [
    '111L000111',
    '000L000000',
    '000L00PP00',
    '000L00T000',
    '000L000000',
    '000L0E0000',
    '111L000111',
    '111L000111',
  ],
  // Twin-ledge chimney
  [
    '1100000011',
    '0000000000',
    '11P0000P11',
    '0000E00000',
    '000PPPP000',
    '00T0000T00',
    '1110000111',
    '1110000111',
  ],
];

// ============================================================================
// BIOME-SPECIFIC BONUS TEMPLATE POOLS (10x8)
// ============================================================================
export const MINES_ROOMS: string[][] = [
  // Timber-scaffolded mine shaft
  [
    '1112222111',
    '0000000000',
    '00PPP00T00',
    '00L0001110',
    '00L0E00000',
    '00L000B0A0',
    '1110000111',
    '1111111111',
  ],
  // Cobweb & ore seam gallery
  [
    '1122222211',
    '00W0000W00',
    '0000T0T000',
    '0011PP1100',
    '0000E00000',
    '0000000000',
    '1120^^0211',
    '1111111111',
  ],
];

export const JUNGLE_ROOMS: string[][] = [
  // Vine canopy over water basin
  [
    '1112222111',
    '000L00L000',
    '000L0TL000',
    '001L11L100',
    '000L00L000',
    '000E000000',
    '110WWWW011',
    '1111111111',
  ],
  // Twin jungle terraces & tiki perch
  [
    '1122222211',
    '0000L00000',
    '00T0L00E00',
    '11P0L01110',
    '0000L00000',
    '00E0000T00',
    '1100WW0011',
    '1111111111',
  ],
];

export const ICE_ROOMS: string[][] = [
  // Open floating ice islands over chasm
  [
    '1100000011',
    '0000000000',
    '0000T00000',
    '0001111000',
    '0000000000',
    '0000E00000',
    '0011001100',
    '0000000000',
  ],
  // Spring-pad skybridge
  [
    '1110000111',
    '0000000000',
    '00T0000T00',
    '00PP00PP00',
    '0000E00000',
    '0000W00000',
    '1100110011',
    '1100110011',
  ],
];

export const TEMPLE_ROOMS: string[][] = [
  // Sandstone sanctuary over lava trough
  [
    '1111221111',
    '0000000000',
    '0010TT0100',
    '001PPPP100',
    '0000E00000',
    '0000000000',
    '111WWWW111',
    '1111111111',
  ],
  // Symmetrical pharaoh vault
  [
    '1111111111',
    '0000000000',
    '00A0T0T0A0',
    '0011PP1100',
    '0000E00000',
    '0010000100',
    '1110WW0111',
    '1111111111',
  ],
];

// ============================================================================
// MULTI-ROOM GRAND CAVERNS (2x1 = 20x8, 2x2 = 20x16)
// ============================================================================
export const GRAND_HALL_2X1: string[][] = [
  // Sweeping bridged hall with central chandelier platform
  [
    '11122222222222222111',
    '00000000000000000000',
    '0000000T0000T0000000',
    '00PP00PPPPPPPP00PP00',
    '000000000E0000000000',
    '0000E000000000E00000',
    '11120001111110002111',
    '11111111111111111111',
  ],
  // Twin-pillar grand gallery with lower pit & ladders
  [
    '11112222222222221111',
    '00000000000000000000',
    '000L0000T00T0000L000',
    '000L0110PPPP0110L000',
    '000L01100E000110L000',
    '000L000000000000L000',
    '11111000^^^^00011111',
    '11111111111111111111',
  ],
];

export const GRAND_CAVERN_2X2: string[][] = [
  // Massive 20x16 Cathedral Cavern with staggered catch platforms (no forced >6 tile falls!)
  [
    '11122221111112222111',
    '00000000000000000000',
    '0000T0000000000T0000',
    '0011PP00011000PP1100',
    '000000PP1111PP000000',
    '000L0E00000000E0L000',
    '000L000PPPPPP000L000',
    '000L000000000000L000',
    '000L00000T000000L000',
    '110L001111111100L011',
    '000L000000000000L000',
    '00PPP0E000000E0PPP00',
    '0000000PPPPPP0000000',
    '00000000T00T00000000',
    '11120001111110002111',
    '11111111111111111111',
  ],
];

// ============================================================================
// SPECIAL ROOMS: SHOP, IDOL, KALI ALTAR, SNAKE PIT
// ============================================================================
export const ROOM_SHOP: string[] = [
  'SSSSSSSSSS',
  'S00000000S',
  'S00000000S',
  '0000000000',
  '0000000000',
  '0000000000',
  'SSSSSSSSSS',
  'SSSSSSSSSS',
];

export const ROOM_IDOL: string[] = [
  '1111111111',
  '1000000001',
  '0000000000',
  '0000000000',
  '0000110000',
  '0001111000',
  '1111111111',
  '1111111111',
];

export const ROOM_KALI_ALTAR: string[] = [
  '1112222111',
  '0000000000',
  '0000000000',
  '0010000100',
  '0000000000',
  '0000000000',
  '1111111111',
  '1111111111',
];

export const ROOM_SNAKE_PIT_TOP: string[] = [
  '1110000111',
  '0000000000',
  '000PPPP000',
  '1110000111',
  '1110000111',
  '1110000111',
  '1110000111',
  '1110000111',
];

export const ROOM_SNAKE_PIT_BOTTOM: string[] = [
  '1110000111',
  '1110000111',
  '1110000111',
  '1100000011',
  '110E0E0E11',
  '110T0T0T11',
  '1111111111',
  '1111111111',
];
