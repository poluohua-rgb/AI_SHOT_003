export const FOV = 42;

/**
 * Camera keyframes: [time, targetX, targetZ, distance, pitch°, yaw°, ease?].
 * Times are exact reference seconds (frame / 30). The optional ease names how
 * the camera arrives at that key: smooth (default), linear, in, out, or cut.
 * Yaw 0 looks north. The end card is the hard cut at 33 s.
 */
const P = {
  open: [-9, -18, 18.5, 26, 16],
  gate: [-6.47, -16.61, 21.07, 21.4, 16],
  fire: [-2.44, -9.47, 17.7, 22, 15.75],
  both: [-6.96, -13.59, 30.5, 52, 0],
  loot: [-10, -20, 24, 46, -8],
  back: [-7.5, -12.5, 20, 46, 0],
  home: [-2.41, -9.28, 20.07, 43, 0],
  wide: [0, -3.4, 38, 37, 0],
  fight: [-4.6, -11.9, 24.5, 33, 0],
  pile: [-7.7, -13.9, 24.5, 46, 0],
  carry: [-8.3, -11.9, 19, 46, 0],
  orangeFar: [7.5, -18, 27, 48, 0],
  tower: [2.2, -12.6, 30.2, 41, 0],
  orange: [18, -25, 40, 40, 0],
  orangeIn: [17.8, -21.3, 23.5, 40, 0],
  boss: [2.54, -13.11, 29.6, 35, 0],
  town: [0, -0.4, 84, 44, 0],
  end: [400, 0, 50, 78, 0],
  end2: [400, 0, 48, 78, 0],
};
const k = (frame, pose, ease) => [frame / 30, ...pose, ...(ease ? [ease] : [])];

export const CAMERA_KEYS = [
  // S1 chase, pan f0001–f0016, hold to f0058
  k(0, P.open), k(1, P.open), k(16, P.gate, 'start'), k(58, P.gate),
  // S2 campfire, pan f0059–f0072, hold to f0095
  k(59, P.gate), k(72, P.fire), k(95, P.fire),
  // S3 both camps, pull-back f0096–f0110, hold to f0204
  k(96, P.fire), k(110, P.both, 'start'), k(204, P.both),
  // S4 loot run. The reference peaks on the second frame, so the follow is front-loaded,
  // and the hold looks down on the red camp from the east so the camp sits at the left.
  k(205, P.both), k(216, [-8.5, -16.8, 26, 50, -4], 'start'), k(219, P.loot), k(229, P.loot), k(258, P.loot),
  // File 240 is still this angle: the bear is upper-center and the chief is at the rack.
  // S5 then moves only at f0260–f0264, holds the gate through file 286, then f0292–f0298.
  k(259, P.loot), k(264, [-7.2, -10.5, 17, 40, 0], 'linear'), k(291, [-7.2, -10.5, 17, 40, 0]), k(298, P.home, 'linear'), k(346, P.home),
  // S6 furnace reveal. The reference zoom is front-loaded, peaking two frames in.
  k(347, P.home), k(359, P.wide, 'out2'), k(370, P.wide),
  // S7 one continuous zoom. It starts on f0370 so the first detected frame lands on the reference's f0371.
  k(381, P.fight, 'linear'), k(438, P.fight),
  // S8 wood pile f0439–f0449, hold, small pan f0468–f0477
  k(439, P.fight), k(449, P.pile), k(467, P.pile), k(468, P.pile), k(477, P.carry), k(483, P.carry),
  // S9 whip to the orange camp f0484–f0506, hold to f0542
  k(484, P.carry), k(506, P.orangeFar, 'start'), k(542, P.orangeFar),
  // S10 ease-in back to the tower f0543–f0558 (late peak), hold to f0625
  k(543, P.orangeFar), k(558, P.tower, 'in15'), k(625, P.tower),
  // S11 whip with the beam, zoom through the burn, follow the bear out
  k(626, P.tower), k(634, P.orange, 'whip'),
  // The burn zoom is fast from the first frame, then the bear is followed out from f0705.
  k(650, P.orange), k(654, [17.92, -23.5, 33.2, 40, 0], 'linear'), k(675, P.orangeIn, 'linear'),
  k(705, P.orangeIn), k(721, [14.6, -20.4, 28, 38, 0]),
  // By file 0731 the blue camp is in the lower left and the bear is smaller, higher up.
  k(727, [8.2, -16.4, 26, 36, 0]), k(730, [6.4, -16.4, 32, 43, 0]), k(739, P.boss), k(922, P.boss),
  // S13 town zoom stays fast through f0936, in step with the wall.
  k(923, P.boss), k(936, P.town, 'town'), k(989, P.town),
  // S14 hard cut into the end card at f0990
  k(990, P.end, 'cut'), [37.2, ...P.end2],
];
