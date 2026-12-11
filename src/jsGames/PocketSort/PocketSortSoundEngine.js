/**
 * PocketSortSoundEngine.js
 * Tiếng + nhạc Coin Merge / BABY DRAGON BANQUET — cc.audioEngine (tiếng), jsb.AudioEngine (nhạc lặp liền).
 *
 * 04/11: tiếng THẬT (ZPS / ElevenLabs, res/PocketSort/snd) cho máy native — xem khối "TIẾNG THẬT" và "NHẠC NỀN
 * LẶP LIỀN" cuối file. Bộ sóng 8-bit tự sinh bên dưới vẫn giữ làm đường lùi (web, tiếng không có file, file thiếu).
 * Phần chữ dưới đây là ghi chép thiết kế của bộ sóng 8-bit (vẫn đúng ý đồ: cao độ theo bậc, ngũ cung).
 *
 * Khung bám BrickQuestSoundEngine: IIFE, 22050 Hz mono, bộ mã WAV viết tay, primitive
 * _square/_sine/_sweep/_noise/_tri/_silence/_concat/_mix, đường native ghi .wav ra thư
 * mục ghi được rồi preloadEffect, đường web dựng AudioBuffer.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * BÀI TOÁN ÂM THANH CỦA GAME NÀY KHÁC HẲN BRICK QUEST
 *
 * Brick Quest phải chống MẬT ĐỘ (vài trăm tiếng chạm mỗi lượt). Coin Sort thì ngược
 * lại: cả ván chỉ 40-90 nước đi, mỗi nước cách nhau một hai giây. Vấn đề ở đây là
 * SỰ TRỐNG RỖNG — người chơi ngồi suy nghĩ trong im lặng, mỗi tiếng phát ra đều nghe
 * rõ mồn một và bị soi kỹ.
 *
 * Nên hai quyết định ngược hẳn Brick Quest:
 *
 *  • Tiếng thả coin đi theo BẬC coin (14 cao độ). Mỗi nước đi là một nốt khác nhau
 *    tuỳ màu coin vừa chuyển, nên chuỗi nước đi tự thành một giai điệu ngẫu nhiên.
 *    Thang ngũ cung trải ba quãng tám: bậc nào ghép bậc nào cũng không ra quãng
 *    nghịch, chơi cả tiếng đồng hồ vẫn không chói.
 *
 *  • Tiếng "ô hoàn thành" phải TO và DÀI hẳn ra. Nó là phần thưởng duy nhất trong
 *    một ván 60 nước; làm nó khẽ như tiếng thả coin là vứt mất khoảnh khắc duy nhất
 *    người chơi thấy mình thắng.
 *
 * Có một tiếng cần nói riêng: 'tick'. Màn tính giờ mà không có tiếng đếm thì người
 * chơi phải liếc đồng hồ, mà mắt đang bận nhìn bàn. 10 giây cuối kêu tick mỗi giây —
 * tai rảnh, để tai làm việc đó.
 */
