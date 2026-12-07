// FILE: src/jsGames/PixelFist/PFData.js
/**
 * PFData — số liệu game đối kháng 1v1 (thể loại arcade thập niên 90, dàn võ sĩ tự thiết kế): hằng số trận, đòn thường
 * dùng chung, chiêu riêng 9 võ sĩ, sàn đấu, tính cách AI.
 *
 * Toạ độ: đơn vị thế giới (cao màn 500 = 500 đơn vị), x = tâm võ sĩ, y = chiều cao chân so với mặt sàn (0 = đứng đất).
 * Hộp [cx, cy, w, h] = TÂM hộp lệch so với chân võ sĩ (cx dương = phía trước mặt), rộng / cao. Thời gian tính bằng khung
 * 60 / giây: t = [khởi động, ra đòn, hồi]; khung 1..t0 khởi động, t0+1..t0+t1 có hitbox, sau đó hồi.
 *
 * Nút: P đấm, K đá, S nút chiêu (S + hướng = chiêu theo ô: n đứng yên, f tới, b lùi, d xuống, u lên), X tuyệt chiêu.
 * Lệnh tay (hướng tương đối, 6 = phía trước): '236', '214', '623', '63214', '22', '[4]6' (giữ lùi rồi tới), '[2]8',
 * '236236'. lvl: 'M' đỡ được đứng hoặc ngồi, 'L' phải ngồi đỡ, 'H' (đòn trên không / overhead) phải đứng đỡ.
 */
