import { fromPixels } from './model.js';
import { TINT } from './palette.js';

// 1/2/3 = 主色/暗部/亮部（可整体换色）；其余为固定色
const PAL = {
  k: 0x33284d, w: 0xffffff, l: 0xe6e9f5, s: 0xaab4ca, d: 0x6a748f, n: 0x9b6237, m: 0x6f4226, t: 0xe3b072,
  g: 0x4bb648, h: 0x2c8443, y: 0xffcf3a, o: 0xff9b2f, r: 0xee4540, b: 0x4a8cf7, p: 0xff8fbc, c: 0x7fe3ee, e: 0xf6ead0,
};
// '|' 结尾表示左右镜像
const I = {
  apple: `.....n....|....nn.gg.|.111n1gg..|1111n1111.|13311111112|1331111111 2|11111111112|11111111122|.111111122.|..1112222..|...22.22...`,
  pear: `.....n.....|....nngg...|....11.g...|...1311....|...1311....|..133111...|.13311112..|.13111112..|.11111122..|..1112222..|...2222....`,
  strawberry: `..g..g..g..|...ggggg...|..gghhhgg..|.111g1g111.|13e111e1112|11111111112|.11e111e12.|.111111122.|..11e1122..|...11122...|....122....`,
  melon: `...........|h.........h|hw1111111wh|hw11k1111wh|.hw11111wh.|.hw1k11kwh.|..hw111wh..|..hhw1whh..|...hhwhh...|....hhh....`,
  carrot: `..g.g.g....|...ggg.....|..ggggg....|..111112...|..131112...|...1112....|...1312....|...1112....|....12.....|....12.....|....2......`,
  mushroom: `...1111....|..111111...|.11ww1111..|111ww1111w.|1111111ww12|1w111111122|.222222222.|...eeee....|...eeek....|...eeee....|...eett....`,
  cherry: `.....nn....|....n.n.gg.|...n..ngg..|..n....n...|.111...n...|13111.111..|11112131112|.112.111112|......11112|.......112.`,
  grape: `.....n.....|...gnng....|..ggg.gg...|.131131131.|.112112112.|..1311311..|..1121122..|...13131...|...11212...|....131....|....112....`,
  fish: `...........|....111....|...11111..1|.31111111.1|3kw11112111|3kk11121112|11111112112|.1111122..2|..11222...2|....22.....`,
  cake: `.....r.....|....rrr....|...wwwww...|..wwwwwww..|.wwywwwbww.|.11w1ww1w1.|.121212121.|..1212121..|..1212121..|...12121...`,
  icecream: `....111....|...13111...|..1331112..|..1311112..|..1111122..|.wwwwwwwww.|..ntntntn..|...ntntn...|...tntnt...|....ntn....|.....n.....`,
  donut: `...11111...|..1331111..|.13w11b111.|.11111111w.|11y1...1111|1111...1b12|11w1...1112|.1111111y1.|.t11b11112t|..tt222tt..|...ttttt...`,
  lollipop: `...1111....|..1ww111...|.1w1111w1..|.1w1ww1w1..|.111w11w1..|.1w111ww1..|..1www11...|...1112....|....w......|....w......|....w......|....w......`,
  star: `.....3.....|.....1.....|....131....|....111....|13311111112|.111111112.|..1111112..|..1111112..|..1112112..|.112...112.|.12.....12.`,
  heart: `...........|.111...111.|13311.11112|13311111112|13111111112|11111111112|.111111112.|..1111112..|...11112...|....112....|.....2.....`,
  gem: `...........|..3311111..|.333111112.|33311111222|33311111222|.331111122.|..3311122..|...31112...|....312....|.....2.....`,
  moon: `...1111....|..1111.....|.1311......|.131.......|1311.......|1311.......|1311.......|.131.....1.|.1111..112.|..1111112..|...1222....`,
  bolt: `.....1111..|....1331...|...1331....|..1331.....|.1331111...|.11111112..|....1112...|...1112....|...112.....|..112......|..12.......`,
  bell: `.....y.....|....yyy....|...11111...|...13111...|..1331112..|..1311112..|..1311112..|.113111122.|.111111122.|22222222222|....yyy....|.....o.....`,
  mug: `...........|.wwwwwww...|wwwlwwwww..|.wwwwwww1..|.111111111.|.13y1111.1.|.13yy111.1.|.13yy111.1.|.1311112112|.11111122..|..222222...`,
  potion: `....nnn....|....nnn....|...lllll...|....l.l....|....l3l....|...l111l...|..l31111l..|.l3311112l.|.l3111122l.|.l1111122l.|..lllllll..`,
  book: `..11111111.|.133111111w|.13yyyy11w.|.13y11y11w.|.13yyyy11w.|.131111111w|.13111111w.|.13111111w.|.1111111ww.|.2wwwwwww..|..22222222.`,
  key: `...111.....|..13311....|..1...1....|..1...1....|..13.12....|...112.....|....1......|....1......|....111....|....12.....|....1112...|....122....`,
  crown: `...........|1....1....1|11..111..11|1311131111 2|13111111112|13c111r1112|13111111112|11111111112|.222222222.`,
  flag: `.d.........|.d111......|.d1311111..|.d13111111.|.d11111112.|.d1111122..|.d111122...|.d..22.....|.d.........|.d.........|.d.........|ddd........`,
  umbrella: `.....1.....|...11111...|..1311131..|.133113111.|13311311112|1.1..1..1.2|.....n.....|.....n.....|.....n.....|...n.n.....|...nnn.....`,
  boot: `....11111..|....eeeee..|....1311...|....1311...|....1311...|...13111...|.1111112...|131111112..|111111112..|kkkkkkkkk..|kk...kkk...`,
  gift: `...yy.yy...|..y..y..y..|...yyyyy...|1111yyy1111|1331yyy1112|1111yyy1122|.111yyy112.|.131yyy112.|.131yyy112.|.111yyy122.|.222ooo222.`,
  balloon: `...1111....|..133111...|.13311111..|.13111111..|.11111112..|.11111112..|..111112...|...1112....|....12.....|....l......|.....l.....|....l......`,
  flower: `....111....|.11.111.11.|131.131.112|.1111y1112.|..11yyy12..|.1111y1112.|111.112.112|.11.122.12.|.....g.....|..gg.g.gg..|...ggggg...|.....h.....`,
  shield: `11111111111|1wwwww11112|1ww33y11112|1w333yy1112|1w3yyyyy112|1ww33yy1112|.1w33y1122.|.1ww3y1122.|..1ww1122..|...11122...|.....2.....`,
  duck: `....111....|...13111...|...1k111...|.ooo1111...|..oo111....|....1111.11|..111111112|.1331111112|.1311122112|..11112222.|...11222...`,
  rocket: `.....r.....|....rrr....|...wwwww...|...w1cw....|...wccww...|...wwwww...|...wwwww...|..1ww1ww1..|.11ww1ww11.|.1..111..1.|....oyo....|.....o.....`,
  hat: `....1111...|...131111..|...131111..|...131111..|...yyyyyy..|...111112..|...111112..|.1111111122|.1222222222`,
  cactus: `.....p.....|....111....|....131....|.1..131..1.|.1..131.11.|.11.131.12.|..1113111..|...11311...|....131....|...nnnnn...|...nttnn...|....nnn....`,
  ghost: `...11111...|..1333111..|.133311112.|.13kk1kk12.|.13kw1kw12.|.133111112.|.131kkk112.|.133kkk112.|.131111112.|.131121112.|.1..12..12.`,
  robot: `.....r.....|.....d.....|..1111111..|.133111112.|.1ccc1ccc2.|.1ckc1ckc2.|.133111112.|.1wdwdwd12.|.122222222.|...ddddd...|..1111112..|..1311122..`,
  shell: `....111....|..1133311..|.1313131311|.1313131312|13131313112|13131313112|.1313131122|..13131122.|...131122..|....eee....|...eetee...`,
  butterfly: `11..k.k..11|1311.k.1112|13311k11112|13w11k11w12|.1111k1112.|..111k112..|.1311k1112.|.13w1k1w12.|.111.k.112.|..1..k..2..`,
  // —— 功能道具（固定色）
  sword: `.........ss|........sls|.......sls.|......sls..|.....sls...|.y..sls....|.yysls.....|..yys......|..nyy......|.nn..y.....|nn.........`,
  bone: `.......ee..|......eeee.|......eeeee|......e.eee|.....e.....|....e......|...e.......|eee.e......|eeeee......|.eeee......|..ee.......`,
  fishbone: `.e.......ee|ee......eee|.ee.e..ekee|..ee.e.eee.|...ee.e.e..|..e.eeee...|...eeee....|....eee....|.....eee...|......ee...`,
  hammer: `...........|..ddddddd..|.dssssssddd|.dssssssddd|.ddddddddd.|.....nn....|.....nn....|.....nn....|.....nn....|.....nn....|.....mm....`,
  axe: `....ss.....|...ssss.nn.|..sssssnn..|..ssssnn...|..sss.nn...|......nn...|......nn...|......nn...|......nn...|......mm...`,
  drumstick: `......nnn..|....nnnnnn.|...ntnnnnnn|...ntnnnnnm|...nnnnnnnm|...nnnnnnm.|....nnnmm..|...ee......|..ee.......|eee........|.ee........`,
  candle: `.....y.....|....yoy....|....yoy....|.....k.....|....eee....|....eew....|....eee....|....eee....|..ddeeedd..|...ddddd.dd|....ddddd..`,
  bomb: `.......oy..|......nyoy.|.....n..y..|....kkk....|..kkkkkkk..|.kkwwkkkkk.|.kwwkkkkkk.|.kkkkkkkkk.|.kkkkkkkkk.|..kkkkkkk..|....kkk....`,
  bombc: `.......oy..|......nyoy.|.....n..y..|....111....|..1111111..|.1133111111.|.1331111112.|.1111111112.|.1111111122.|..1111122..|....222....`,
  cross: `rr.......rr|rrr.....rrr|.rrr...rrr.|..rrr.rrr..|...rrrrr...|....rrr....|...rrrrr...|..rrr.rrr..|.rrr...rrr.|rrr.....rrr|rr.......rr`,
  check: `..........g|.........gg|........ggg|.......ggg.|g.....ggg..|gg...ggg...|ggg.ggg....|.ggggg.....|..ggg......|...g.......`,
  fist: `...........|..kkkkkkk..|.kttttttkk.|.ktktktktk.|kktktktkttk|kttttttttk.|ktkkkkttttk|.kttttktttk|.kkttttttk.|...kkkkkk..`,
  swap: `......bb...|......bbb..|bbbbbbbbbb.|bbbbbbbbbbb|......bbb..|......bb...|...oo......|..ooo......|ooooooooooo|.oooooooooo|..ooo......|...oo......`,
  ball: `....yyy....|..yywyyyy..|.ywwyyyyyo.|.ywyyyyyyo.|yyyyyyyyyyo|yyyyyyyyyoo|yyyyyyyyyoo|.yyyyyyyoo.|.yyyyyyooo.|..yyoooo...|....ooo....`,
  scale: `.....y.....|....yyy....|yyyyyyyyyyy|y....y....y|y....y....y|yy...y...yy|ddd..y..ddd|.d...y...d.|.....y.....|....yyy....|..yyyyyyy..`,
  down: `....rrr....|....rrr....|....rrr....|....rrr....|....rrr....|rrrrrrrrrrr|.rrrrrrrrr.|..rrrrrrr..|...rrrrr...|....rrr....|.....r.....`,
  eye: `...........|...kkkkk...|.kkwwwwwkk.|kwwwbbbwwwk|kwwbkkkbwwk|kwwbkwkbwwk|kwwwbbbwwwk|.kkwwwwwkk.|...kkkkk...`,
  chest: `.nnnnnnnnn.|nntttttttnn|nttttttttt n|yyyyykyyyyy|nntttktttnn|nttttttttt n|nttttttttt n|nttttttttt n|mmmmmmmmmmm`,
  gwand: `.....y.....|....yyy....|.yyyywyyyy.|..yywwwyy..|...yywyy...|..yyyyyyy..|..yy.1.yy..|.....1.....|.....w.....|.....1.....|.....w.....|.....1.....`,
  gmirror: `...yyyyy...|..yccccwy..|.ycccwwccy.|.yccwwcccy.|.ycwwccccy.|.ycwcccccy.|..yccccyy..|...yyyyy...|....111....|....131....|....111....|....121....|.....2.....`,
  gbattery: `....sss....|..ddddddd..|..ds111sd..|..d11y11d..|..d1yy11d..|..dyyyy1d..|..d1yyyyd..|..d11yy1d..|..d11y11d..|..d11111d..|..ddddddd..`,
  gheart: `.y...y...y.|..111.111..|y1331111112|.1311w11112|113www11112|11wwwww1112|.11www1112y|..11w1112..|y..11112...|....112..y.|..y..2.....`,
  gmic: `.......kkk.|......kslsk|.....kslslk|.....kslsk.|.....1kkk..|....131....|...131.....|..131......|.131.......|131........|11.........`,
  fxgrow: `..................|..................|...........eeeee..|...........ekeke..|...........eeeee..|...........eeeee..|.....w....ppppppp.|eee..ww...ppppppp.|kek..www..epppppe.|eee..ww....ppppp..|ppp..w.....pp.pp..|p.p........kk.kk..`,
  fxcut: `ooooo..bbbbb..|ooooo..bbbbb..|ooooo..bbbbb..|ooooo..bbbbb..|ooooo..bbbbb..|..............|......rr...rr.|yyyyy.rrrdrrr.|yyyyy..rrrrr..|yyyyy..drrrd..|yyyyy..rrrrr..|yyyyy.rrrdrrr.|......rr...rr.`,
  fxlife: `..yyy............|.y...y...........|..yyy............|.................|.eeeee........w..|.ekeke....w..ww..|.eeeee...www..w..|.eeeee....w...w..|bbbbbbb......www.|bbbbbbb..........|ebbbbbe..........|.bb.bb...........|.kk.kk...........`,
  fxback: `rr.rr.......www..|rprrr...w.....w..|rrrrr..www..www..|.rrr....w.....w..|..r.........www..|.................|.................|..lll...w...eee..|.lllll..ww..kek..|.lklkl..www.eee..|.lllll..ww..bbb..|.l.l.l..w...b.b..|.................`,
  fxgold: `.................|.y.y.y...........|.yyyyy...........|.yyyyy...........|.yyyyy.........g.|.ykyky........gg.|.yyyyy...g...gg..|.yyyyy...gg.gg...|ooooooo...ggg....|ooooooo....g.....|yoooooy..........|.oo.oo...........|.kk.kk...........`,
  fxsafe: `.................|...............g.|..............gg.|.........g...gg..|.........gg.gg...|.....w....ggg....|eee..ww....g.....|kek..www.........|eee..ww..........|rrr..w..ggggggggg|r.r.....hhhhhhhhh|.................`,
  gpill: `...........|.......111.|......13311|.....133111|....1311112|...w111112.|..wwww112..|.wwwwww2...|.wwwwwl....|.wwwwl.....|..lll......`,
  gcrate: `...rrwrr...|.rrrwwwrrr.|rrrwwwwwrrr|r..w...w..r|.d..d.d..d.|..d.....d..|.yyyyyyyyy.|.y11www11y.|.y1111w11y.|.y111w111y.|.y1111111y.|.y111w111y.|.yyyyyyyyy.`,
  beaker: `llllllll...|.l.....l...|.lk....l...|.l.....l...|.lkk...l...|.l11111l...|.lk1111l...|.l11111l...|.lkk111l...|.l11111l...|.lllllll...`,
  one: `....yyy....|...yyyy....|..yyyyy....|....yyy....|....yyy....|....yyy....|....yyy....|....yyy....|..yyyyyyy..|..ooooooo..`,
};
const FIXED = new Set(['sword', 'bone', 'fishbone', 'hammer', 'axe', 'drumstick', 'candle', 'bomb', 'cross', 'check', 'fist', 'swap', 'ball', 'scale', 'down', 'eye', 'chest', 'one', 'beaker', 'bombc', 'gwand', 'gmirror', 'gbattery', 'gheart', 'gmic', 'gcrate', 'fxgrow', 'fxsafe', 'gpill', 'fxcut', 'fxlife', 'fxback', 'fxgold']);
export const TINTABLE = Object.keys(I).filter(k => !FIXED.has(k));
export const FRUITS = ['apple', 'pear', 'strawberry', 'melon', 'carrot', 'mushroom', 'grape', 'cake', 'donut'];
export const HELD = ['sword', 'bone', 'fishbone', 'hammer', 'axe', 'drumstick', 'candle', 'mug', 'potion', 'book', 'key', 'flag', 'umbrella', 'flower', 'shield', 'duck', 'balloon', 'lollipop', 'bell', 'fish', 'carrot', 'icecream', 'moon', 'cactus'];
export const isTintable = n => !FIXED.has(n);
export const rowsOf = n => I[n].split('|').map(r => r.replace(/ /g, ''));
/** 双拼色：把可染色像素按行（或按列）对半分，下半换成 4/5/6 号色 */
function duo(rows) {
  const px = rows.flatMap((r, y) => [...r].map((c, x) => ({ c, x, y }))).filter(p => '123'.includes(p.c)); if (!px.length) return rows;
  const half = k => { const n = {}; px.forEach(p => (n[p[k]] = (n[p[k]] || 0) + 1)); const ks = Object.keys(n).map(Number).sort((a, b) => a - b); let acc = 0, best = [1e9, 0]; for (const v of ks.slice(0, -1)) { acc += n[v]; const d = Math.abs(acc * 2 - px.length); if (d < best[0]) best = [d, v + 1]; } return best; };
  const ry = half('y'), rx = half('x'), [k, at] = ry[0] <= rx[0] + px.length * 0.25 ? ['y', ry[1]] : ['x', rx[1]];
  return rows.map((r, y) => [...r].map((c, x) => ('123'.includes(c) && (k === 'y' ? y : x) >= at ? +c + 3 : c)).join(''));
}
export function itemVox(name, color = 'red', color2) {
  const [a, b, c] = TINT[color] || TINT.red, [d, e, f] = TINT[color2] || [a, b, c];
  return fromPixels(color2 ? duo(rowsOf(name)) : rowsOf(name), { ...PAL, 1: a, 2: b, 3: c, 4: d, 5: e, 6: f }, { depth: 2, puff: ['cross', 'check', 'down', 'swap', 'one', 'key', 'sword', 'fishbone'].includes(name) ? 0 : 1 });
}