var PocketSortSoundEngine = (function () {

    // ── CONFIG ──────────────────────────────────────────────
    var SR       = 22050;
    var isNative = !!(typeof cc !== 'undefined' && cc.sys && cc.sys.isNative);

    // ── WAV ENCODER ─────────────────────────────────────────
    function _writeStr(view, offset, str) {
        for (var i = 0; i < str.length; i++)
            view.setUint8(offset + i, str.charCodeAt(i));
    }

    function _toWAV(samples) {
        var n   = samples.length;
        var buf = new ArrayBuffer(44 + n * 2);
        var v   = new DataView(buf);
        _writeStr(v, 0,  'RIFF');
        v.setUint32( 4,  36 + n * 2, true);
        _writeStr(v, 8,  'WAVE');
        _writeStr(v, 12, 'fmt ');
        v.setUint32(16,  16,     true);
        v.setUint16(20,  1,      true);
        v.setUint16(22,  1,      true);
        v.setUint32(24,  SR,     true);
        v.setUint32(28,  SR * 2, true);
        v.setUint16(32,  2,      true);
        v.setUint16(34,  16,     true);
        _writeStr(v, 36, 'data');
        v.setUint32(40,  n * 2,  true);
        for (var i = 0; i < n; i++) {
            var s = Math.max(-1, Math.min(1, samples[i]));
            v.setInt16(44 + i * 2, Math.round(s * 32767), true);
        }
        return new Uint8Array(buf);
    }

    // ── SAMPLE PRIMITIVES ────────────────────────────────────
    function _square(freq, dur, vol, env) {
        var n      = Math.floor(SR * dur);
        var s      = new Float32Array(n);
        var period = SR / freq;
        for (var i = 0; i < n; i++) {
            var v2 = (i % period < period / 2) ? vol : -vol;
            s[i]   = v2 * (env ? Math.max(0, 1 - i / n) : 1);
        }
        return s;
    }

    function _sine(f0, f1, dur, vol) {
        var n   = Math.floor(SR * dur);
        var s   = new Float32Array(n);
        var phi = 0;
        for (var i = 0; i < n; i++) {
            var t    = i / n;
            var freq = f0 + (f1 - f0) * t;
            phi += (2 * Math.PI * freq) / SR;
            s[i] = Math.sin(phi) * vol * (1 - t);
        }
        return s;
    }

    function _sweep(f0, f1, dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            var t      = i / n;
            var freq   = f0 + (f1 - f0) * t;
            var period = SR / freq;
            s[i] = ((i % period < period / 2) ? vol : -vol) * (1 - t);
        }
        return s;
    }

    function _noise(dur, vol) {
        var n = Math.floor(SR * dur);
        var s = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            s[i] = (Math.random() * 2 - 1) * vol * (1 - i / n);
        }
        return s;
    }

    function _tri(freq, dur, vol) {
        var n      = Math.floor(SR * dur);
        var s      = new Float32Array(n);
        var period = SR / freq;
        for (var i = 0; i < n; i++) {
            var phase = (i % period) / period;
            s[i] = vol * (phase < 0.5 ? (4 * phase - 1) : (3 - 4 * phase)) *
                   Math.max(0, 1 - i / n);
        }
        return s;
    }

    function _silence(dur) {
        return new Float32Array(Math.floor(SR * dur));
    }

    function _concat(arrays) {
        var total = 0, k;
        for (k = 0; k < arrays.length; k++) total += arrays[k].length;
        var out = new Float32Array(total);
        var off = 0;
        for (k = 0; k < arrays.length; k++) {
            out.set(arrays[k], off);
            off += arrays[k].length;
        }
        return out;
    }

    function _mix(a, b) {
        var n   = Math.max(a.length, b.length);
        var out = new Float32Array(n);
        for (var i = 0; i < n; i++) {
            out[i] = (i < a.length ? a[i] : 0) + (i < b.length ? b[i] : 0);
        }
        return out;
    }

    // ── SOUND DEFINITIONS ────────────────────────────────────
    var _defs = {

        // Nhấc dải coin lên khỏi ngón tay. Rất khẽ và rất ngắn: nó chỉ xác nhận
        // "máy đã nhận cú chạm", không phải một sự kiện.
        pick: function () {
            return _tri(660, 0.035, 0.075);
        },

        // Thả vào ô KHÔNG hợp lệ. Quãng hai thứ chồng nhau — quãng nghịch duy nhất
        // trong cả file, cố ý: tai nghe ra "sai" mà không cần học.
        deny: function () {
            return _mix(_square(180, 0.10, 0.09, true), _square(190, 0.10, 0.09, true));
        },

        // Nhả coin về chỗ cũ vì người chơi kéo ra ngoài rồi thả. Khác 'deny': đây
        // không phải lỗi, chỉ là đổi ý. Tiếng đi xuống, nhẹ, không có gai.
        cancel: function () {
            return _tri(392, 0.06, 0.07);
        },

        // Lật một coin úp mặt. Tiếng rít ngắn đi lên = "vừa biết thêm một thứ".
        reveal: function () {
            return _mix(_sweep(500, 1200, 0.07, 0.10), _noise(0.025, 0.035));
        },

        // Ô đủ 10 coin cùng bậc, cả chồng bay đi. Phần thưởng chính của ván, phải
        // nổi hẳn: ba nốt đi lên trong hợp âm trưởng, cộng nhiễu cho có sức nặng.
        sorted: function () {
            return _concat([
                _mix(_tri(523, 0.07, 0.17), _tri(659, 0.07, 0.10)), _silence(0.012),
                _mix(_tri(659, 0.07, 0.18), _tri(784, 0.07, 0.11)), _silence(0.012),
                _mix(_tri(1047, 0.26, 0.22), _tri(1319, 0.26, 0.12))
            ]);
        },

        // Dùng booster. Tiếng "máy móc": quét xuống rồi lên, khác hẳn mọi tiếng coin.
        booster: function () {
            return _concat([
                _sweep(900, 300, 0.09, 0.13), _silence(0.01),
                _sweep(400, 1100, 0.13, 0.15)
            ]);
        },

        // Rewind. Cố ý là 'booster' phát ngược ý: quét LÊN rồi XUỐNG, vì nó là hành
        // động lùi lại — hai booster kia đẩy ván đi tới.
        rewind: function () {
            return _concat([
                _sweep(400, 1000, 0.08, 0.13), _silence(0.01),
                _sweep(900, 260, 0.14, 0.15)
            ]);
        },

        // Thắng màn. Dài nhất trong file, và là chuỗi duy nhất kết trên chủ âm cao.
        win: function () {
            return _concat([
                _tri(523, 0.09, 0.19), _silence(0.02),
                _tri(659, 0.09, 0.19), _silence(0.02),
                _tri(784, 0.09, 0.20), _silence(0.02),
                _mix(_tri(1047, 0.36, 0.22), _tri(1319, 0.36, 0.13))
            ]);
        },

        // Thua. Bốn nốt tụt dần, sóng vuông cho nó khô và dứt khoát.
        lose: function () {
            return _concat([
                _square(440, 0.15, 0.20, true), _silence(0.04),
                _square(349, 0.15, 0.20, true), _silence(0.04),
                _square(294, 0.15, 0.20, true), _silence(0.04),
                _square(196, 0.42, 0.22, true)
            ]);
        },

        // Hồi sinh: mở lại ván. Đi lên mạnh, ngược hẳn tiếng thua vừa nghe trước đó.
        revive: function () {
            return _mix(_sweep(200, 900, 0.30, 0.20), _noise(0.09, 0.07));
        },

        // Tick 10 giây cuối. Khô, ngắn, KHÔNG có đuôi vang — tiếng vang trong nhịp
        // một giây nghe thành tiếng ong ong.
        tick: function () {
            return _square(1400, 0.026, 0.10, true);
        },

        // Vào màn.
        start: function () {
            return _concat([
                _tri(392, 0.07, 0.16), _silence(0.015),
                _tri(587, 0.13, 0.18)
            ]);
        },

        // Bấm nút trong sảnh / hộp thoại.
        tap: function () {
            return _tri(880, 0.028, 0.09);
        },

        // Nhận coin (điểm danh, nhiệm vụ, thưởng thắng màn).
        coin: function () {
            return _concat([
                _tri(1047, 0.04, 0.14), _silence(0.008),
                _tri(1568, 0.09, 0.16)
            ]);
        },

        // Mua hàng trong cửa hàng booster.
        buy: function () {
            return _concat([
                _mix(_tri(659, 0.05, 0.15), _tri(988, 0.05, 0.09)), _silence(0.012),
                _mix(_tri(880, 0.16, 0.18), _tri(1319, 0.16, 0.10))
            ]);
        }
    };

    /**
     * Mười bốn cao độ tiếng thả coin, một cho mỗi bậc.
     *
     * Ngũ cung trưởng (C D E G A) trải ba quãng tám từ C4 tới E6. Bậc thấp = nốt trầm,
     * bậc cao = nốt cao, nên tai tự học được "coin nào đang đi" mà không ai phải dạy.
     * Sóng tam giác chứ không vuông: cả ván nghe cùng một họ tiếng, tam giác mềm hơn.
     *
     * 0.055 s và vol 0.11: to hơn tiếng nhấc (0.075) vì thả mới là nước đi thật sự,
     * nhấc chỉ là chạm tay.
     */
    var PS_DROP_FREQS = [
        262, 294, 330, 392, 440,
        523, 587, 659, 784, 880,
        1047, 1175, 1319, 1568
    ];
    var PS_DROP_COUNT = PS_DROP_FREQS.length;

    function _makeDrop(freq) {
        return function () { return _tri(freq, 0.055, 0.11); };
    }
    for (var di = 0; di < PS_DROP_COUNT; di++) {
        _defs['drop' + di] = _makeDrop(PS_DROP_FREQS[di]);
    }

    // ══ 04/11 "CHƠI THẬT ĐÃ": TIẾNG MỚI GHÉP TỪ CÙNG BỘ 8-BIT ═══════════════════════════════
    //
    // Bản ghép từ chính các primitive trên (đổi cao độ, chồng lớp, đổi nhịp), làm trước khi có tiếng thật. Từ
    // 04/11 máy native phát FILE THẬT (khối "TIẾNG THẬT" bên dưới); sóng ở đây chỉ còn cho web / file thiếu. Mọi
    // tiếng mang TÊN MỚI: bản native ghi .wav MỘT LẦN theo tên rồi dùng lại (isFileExist), sửa công thức dưới tên
    // cũ thì máy đã cài vẫn kêu tiếng cũ.
    //
    //   keng0..13  đồng chạm cọc: chuông tam giác + bội âm sin (thang ngũ cung PS_DROP_FREQS)
    //   charge     cọc 10 đồng "gồng" trước khi nổ: 6 nhịp vuông leo cao + vệt quét
    //   combo2..5  chuỗi gộp: hợp âm rải leo cao theo bậc chuỗi
    //   newtier    bậc mới lần đầu trong ván: kèn bốn nốt
    //   boom       khựng hình (bậc >= 8 / JACKPOT): nổ trầm
    //   hello      rồng chào: hai tiếng "chíp" vút lên
    //   blip       gõ chữ trong bong bóng
    //   whoosh     rồng bay về nóc bàn
    //   press      nhấn nút DROP
    //   gemtick    số gem trong ví đếm lên
    //   goaldone   thẻ mục tiêu xong: dấu tích đập
    //   hint       rồng gợi ý khi người chơi ngồi im
    _defs.charge = function () {
        var parts = [], i;
        for (i = 0; i < 6; i++) {
            parts.push(_square(330 + i * 130, 0.03, 0.045 + i * 0.008, true));
            parts.push(_silence(0.008));
        }
        return _mix(_concat(parts), _sweep(200, 760, 0.24, 0.03));
    };
    _defs.newtier = function () {
        return _concat([
            _tri(784, 0.07, 0.16), _silence(0.01),
            _tri(988, 0.07, 0.17), _silence(0.01),
            _tri(1175, 0.07, 0.18), _silence(0.01),
            _mix(_tri(1568, 0.32, 0.20), _tri(2093, 0.32, 0.07))
        ]);
    };
    _defs.boom = function () {
        return _mix(_noise(0.20, 0.12), _sweep(180, 50, 0.22, 0.14));
    };
    _defs.hello = function () {
        return _concat([
            _sweep(520, 880, 0.07, 0.07), _silence(0.035),
            _mix(_sweep(660, 1180, 0.11, 0.08), _tri(1320, 0.11, 0.04))
        ]);
    };
    _defs.blip = function () { return _square(1180, 0.016, 0.028, true); };
    _defs.whoosh = function () { return _mix(_noise(0.26, 0.05), _sweep(260, 1000, 0.26, 0.035)); };
    _defs.press = function () { return _mix(_tri(220, 0.05, 0.12), _noise(0.03, 0.04)); };
    _defs.gemtick = function () { return _tri(1760, 0.02, 0.05); };
    _defs.goaldone = function () {
        return _concat([
            _mix(_tri(1047, 0.05, 0.15), _noise(0.02, 0.05)), _silence(0.01),
            _mix(_tri(1568, 0.16, 0.17), _tri(2093, 0.16, 0.06))
        ]);
    };
    _defs.hint = function () {
        return _concat([_tri(880, 0.06, 0.08), _silence(0.02), _tri(1175, 0.09, 0.09)]);
    };
    function _makeKeng(freq) {
        return function () { return _mix(_tri(freq, 0.10, 0.085), _sine(freq * 2, freq * 2, 0.07, 0.03)); };
    }
    function _makeCombo(n) {
        return function () {
            var parts = [], i, s = 5 + (n - 2) * 2;
            for (i = 0; i < n; i++) {
                parts.push(_tri(PS_DROP_FREQS[Math.min(PS_DROP_COUNT - 1, s + i * 2)], 0.05, 0.13));
                parts.push(_silence(0.008));
            }
            var top = PS_DROP_FREQS[Math.min(PS_DROP_COUNT - 1, s + n * 2)];
            parts.push(_mix(_tri(top, 0.20, 0.17), _tri(Math.min(3200, top * 2), 0.20, 0.05)));
            return _concat(parts);
        };
    }
    for (di = 0; di < PS_DROP_COUNT; di++) _defs['keng' + di] = _makeKeng(PS_DROP_FREQS[di]);
    for (di = 2; di <= 5; di++) _defs['combo' + di] = _makeCombo(di);

    // ══ TIẾNG THẬT (04/11, ZPS / ElevenLabs) ═════════════════════════════════════════════════════════════════════
    //
    // Anh 04/11: "gen music/sound cho tôi nhé, phải đảm bảo mang lại cảm xúc tốt nhất cho user". 50 tiếng + 1 bài nhạc
    // trong res/PocketSort/snd/, dựng bằng scratch-mh/cm-reskin-art/audio/mk_sound.py từ 22 take ZPS (65 credit, prompt ở
    // audio/zps_prompts.md, tờ nghe xem/am_thanh_coin_merge.mp3). OGG mono 32 kHz; tiếng nào cũng < 128 KB nên AudioEngine
    // giải mã sẵn ra PCM, phát không trễ.
    //  • keng0..13: "tóc" đĩa ngọc + "ting" đồng + nốt chuông ngũ cung C5..G7 -> chuỗi đồng chạm cọc thành giai điệu.
    //  • drop0..13 -> 3 bản tiếng vút (swish0..2) theo bậc; combo2..5 / newtier / unlock: chuỗi nốt chuông.
    //  • Sóng tự sinh ở trên vẫn giữ: web, hai tiếng không có file (tick, start) và file thiếu trên máy.
    var SND_DIR = 'res/PocketSort/snd/';
    // tên tiếng (khoá của _play) -> file s_<tên>.ogg
    var FILES = {
        pick: 'lift', cancel: 'cancel', deny: 'deny', tap: 'tap', press: 'press', blip: 'blip',
        reveal: 'reveal', sorted: 'burst', charge: 'charge', boom: 'boom', jackpot: 'jackpot', newtier: 'newtier',
        coin: 'gem', gemtick: 'gemtick', goaldone: 'goaldone', buy: 'unlock',
        booster: 'swap', magnet: 'magnet', rewind: 'rewind',
        hello: 'hello', hint: 'hint', whoosh: 'whoosh', ooh: 'ooh', sad: 'sad',
        win: 'perfect', lose: 'lose', revive: 'revive', welcome: 'welcome', rain: 'rain'
    };
    for (di = 0; di < PS_DROP_COUNT; di++) {
        FILES['keng' + di] = 'keng' + di;
        FILES['drop' + di] = 'swish' + (di < 5 ? 0 : (di < 10 ? 1 : 2));
    }
    for (di = 2; di <= 5; di++) FILES['combo' + di] = 'combo' + di;

    // thời lượng file (ms, đo từ res/PocketSort/snd) — chỉ dùng để đếm số tiếng đang kêu
    var DUR = {
        blip: 35, boom: 950, burst: 1475, cancel: 400, charge: 333, combo2: 615, combo3: 680, combo4: 905,
        combo5: 970, deny: 319, gem: 700, gemtick: 60, goaldone: 659, hello: 820, hint: 1050, jackpot: 2515,
        keng: 263, lift: 635, lose: 3600, magnet: 803, newtier: 965, ooh: 837, perfect: 4500, press: 214,
        rain: 1816, reveal: 300, revive: 3022, rewind: 477, sad: 1270, swap: 450, swish0: 477, swish1: 425,
        swish2: 378, tap: 100, unlock: 750, welcome: 5000, whoosh: 535
    };

    // Tiếng mới không có sóng tự sinh riêng: web / thiếu file thì mượn tiếng gần nhất (null = im).
    var ALT = { rain: 'drop7', magnet: 'booster', jackpot: 'boom', welcome: 'start', ooh: null, sad: null };

    // ── giới hạn chồng tiếng ──
    // Tối đa MAX_V tiếng cùng lúc, cùng một họ tiếng (keng0..13 là một họ) cách nhau dưới GAP_MS thì bỏ. Một cú DROP
    // rơi tới 30 đồng, mỗi đồng một tiếng keng, cộng tiếng mưa đồng: phát hết thì chồng khít thành tiếng ồn, lại ngốn
    // kênh của AudioEngine (hết kênh thì nhạc nền không mở được bản nối vòng). Tiếng "chính" (HI: gộp, chuỗi, bậc mới,
    // jackpot, nhạc kết, rồng...) không bao giờ bị bỏ: hết chỗ thì lấy chỗ của tiếng sắp tắt nhất.
    // Một tiếng chỉ "chiếm chỗ" OCC_MAX ms đầu (đuôi tắt dần không tính); keng 150 ms: nước 10 đồng đặt cách nhau
    // 40 ms chỉ chồng tối đa 4 tiếng, không bao giờ bị cắt nốt.
    var MAX_V = 6, GAP_MS = 30, OCC_MAX = 600;
    var OCC = { keng: 150, drop: 250 };
    var HI = { sorted: 1, charge: 1, boom: 1, jackpot: 1, newtier: 1, combo: 1, win: 1, lose: 1, revive: 1,
               welcome: 1, hello: 1, hint: 1, ooh: 1, sad: 1, buy: 1, magnet: 1, booster: 1, rewind: 1, goaldone: 1 };
    var _ends = [], _fam = {}, _occ = {}, _hi = {}, _last = {};
    for (di = 0; di < MAX_V; di++) _ends.push(0);

    var _paths = {};
    var _ready = false;

    function _initNative() {
        if (_ready) return;
        var name, i, f, fam, pre = {}, nFile = 0, nSyn = 0;

        // 1) file thật (mỗi file nạp sẵn một lần: drop0..4 dùng chung swish0)
        for (name in FILES) {
            if (!FILES.hasOwnProperty(name)) continue;
            f = SND_DIR + 's_' + FILES[name] + '.ogg';
            if (!jsb.fileUtils.isFileExist(f)) continue;
            _paths[name] = f;
            if (!pre[f]) {
                pre[f] = 1;
                nFile++;
                try { cc.audioEngine.preloadEffect(f); } catch (e) {}
            }
        }

        // 2) sóng tự sinh cho tiếng còn thiếu file. Ghi .wav MỘT LẦN theo tên rồi dùng lại (isFileExist).
        var dir = jsb.fileUtils.getWritablePath() + 'pocketsort_sounds/', made = false;
        var names = Object.keys(_defs);
        for (i = 0; i < names.length; i++) {
            name = names[i];
            if (_paths[name]) continue;
            if (!made) { made = true; try { jsb.fileUtils.createDirectory(dir); } catch (e) {} }
            var path = dir + 'ps_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    jsb.fileUtils.writeDataToFile(_toWAV(_defs[name]()), path);
                } catch (e) {
                    cc.log('PocketSortSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            nSyn++;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }

        // 3) tiếng mới mà thiếu file: mượn tiếng gần nhất
        for (name in ALT) {
            if (ALT.hasOwnProperty(name) && !_paths[name] && ALT[name] && _paths[ALT[name]]) _paths[name] = _paths[ALT[name]];
        }

        // 4) bảng phụ của bộ giới hạn — dựng sẵn, _play không tạo gì mới
        for (name in _paths) {
            if (!_paths.hasOwnProperty(name)) continue;
            fam = name.replace(/[0-9]+$/, '');
            _fam[name] = fam;
            _hi[name] = HI[fam] ? 1 : 0;
            var d = DUR[FILES[name]] || DUR[fam] || 300;
            _occ[name] = Math.min(OCC_MAX, OCC[fam] || d);
            _last[fam] = 0;
        }
        _ready = true;
        cc.log('PocketSortSound: native audio ready, ' + nFile + ' file + ' + nSyn + ' song tu sinh');
    }

    // ── WEB AUDIO (browser) FALLBACK ─────────────────────────
    var _webCtx = null;
    function _ensureWebCtx() {
        if (_webCtx) return _webCtx;
        try {
            var AC = window.AudioContext || window.webkitAudioContext;
            if (AC) _webCtx = new AC();
        } catch (e) {}
        return _webCtx;
    }

    function _playWeb(name) {
        var key = _defs[name] ? name : ALT[name];
        if (!key || !_defs[key]) return;
        var ctx = _ensureWebCtx();
        if (!ctx) return;
        try {
            var samples = _defs[key]();
            var buf     = ctx.createBuffer(1, samples.length, SR);
            buf.getChannelData(0).set(samples);
            var src = ctx.createBufferSource();
            var g   = ctx.createGain();
            g.gain.value = 0.7;
            src.buffer = buf;
            src.connect(g);
            g.connect(ctx.destination);
            src.start(0);
        } catch (e) {}
    }

    // Tôn trọng công tắc SOUND bên bảng cài đặt (nhạc lẫn tiếng). Thiếu chỗ này thì nút gạt kia chỉ là hình vẽ: tắt
    // tiếng xong vẫn nghe kêu — đúng kiểu "bấm không ăn" mà chủ dự án đã bắt được ở mấy game trước.
    function _soundOn() {
        return !(typeof PSProfile !== 'undefined' && PSProfile.setting && !PSProfile.setting('sound'));
    }

    function _play(name) {
        if (!_soundOn()) return;
        if (!isNative) { _playWeb(name); return; }
        if (!_ready) return;
        var p = _paths[name];
        if (!p) return;
        var now = Date.now(), fam = _fam[name], slot = -1, early = 0, i;
        if (now - _last[fam] < GAP_MS) return;
        for (i = 0; i < MAX_V; i++) {
            if (_ends[i] <= now) { slot = i; break; }
            if (_ends[i] < _ends[early]) early = i;
        }
        if (slot < 0) {
            if (!_hi[name]) return;
            slot = early;
        }
        _ends[slot] = now + _occ[name];
        _last[fam] = now;
        try { cc.audioEngine.playEffect(p, false); } catch (e) {}
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Chép bộ lặp của RoyalMatchSound (Farm Match, anh 02/11: "80s và phải loop mượt mà, không khựng ở đoạn loop").
     *
     * m_banquet.ogg = vòng M_LOOP giây (32 ô nhịp ở 96 BPM, điểm A / B tìm bằng phổ + sóng: km-reskin/tools/audio_loop80.py,
     * phổ 0,893, sóng 0,609) + 1,5 s nhạc thật nối sau B. Không dùng play2d(.., loop = true): trên Android đó là OpenSL
     * URI player -> MediaPlayer.setLooping, hết file mới tua về 0 và giải mã lại, chỗ nối hở một quãng. Tự lặp bằng
     * HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc M_LOOP: mở bản `nxt` âm lượng 0, cho chạy tới vị trí M_WARM
     *     trong nhạc (bộ giải mã đã ấm) rồi dừng, nhớ vị trí p của nó;
     *  2. cur tới M_LOOP + p - lat: resume nxt — từ đây hai bản phát cùng một chỗ trong nhạc (đuôi sau B giống
     *     đầu vòng A); trong M_XF giây hạ cur, nâng nxt (cùng pha nên hoà tuyến tính), xong thì stop cur, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (khoá chung mọi game casual).
     * ĐÃ THỬ canh lại (pause nxt rồi resume lần nữa khi lệch > 12 ms) ở Farm Match: lần resume thứ hai trễ thêm
     * 40-60 ms mỗi lần — đừng làm lại.
     *
     * Thêm so với RoyalMatchSound:
     *  • musicHold(on, key): 'pause' = hộp LEAVE GAME? (cc.director.pause dừng scheduler, _mTick đứng mà nhạc vẫn chạy
     *    — để lâu thì bản đang phát chạy hết file mà không ai nối), 'ad' = đang chiếu quảng cáo. Giữ = âm lượng 0 + pause:
     *    app ra nền rồi vào lại thì AudioEngine::resumeAll (AppDelegate) mở lại MỌI bản đang dừng, âm lượng 0 thì vẫn câm;
     *    _mTick thấy bản nào tự chạy lại trong lúc giữ thì dừng tiếp. Bỏ giữ: resume, giữ lâu (> 0,3 s) thì lên dần.
     *  • Bản chờ (st 2) bị resumeAll mở ra thì _mTick dừng lại (âm lượng 0 nên không nghe thấy).
     *  • Công tắc SOUND tắt cả nhạc: tắt = hạ dần rồi dừng hẳn; bật lại giữa ván = phát lại từ đầu vòng, lên dần.
     * Không có jsb.AudioEngine (web / test): cc.audioEngine.playMusic(.., true).
     */
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var M_PATH = SND_DIR + 'm_banquet.ogg';
    var M_LOOP = 2559961 / 32000;         // mk_sound.py in "vong 79.9988 s (mau 2559961)"
    // M_WARM: bản sau dừng ở p ~ M_WARM giây trong nhạc. Đầu vòng là quãng ngân đều -23..-26 dB tới phách 0,60 s
    // (-12 dB); dừng ở 0,36 s thì chỗ hoà [p, p + M_XF] nằm gọn trong quãng ngân dù p trễ thêm tới 100 ms.
    var M_PREP = 3.0, M_WARM = 0.36, M_XF = 0.12;
    var _m = { req: 0, want: 0, lv: 0, dk: 1, duckTo: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0,
               ds: [], meas: false, last: 0, tc: 0, dt: 1 / 60, iv: null, fb: false, scenes: 0,
               holds: {}, held: false, heldAt: 0 };

    var LAT_KEY = 'casual_music_lat2';     // độ bù đã học, chung mọi game casual (cùng đường âm thanh)
    try {
        var _ls = cc.sys.localStorage.getItem(LAT_KEY);
        if (_ls !== null && _ls !== '' && !isNaN(+_ls)) _m.lat = Math.max(-0.25, Math.min(0.25, +_ls));
    } catch (e) {}

    function _mSetVol(id, v) { if (id >= 0) { try { AE.setVolume(id, v); } catch (e) {} } }
    function _mKill(id) { if (id >= 0) { try { AE.stop(id); } catch (e) {} } }
    function _mAlive(id) { try { return id >= 0 && AE.getState(id) > 0; } catch (e) { return false; } }
    function _mPlaying(id) { try { return id >= 0 && AE.getState(id) === 1; } catch (e) { return false; } }

    function _mPauseIfPlaying(id) { if (_mPlaying(id)) { try { AE.pause(id); } catch (e) {} } }
    function _mMute(id) { _mSetVol(id, 0); }
    function _mPause(id) { try { AE.pause(id); } catch (e) {} }
    function _mResumeOne(id) { try { AE.resume(id); } catch (e) {} }   // bản đang phát: AudioEngine bỏ qua
    function _mRestore(id) { _mSetVol(id, _m.lv * _m.dk); }

    /** Các bản đang "phát" theo vai (st 2: nxt đang dừng sẵn chờ mốc nối, không tính). */
    function _mEach(fn) {
        if (_m.cur >= 0) fn(_m.cur);
        if (_m.nxt >= 0 && (_m.st === 1 || _m.st === 3)) fn(_m.nxt);
    }

    function _mTick() {
        var now = Date.now();
        if (_m.held) {
            // resumeAll (app vào lại) mở bản đang giữ: dừng tiếp, vẫn âm lượng 0
            _mEach(_mPauseIfPlaying);
            if (_m.st === 2) _mPauseIfPlaying(_m.nxt);
            _m.last = 0;
            return;
        }
        var dt = _m.last ? Math.min(0.1, (now - _m.last) / 1000) : 1 / 60;
        _m.last = now;
        _m.dt += (dt - _m.dt) * 0.2;
        // âm lượng: lv tiến về want (vào / ra ~0,4 s), dk = hạ nhạc lúc nhạc kết / jackpot kêu
        var dk = now < _m.duckTo ? 0.3 : 1;
        _m.lv += Math.max(-dt * 1.25, Math.min(dt * 1.25, _m.want - _m.lv));
        _m.dk += Math.max(-dt * 4, Math.min(dt * 1.5, dk - _m.dk));
        var v = _m.lv * _m.dk;
        if (_m.want <= 0 && _m.lv <= 0.001) { _mStop(); return; }

        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('PocketSortSound nhac: ban dang phat tat o ' + Math.round(_m.tc * 1000) + ' ms, st ' + _m.st +
                   ', ban sau ' + (_mAlive(_m.nxt) ? 'con' : 'khong'));
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.cur = _m.nxt;
            } else {
                _mKill(_m.nxt);
                _m.cur = AE.play2d(M_PATH, false, v);
            }
            _m.nxt = -1; _m.st = 0;
            return;
        }
        var tc = AE.getCurrentTime(_m.cur);
        _m.tc = tc;
        if (_m.st === 0) {
            _mSetVol(_m.cur, v);
            if (tc >= M_LOOP - M_PREP) {
                // hết chỗ (24 bản AudioEngine) thì play2d trả -1: thử lại khung sau, đừng nối với bản không có
                var id = AE.play2d(M_PATH, false, 0);
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            _mSetVol(_m.cur, v);
            // dừng bản sau khi nó ĐÃ CHẠY tới M_WARM trong nhạc, không đếm bằng đồng hồ (Pie64 02/11: mở bản mới lúc
            // nhanh lúc chậm). Quá M_PREP - 0,5 s vẫn chưa tới (máy kẹt) thì dừng luôn cho kịp mốc.
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) {}
            if (tn >= M_WARM || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            _mSetVol(_m.cur, v);
            // bản chờ bị resumeAll mở lại (app vừa vào lại): dừng tiếp, vị trí mới đọc ngay dòng dưới
            _mPauseIfPlaying(_m.nxt);
            // đọc lại vị trí bản chờ mỗi khung: ngay sau pause() số đọc còn cũ (Pie64 02/11: bản sau vào sớm ~30 ms)
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) {}
            // mốc rơi vào nửa khung tới thì resume ngay khung này (lệch tối đa nửa khung)
            if (tc + _m.dt * 0.5 >= M_LOOP + _m.p - _m.lat) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.st = 3; _m.rt = now; _m.ds.length = 0; _m.meas = false;
            }
        } else {
            var el = now - _m.rt, f = Math.min(1, el / (M_XF * 1000));
            _mSetVol(_m.nxt, v * f);
            _mSetVol(_m.cur, v * (1 - f));
            if (!_m.meas && el >= 60) _m.ds.push((tc - M_LOOP) - AE.getCurrentTime(_m.nxt));
            if (!_m.meas && el >= 180 && _m.ds.length) {
                _m.ds.sort(function (x, y) { return x - y; });
                var d = _m.ds[_m.ds.length >> 1];
                // lat âm = resume muộn hơn; mỗi vòng học tối đa 30 ms (lệch lớn thường là sự cố một lần)
                _m.lat = Math.max(-0.25, Math.min(0.25, _m.lat + 0.4 * Math.max(-0.03, Math.min(0.03, d))));
                _m.meas = true;
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) {}
                cc.log('PocketSortSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' +
                       Math.round(_m.lat * 1000) + ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
            }
            if (f >= 1 && _m.meas) {
                _mKill(_m.cur);
                _m.cur = _m.nxt; _m.nxt = -1; _m.st = 0;
            }
        }
    }

    function _mStop() {
        if (_m.iv !== null) { clearInterval(_m.iv); _m.iv = null; }
        _mKill(_m.cur); _mKill(_m.nxt);
        _m.cur = _m.nxt = -1; _m.st = 0; _m.lv = 0; _m.last = 0; _m.tc = 0;
        _m.holds = {}; _m.held = false;
        if (_m.fb) { try { cc.audioEngine.stopMusic(true); cc.audioEngine.setMusicVolume(1); } catch (e) {} _m.fb = false; }
    }

    /** Áp `want` = âm lượng xin (music(vol)) nếu SOUND đang bật, không thì 0 (tắt dần). */
    function _mApply() {
        var vol = _soundOn() ? _m.req : 0;
        _m.want = vol;
        if (!isNative) return;
        if (!AE) {
            try {
                cc.audioEngine.setMusicVolume(vol);
                if (vol > 0 && !_m.fb) { cc.audioEngine.playMusic(M_PATH, true); _m.fb = true; }
                else if (vol <= 0 && _m.fb) { cc.audioEngine.stopMusic(true); _m.fb = false; }
            } catch (e) {}
            return;
        }
        if (vol > 0 && _m.cur < 0) {
            _m.cur = AE.play2d(M_PATH, false, 0);
            _m.st = 0; _m.lv = 0; _m.last = 0;
        }
        if (_m.cur >= 0 && _m.iv === null) _m.iv = setInterval(_mTick, 0);
    }

    function _mHold(on, key) {
        _m.holds[key || 'pause'] = !!on;
        var h = false, k;
        for (k in _m.holds) { if (_m.holds.hasOwnProperty(k) && _m.holds[k]) h = true; }
        if (h === _m.held) return;
        _m.held = h;
        if (!AE) {
            if (_m.fb) { try { if (h) cc.audioEngine.pauseMusic(); else cc.audioEngine.resumeMusic(); } catch (e) {} }
            return;
        }
        if (_m.cur < 0) return;
        if (h) {
            _m.heldAt = Date.now();
            // câm ngay; còn pause thì: director đã dừng (hộp LEAVE) -> pause ngay vì _mTick đứng; quảng cáo -> để
            // _mTick pause từ khung sau. Không có quảng cáo thì showThen nhả ngay trong cùng lượt: chỉ đổi âm
            // lượng rồi trả lại, không pause / resume (cặp đó trên OpenSL có thể hụt một nhịp đệm).
            _mEach(_mMute);
            if (key === 'pause' || (cc.director.isPaused && cc.director.isPaused())) _mEach(_mPause);
        } else {
            _mEach(_mResumeOne);
            // giữ lâu (quảng cáo, hộp LEAVE mở một lúc) thì lên dần; vừa giữ đã nhả thì trả âm lượng ngay
            if (Date.now() - _m.heldAt > 300) _m.lv = 0;
            else _mEach(_mRestore);
            _m.last = 0;
        }
    }

    function _duck(ms) { _m.duckTo = Date.now() + ms; }

    if (isNative) {
        // Vòng chờ phải CÓ ĐIỂM DỪNG.
        //
        // Bản cũ hỏi mãi 10 lần/giây cho tới khi thấy cc.audioEngine. Thấy được thì
        // không sao — thực tế nó có sẵn ngay nhịp đầu. Nhưng máy nào không có
        // audioEngine (bản engine cắt gọn, hoặc âm thanh bị tắt ở tầng dưới) thì vòng
        // này quay suốt phiên, không ai dừng và cũng không ai biết, vì nó nằm trong
        // IIFE chứ không thuộc layer nào để onExit dọn.
        //
        // 5 giây là quá đủ: init() ở public API vẫn còn đó làm cửa thứ hai, và
        // PocketSortGameLayer.onEnter gọi đúng cửa ấy.
        var _tries = 0;
        var _initTimer = setInterval(function () {
            if (typeof cc !== 'undefined' && cc.audioEngine) {
                clearInterval(_initTimer);
                _initNative();
                return;
            }
            if (++_tries >= 50) clearInterval(_initTimer);
        }, 100);
    }

    // ── PUBLIC API ───────────────────────────────────────────
    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        /**
         * coin = MÃ COIN vừa được thả. Đồng bay đi: tiếng vút, 3 bản theo bậc (thấp / giữa / cao); coin úp không
         * bao giờ đi qua đây (đỉnh luôn được lật trước khi kéo được).
         */
        playDrop: function (coin) {
            var t = psTier(coin) - 1;
            if (t < 0) t = 0;
            if (t > PS_DROP_COUNT - 1) t = PS_DROP_COUNT - 1;
            _play('drop' + t);
        },

        playPick:    function () { _play('pick');    },
        playDeny:    function () { _play('deny');    },
        playCancel:  function () { _play('cancel');  },
        playReveal:  function () { _play('reveal');  },
        playSorted:  function () { _play('sorted');  },
        playBooster: function () { _play('booster'); },
        playRewind:  function () { _play('rewind');  },
        // nhạc kết (PERFECT! / hết chỗ / hồi sinh): hạ nhạc nền đúng bằng độ dài đoạn kết cho nó nổi lên
        playWin:     function () { _duck(4500); _play('win');    },
        playLose:    function () { _duck(3600); _play('lose');   },
        playRevive:  function () { _duck(3000); _play('revive'); },
        playTick:    function () { _play('tick');    },
        playStart:   function () { _play('start');   },
        playTap:     function () { _play('tap');     },
        playCoin:    function () { _play('coin');    },
        playBuy:     function () { _play('buy');     },

        // 04/11 "chơi thật đã" (xem khối tiếng mới ở trên).
        /** Đồng chạm cọc: i = bậc thang 0..13 (cao dần theo thứ tự đồng trong lượt). */
        playKeng: function (i) {
            i = Math.round(i || 0);
            if (i < 0) i = 0;
            if (i > PS_DROP_COUNT - 1) i = PS_DROP_COUNT - 1;
            _play('keng' + i);
        },
        /** Chuỗi gộp xN (2..5, trên 5 kêu như 5). */
        playCombo: function (n) { _play('combo' + Math.max(2, Math.min(5, Math.round(n || 2)))); },
        playCharge:   function () { _play('charge');   },
        playNewTier:  function () { _play('newtier');  },
        playBoom:     function () { _play('boom');     },
        playHello:    function () { _play('hello');    },
        playBlip:     function () { _play('blip');     },
        playWhoosh:   function () { _play('whoosh');   },
        playPress:    function () { _play('press');    },
        playGemTick:  function () { _play('gemtick');  },
        playGoalDone: function () { _play('goaldone'); },
        playHint:     function () { _play('hint');     },

        // 04/11 tiếng thật: chỗ gọi mới
        /** Mưa đồng của nút DROP (một tiếng cho cả lượt; tiếng keng từng đồng chạm đất vẫn đi qua playKeng). */
        playRain:     function () { _play('rain');     },
        /** Nam châm nổ (xoáy chồng + ba tiếng keng hút vào). */
        playMagnet:   function () { _play('magnet');   },
        /** JACKPOT (gộp lên bậc cao nhất) và nhận thưởng x2. */
        playJackpot:  function () { _duck(2600); _play('jackpot'); },
        /** Nhạc chào người mới (rồng con bay vào, _welStart). */
        playWelcome:  function () { _duck(5000); _play('welcome'); },
        /** Rồng lo (bàn gần đầy). */
        playOoh:      function () { _play('ooh');      },
        /** Rồng buồn khi hết chỗ, chồng lên nhạc thua; ms = trễ (0 = ngay). */
        playSad: function (ms) {
            if (!ms) { _play('sad'); return; }
            setTimeout(function () { _play('sad'); }, ms);
        },

        /** Nhạc nền: âm lượng trong ván (PocketSortGameLayer.onEnter 0,5); 0 = tắt dần. */
        music: function (vol) { _m.req = vol; _mApply(); },
        /** Dừng / nhả nhạc theo lý do: 'pause' = cc.director.pause (hộp LEAVE GAME?), 'ad' = quảng cáo. */
        musicHold: function (on, key) { _mHold(on, key); },
        /** Công tắc SOUND vừa đổi: áp ngay cho nhạc; tắt thì cắt luôn tiếng đang kêu. */
        soundChanged: function () {
            _mApply();
            if (!_soundOn() && isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        },
        /**
         * PocketSortGameLayer onEnter / onExit. Dựng lại ván (startGame) là runScene cảnh mới cùng lớp (onExit cũ rồi
         * onEnter mới): hết một nhịp mà không còn cảnh Coin Merge nào thì đã ra portal -> tắt nhạc, không để bản mồ côi.
         */
        sceneEnter: function () { _m.scenes++; },
        sceneExit: function () {
            _m.scenes--;
            setTimeout(function () { if (_m.scenes <= 0) { _m.scenes = 0; _m.req = 0; _m.want = 0; _mStop(); } }, 0);
        },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