var PFData = (function () {
    var D = {};
    D.STAGE_HALF = 720;        // tường sàn ±720
    D.MAX_SEP = 600;           // hai võ sĩ cách nhau tối đa (khung nhìn cố định)
    D.ROUND_TIME = 60;         // giây
    D.TICK = 60;               // khung / giây đồng hồ
    D.WINS = 2;
    D.MAX_ROUNDS = 5;
    D.METER_MAX = 300;
    D.SUPER_COST = 100;
    D.STUN_MAX = 100;
    D.JUMP_SQUAT = 4;
    D.LAND_REC = 3;
    D.KD_TIME = 40;            // nằm sàn
    D.GETUP = 22;              // đứng dậy (bất tử)
    D.THROW_INV = 8;           // vừa dậy / vừa ra khỏi choáng: không bị ném
    D.THROW_RANGE = 34;        // khe hở giữa hai pushbox tối đa để ném
    D.SUPER_FLASH = 36;        // khựng toàn màn lúc bật tuyệt chiêu
    D.BTN_BUF = 5;             // khung đệm nút
    D.CANCEL_REC = 10;         // trúng / đỡ: còn huỷ sang chiêu tới N khung đầu của pha hồi
    D.DIZZY = 140;
    D.INTRO = 100;
    D.KO_WAIT = 150;

    // hộp thân cỡ 1 (nhân với size võ sĩ)
    D.HURT_STAND = [4, 95, 64, 190];
    D.HURT_CROUCH = [6, 58, 72, 116];
    D.HURT_AIR = [0, 100, 58, 150];
    D.PUSH_W = 56;
    D.PUSH_H = 170;

    // ------------------------------------------------------------ đòn thường dùng chung (cỡ 1)
    D.NORMALS = {
        p1:  { t: [4, 2, 7],   dmg: 30, hs: 13, bs: 9,  push: 2.5, hb: [60, 152, 54, 22],  chain: 'p2', cancel: 1, snd: 'l' },
        p2:  { t: [5, 3, 9],   dmg: 45, hs: 15, bs: 10, push: 3,   hb: [64, 140, 60, 26],  chain: 'p3', cancel: 1, snd: 'm' },
        p3:  { t: [7, 4, 15],  dmg: 70, hs: 18, bs: 12, push: 10,  hb: [76, 134, 72, 32],  cancel: 1, snd: 'h' },
        f6p: { t: [8, 4, 18],  dmg: 80, hs: 18, bs: 12, push: 7,   hb: [76, 142, 74, 30],  cancel: 1, snd: 'h' },
        k1:  { t: [6, 3, 11],  dmg: 50, hs: 15, bs: 10, push: 6,   hb: [82, 96, 84, 24],   chain: 'k2', cancel: 1, snd: 'm' },
        k2:  { t: [8, 4, 17],  dmg: 80, hs: 18, bs: 12, push: 9,   hb: [88, 122, 88, 30],  cancel: 1, snd: 'h' },
        f6k: { t: [11, 4, 19], dmg: 90, hs: 19, bs: 13, push: 9,   hb: [96, 112, 98, 30],  snd: 'h' },
        c2p: { t: [4, 2, 7],   dmg: 25, hs: 12, bs: 8,  push: 4,   hb: [60, 86, 54, 20],   crouch: 1, chain: 'c2p', cancel: 1, snd: 'l' },
        c2k: { t: [5, 2, 9],   dmg: 30, hs: 13, bs: 9,  push: 5,   hb: [74, 16, 76, 20],   crouch: 1, lvl: 'L', cancel: 1, snd: 'l' },
        c3k: { t: [8, 4, 22],  dmg: 70, hs: 0,  bs: 12, push: 6,   hb: [94, 16, 100, 22],  crouch: 1, lvl: 'L', kd: 1, snd: 'h' },
        jp:  { t: [5, 7, 3],   dmg: 60, hs: 16, bs: 11, push: 4,   hb: [48, 84, 56, 44],   air: 1, lvl: 'H', snd: 'm' },
        jk:  { t: [6, 8, 3],   dmg: 70, hs: 17, bs: 12, push: 5,   hb: [58, 52, 74, 38],   air: 1, lvl: 'H', snd: 'h' },
        thr: { t: [3, 2, 22],  grab: { range: -1, dmg: 120, hold: 28, toss: 1 }, snd: 'h' }
    };

    // ------------------------------------------------------------ 9 võ sĩ
    // specials theo thứ tự ưu tiên khi nhiều lệnh cùng khớp (tuyệt chiêu đặt riêng ở sup)
    D.CHARS = [
        {
            id: 'tetsu', name: 'REIJI', from: 'OKINAWA', style: 'KARATE', stage: 'okinawa',
            size: 1.0, hp: 1000, walkF: 3.4, walkB: 2.8, jump: [14, 0.75, 3.6], dmgK: 1.0,
            specials: [
                { id: 'rising', name: 'RISING PALM', cmd: '623', btn: 'P', sp: 'u', t: [3, 10, 22], inv: [1, 6],
                  mv: [[3, 12, 2.5, 13]], air: 1, hb: [40, 170, 50, 80], dmg: 110, kd: 1, jug: 1, hs: 0, bs: 14, push: 6, snd: 'h' },
                { id: 'palm', name: 'PALM WAVE', cmd: '236', btn: 'P', sp: 'n', t: [13, 1, 30],
                  proj: { vx: 6.5, y: 128, w: 44, h: 36, life: 140, dmg: 70, chip: 12, hs: 18, bs: 14, push: 8, hits: 1, anim: 'palm' } },
                { id: 'elbow', name: 'STEP ELBOW', cmd: '214', btn: 'P', sp: 'f', t: [10, 4, 16], mv: [[1, 13, 7, 0]],
                  hb: [62, 140, 56, 34], dmg: 85, hs: 18, bs: 12, push: 8, snd: 'h' }
            ],
            sup: { id: 'sup', name: 'THOUSAND PALMS', cmd: '236236', btn: 'P', t: [6, 20, 30], inv: [1, 12], mv: [[6, 26, 9, 0]],
                   hb: [60, 130, 70, 100], lock: { gap: 70, hits: [[8, 30], [16, 30], [24, 30], [32, 30], [40, 40], [58, 160]] } },
            ai: { kind: 'bal', aa: 'rising', proj: 'palm', rush: 'elbow' }
        },
        {
            id: 'feng', name: 'WEI FENG', from: 'HONG KONG', style: 'TAI CHI', stage: 'hongkong',
            size: 0.95, hp: 950, walkF: 3.8, walkB: 3.2, jump: [14.5, 0.78, 3.9], dmgK: 0.95,
            specials: [
                { id: 'swallow', name: 'SWALLOW KICK', cmd: '623', btn: 'K', sp: 'u', t: [4, 12, 18], inv: [1, 5],
                  mv: [[4, 14, 4, 12]], air: 1, hb: [45, 150, 60, 70], dmg: 55, multi: 6, kd: 1, jug: 1, hs: 0, bs: 12, push: 5, snd: 'h' },
                { id: 'gale', name: 'GALE FAN', cmd: '236', btn: 'P', sp: 'n', t: [11, 1, 26],
                  proj: { vx: 4.5, y: 120, w: 52, h: 60, life: 60, dmg: 60, chip: 10, hs: 22, bs: 14, push: 6, hits: 1, anim: 'gale' } },
                { id: 'cloud', name: 'CLOUD HANDS', cmd: '214', btn: 'P', sp: 'b', t: [2, 20, 14],
                  counter: { from: 2, to: 20, move: 'cloudHit' } },
                { id: 'cloudHit', hidden: 1, t: [3, 3, 18], hb: [56, 130, 70, 90], dmg: 120, kd: 1, hs: 0, bs: 12, push: 8, snd: 'h' }
            ],
            sup: { id: 'sup', name: 'TYPHOON DANCE', cmd: '236236', btn: 'P', t: [5, 22, 28], inv: [1, 10], mv: [[5, 27, 6, 0]],
                   hb: [40, 110, 110, 150], lock: { gap: 80, hits: [[6, 32], [12, 32], [18, 32], [24, 32], [30, 32], [36, 32], [52, 130]] } },
            ai: { kind: 'zone', aa: 'swallow', proj: 'gale', counter: 'cloud' }
        },
        {
            id: 'tank', name: 'KYLE', from: 'U.S.A.', style: 'GRIDIRON', stage: 'stadium',
            size: 1.12, hp: 1100, walkF: 3.0, walkB: 2.4, jump: [13, 0.72, 3.2], dmgK: 1.05,
            specials: [
                { id: 'goal', name: 'GOAL LINE STAND', cmd: '[2]8', btn: 'K', sp: 'u', t: [5, 16, 16], inv: [1, 4],
                  mv: [[5, 20, 3, 14]], air: 1, hb: [30, 140, 90, 90], dmg: 120, kd: 1, jug: 1, hs: 0, bs: 14, push: 6, snd: 'h' },
                { id: 'tackle', name: 'BLITZ TACKLE', cmd: '[4]6', btn: 'P', sp: 'f', t: [8, 18, 20], armor: [1, 14, 1],
                  mv: [[8, 26, 8.5, 0]], hb: [48, 120, 62, 110], dmg: 110, kd: 1, hs: 0, bs: 14, push: 12, snd: 'h' },
                { id: 'hail', name: 'HAIL MARY', cmd: '[4]6', btn: 'K', sp: 'n', t: [14, 1, 28],
                  proj: { vx: 5, vy: 7, g: 0.25, y: 170, w: 40, h: 30, life: 120, dmg: 75, chip: 12, hs: 20, bs: 14, push: 7, hits: 1, anim: 'ball' } }
            ],
            sup: { id: 'sup', name: 'TOUCHDOWN', cmd: '236236', btn: 'P', t: [6, 30, 30], inv: [1, 10], mv: [[6, 36, 10, 0]],
                   hb: [50, 110, 70, 120], lock: { gap: 60, hits: [[20, 60], [40, 60], [70, 230]] } },
            ai: { kind: 'rush', aa: 'goal', proj: 'hail', rush: 'tackle', charge: 1 }
        },
        {
            id: 'batu', name: 'ZANBAT', from: 'MONGOLIA', style: 'BOKH WRESTLING', stage: 'steppe',
            size: 1.18, hp: 1150, walkF: 2.7, walkB: 2.2, jump: [12.5, 0.72, 3.0], dmgK: 1.1,
            specials: [
                { id: 'eagle', name: 'EAGLE SLAM', cmd: '63214', btn: 'P', sp: 'n', t: [4, 3, 30],
                  grab: { range: 96, dmg: 200, hold: 40, toss: 1 } },
                { id: 'stomp', name: 'STEPPE STOMP', cmd: '22', btn: 'P', sp: 'd', t: [16, 1, 22], armor: [1, 10, 1],
                  proj: { vx: 7, y: 12, w: 70, h: 24, life: 40, dmg: 60, chip: 10, hs: 18, bs: 12, push: 6, hits: 1, lvl: 'L', anim: 'quake' } },
                { id: 'bull', name: 'BULL LIFT', cmd: '236', btn: 'K', sp: 'f', t: [12, 14, 24], mv: [[12, 26, 7, 0]],
                  grab: { range: 80, dmg: 140, hold: 30, toss: 1 } }
            ],
            sup: { id: 'sup', name: "KHAN'S FALL", cmd: '236236', btn: 'P', t: [4, 4, 40], inv: [1, 6],
                   grab: { range: 116, dmg: 0, hold: 0 }, lock: { gap: 50, hits: [[30, 80], [60, 100], [100, 190]] } },
            ai: { kind: 'grab', aa: null, grab: 'eagle', rush: 'bull', low: 'stomp' }
        },
        {
            id: 'kanya', name: 'CHANYA', from: 'THAILAND', style: 'MUAY THAI', stage: 'bangkok',
            size: 1.0, hp: 1000, walkF: 3.5, walkB: 2.9, jump: [14, 0.75, 3.7], dmgK: 1.0,
            specials: [
                { id: 'skyknee', name: 'SKYWARD SWITCH', cmd: '623', btn: 'K', sp: 'u', t: [3, 10, 22], inv: [1, 6],
                  mv: [[3, 12, 3, 13.5]], air: 1, hb: [40, 150, 56, 70], dmg: 110, kd: 1, jug: 1, hs: 0, bs: 14, push: 6, snd: 'h' },
                { id: 'clinch', name: 'CLINCH KNEES', cmd: '214', btn: 'P', sp: 'n', t: [5, 3, 26],
                  grab: { range: 86, dmg: 150, hold: 34, toss: 1 } },
                { id: 'elbows', name: 'ELBOW RAIN', cmd: '236', btn: 'P', sp: 'f', t: [8, 12, 16], mv: [[8, 16, 5, 0]],
                  hb: [56, 145, 56, 40], dmg: 50, multi: 6, hs: 18, bs: 12, push: 6, snd: 'm' }
            ],
            sup: { id: 'sup', name: 'EIGHT LIMBS', cmd: '236236', btn: 'K', t: [5, 18, 30], inv: [1, 8], mv: [[5, 23, 9.5, 0]],
                   hb: [58, 130, 70, 100], lock: { gap: 70, hits: [[6, 30], [12, 30], [18, 30], [24, 30], [30, 30], [36, 30], [44, 40], [60, 120]] } },
            ai: { kind: 'rush', aa: 'skyknee', grab: 'clinch', rush: 'elbows' }
        },
        {
            id: 'bram', name: 'BARLOW', from: 'ENGLAND', style: 'BARE-KNUCKLE', stage: 'london',
            size: 1.05, hp: 1020, walkF: 3.6, walkB: 3.0, jump: [13.5, 0.76, 3.5], dmgK: 1.0,
            specials: [
                { id: 'hook', name: 'HOOK UPPER', cmd: '623', btn: 'P', sp: 'u', t: [4, 8, 20], inv: [1, 5],
                  mv: [[4, 10, 2, 9]], air: 1, hb: [40, 165, 50, 70], dmg: 105, kd: 1, jug: 1, hs: 0, bs: 14, push: 6, snd: 'h' },
                { id: 'weave', name: 'BOB & WEAVE', cmd: '214', btn: 'P', sp: 'b', t: [2, 18, 8], duck: [2, 18], pinv: [2, 18],
                  mv: [[2, 12, 3, 0]], cancelFrom: 10 },
                { id: 'cork', name: 'CORKSCREW', cmd: '236', btn: 'P', sp: 'f', t: [10, 5, 18], mv: [[2, 14, 8, 0]],
                  hb: [70, 145, 70, 34], dmg: 100, hs: 20, bs: 14, push: 10, snd: 'h' }
            ],
            sup: { id: 'sup', name: 'KNUCKLE BARRAGE', cmd: '236236', btn: 'P', t: [5, 16, 28], inv: [1, 8], mv: [[5, 21, 9, 0]],
                   hb: [60, 140, 70, 90], lock: { gap: 66, hits: [[5, 26], [10, 26], [15, 26], [20, 26], [25, 26], [30, 26], [35, 26], [40, 26], [56, 130]] } },
            ai: { kind: 'rush', aa: 'hook', rush: 'cork', dodge: 'weave' }
        },
        {
            id: 'zeca', name: 'BRANCO', from: 'BRAZIL', style: 'CAPOEIRA', stage: 'rio',
            size: 1.0, hp: 980, walkF: 3.6, walkB: 3.1, jump: [14.5, 0.76, 3.8], dmgK: 0.98,
            specials: [
                { id: 'martelo', name: 'MARTELO RISING', cmd: '623', btn: 'K', sp: 'u', t: [4, 10, 20], inv: [1, 6],
                  mv: [[4, 14, 3, 12]], air: 1, hb: [45, 155, 60, 80], dmg: 105, kd: 1, jug: 1, hs: 0, bs: 14, push: 6, snd: 'h' },
                { id: 'au', name: 'AU CARTWHEEL', cmd: '214', btn: 'K', sp: 'b', t: [3, 20, 8], pinv: [1, 22], noPush: [1, 23],
                  mv: [[3, 23, 6.5, 0]] },
                { id: 'meia', name: 'MEIA LUA', cmd: '236', btn: 'K', sp: 'f', t: [9, 8, 18], mv: [[9, 17, 4, 0]],
                  hb: [70, 110, 100, 40], dmg: 50, multi: 4, hs: 18, bs: 12, push: 7, snd: 'm' }
            ],
            sup: { id: 'sup', name: 'RODA STORM', cmd: '236236', btn: 'K', t: [5, 22, 30], inv: [1, 8], mv: [[5, 27, 8, 0]],
                   hb: [50, 110, 110, 120], lock: { gap: 80, hits: [[6, 34], [13, 34], [20, 34], [27, 34], [34, 34], [41, 34], [58, 120]] } },
            ai: { kind: 'bal', aa: 'martelo', rush: 'meia', dodge: 'au' }
        },
        {
            id: 'saya', name: 'SAYA', from: 'JAPAN', style: 'NINJUTSU', stage: 'iga',
            size: 0.92, hp: 920, walkF: 4.0, walkB: 3.4, jump: [15, 0.8, 4.0], dmgK: 0.95,
            specials: [
                { id: 'crescent', name: 'CRESCENT FLIP', cmd: '623', btn: 'K', sp: 'u', t: [3, 10, 20], inv: [1, 5],
                  mv: [[3, 12, 2, 13]], air: 1, hb: [40, 160, 60, 80], dmg: 100, kd: 1, jug: 1, hs: 0, bs: 14, push: 6, snd: 'h' },
                { id: 'fox', name: 'FOX FIRE', cmd: '236', btn: 'P', sp: 'n', t: [11, 1, 21],
                  proj: { vx: 7.5, y: 120, w: 36, h: 30, life: 120, dmg: 60, chip: 10, hs: 18, bs: 12, push: 6, hits: 1, anim: 'fox' } },
                { id: 'smoke', name: 'SMOKE STEP', cmd: '214', btn: 'K', sp: 'b', t: [8, 1, 14], inv: [1, 14],
                  tele: { at: 8, behind: 90 } }
            ],
            sup: { id: 'sup', name: 'THOUSAND SHADOWS', cmd: '236236', btn: 'P', t: [4, 16, 30], inv: [1, 10], mv: [[4, 20, 11, 0]],
                   hb: [60, 120, 70, 120], lock: { gap: 70, hits: [[6, 36], [14, 36], [22, 36], [30, 36], [38, 36], [46, 36], [64, 110]] } },
            ai: { kind: 'zone', aa: 'crescent', proj: 'fox', tele: 'smoke' }
        },
        {
            id: 'aurum', name: 'M. BARON', from: '???', style: 'STORM ARTS', stage: 'arena', boss: 1,
            size: 1.2, hp: 1250, walkF: 3.2, walkB: 2.6, jump: [13.5, 0.74, 3.4], dmgK: 1.1,
            specials: [
                { id: 'pillar', name: 'THUNDER PILLAR', cmd: '623', btn: 'P', sp: 'u', t: [5, 12, 24], inv: [1, 10],
                  hb: [40, 150, 70, 260], dmg: 120, kd: 1, jug: 1, hs: 0, bs: 14, push: 6, snd: 'h' },
                { id: 'orb', name: 'STORM ORB', cmd: '236', btn: 'P', sp: 'n', t: [14, 1, 28],
                  proj: { vx: 7, y: 130, w: 60, h: 60, life: 140, dmg: 90, chip: 15, hs: 20, bs: 15, push: 9, hits: 2, anim: 'orb' } },
                { id: 'gild', name: 'GILDED RUSH', cmd: '214', btn: 'K', sp: 'f', t: [10, 6, 18], inv: [1, 10], mv: [[1, 10, 12, 0]],
                  hb: [60, 120, 70, 100], dmg: 110, kd: 1, hs: 0, bs: 14, push: 10, snd: 'h' }
            ],
            sup: { id: 'sup', name: 'JUDGMENT BOLT', cmd: '236236', btn: 'P', t: [6, 30, 30], inv: [1, 14], mv: [[6, 36, 7, 0]],
                   hb: [60, 150, 120, 300], lock: { gap: 80, hits: [[10, 50], [25, 50], [40, 50], [70, 230]] } },
            ai: { kind: 'bal', aa: 'pillar', proj: 'orb', rush: 'gild' }
        }
    ];
    D.ROSTER = ['tetsu', 'feng', 'tank', 'batu', 'kanya', 'bram', 'zeca', 'saya'];   // chọn được; aurum = boss
    D.BOSS = 'aurum';

    D.STAGES = {
        okinawa: { name: 'OKINAWA ROOFTOP' }, hongkong: { name: 'HONG KONG NIGHT MARKET' }, stadium: { name: 'FRIDAY NIGHT STADIUM' },
        steppe: { name: 'STEPPE FESTIVAL' }, bangkok: { name: 'BANGKOK TEMPLE' }, london: { name: 'LONDON DOCKS' },
        rio: { name: 'RIO CARNIVAL' }, iga: { name: 'IGA BAMBOO FOREST' }, arena: { name: 'THE GOLDEN PIT' }
    };

    // ------------------------------------------------------------ dựng sẵn (một lần lúc nạp)
    var BTN = { P: 1, K: 2, S: 4, X: 8 };
    D.BTN = BTN;

    function scaleBox(b, s) { return b ? [b[0] * s, b[1] * s, b[2] * s, b[3] * s] : null; }

    function prep(m, s, ch) {
        var o = {}, k;
        for (k in m) if (m.hasOwnProperty(k)) o[k] = m[k];
        o.T0 = m.t[0]; o.T1 = m.t[0] + m.t[1]; o.TOT = m.t[0] + m.t[1] + m.t[2];
        o.hb = scaleBox(m.hb, s);
        o.lvl = m.lvl || 'M';
        o.dmg = Math.round((m.dmg || 0) * ch.dmgK);
        o.btnMask = m.btn ? BTN[m.btn] : 0;
        if (m.proj) {
            var p = {};
            for (k in m.proj) if (m.proj.hasOwnProperty(k)) p[k] = m.proj[k];
            p.y = p.y * s; p.dmg = Math.round(p.dmg * ch.dmgK); p.lvl = p.lvl || 'M';
            o.proj = p;
        }
        if (m.grab) {
            var g = {};
            for (k in m.grab) if (m.grab.hasOwnProperty(k)) g[k] = m.grab[k];
            g.dmg = Math.round(g.dmg * ch.dmgK);
            o.grab = g;
        }
        if (m.lock) {
            var hits = [];
            for (var i = 0; i < m.lock.hits.length; i++) hits.push([m.lock.hits[i][0], Math.round(m.lock.hits[i][1] * ch.dmgK)]);
            o.lock = { gap: m.lock.gap * s, hits: hits, end: hits[hits.length - 1][0] };
        }
        // tầm đánh để AI ước lượng: mép xa nhất của hitbox / đạn
        o.reach = o.hb ? o.hb[0] + o.hb[2] / 2 : (m.proj ? 900 : (m.grab ? (m.grab.range > 0 ? m.grab.range : 90) : 0));
        if (m.mv) { var dist = 0; for (var j = 0; j < m.mv.length; j++) dist += (m.mv[j][1] - m.mv[j][0] + 1) * m.mv[j][2]; o.reach += Math.max(0, dist); }
        o.anim = m.anim || m.id;
        return o;
    }

    var BY = {};
    for (var i = 0; i < D.CHARS.length; i++) {
        var c = D.CHARS[i], s = c.size;
        c.idx = i;
        c.hurtStand = scaleBox(D.HURT_STAND, s);
        c.hurtCrouch = scaleBox(D.HURT_CROUCH, s);
        c.hurtAir = scaleBox(D.HURT_AIR, s);
        c.pushW = D.PUSH_W * s;
        c.pushH = D.PUSH_H * s;
        c.moves = {};
        for (var n in D.NORMALS) if (D.NORMALS.hasOwnProperty(n)) {
            var nm = D.NORMALS[n];
            var pm = prep(nm, s, c);
            pm.id = n; pm.anim = n; pm.normal = 1;
            pm.btnMask = n.indexOf('p') >= 0 ? BTN.P : BTN.K;          // nút nối chuỗi (p1 -> p2 -> p3 bằng P)
            c.moves[n] = pm;
        }
        c.spList = [];
        for (var j = 0; j < c.specials.length; j++) {
            var sm = prep(c.specials[j], s, c);
            sm.special = 1;
            sm.anim = c.specials[j].id;
            c.moves[sm.id] = sm;
            if (!sm.hidden) c.spList.push(sm);
        }
        var su = prep(c.sup, s, c);
        su.special = 1; su.super = 1; su.anim = 'sup';
        c.moves.sup = su;
        c.supMove = su;
        BY[c.id] = c;
    }
    D.char = function (id) { return BY[id]; };
    return D;
})();
