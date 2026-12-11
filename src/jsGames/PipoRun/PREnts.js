// FILE: src/jsGames/PipoRun/PREnts.js
/**
 * Hành vi quái / vật phẩm / vật thể của engine mới (PRWorld): giữ đúng bộ nấm + rùa của bản hiện tại (anh 11/11/2026:
 * "tôi vẫn muốn nấm và rùa"), luật + số đo bộ cũ ở scratch-mh/pipo2-spec/feel.md §3–4:
 *   bolete    nấm bolete          = quái đi bộ, dẫm bẹp
 *   tortoise  rùa xanh / cam      = dẫm thụt mai, đá mai trượt; o.color 'o' (cam) quay đầu ở mép
 *   heli      rùa chong chóng     = o.mode 'hop' nhảy / 'fly' bay lên xuống; dẫm rụng chong chóng thành tortoise
 *   beetle    bọ thép             = như tortoise nhưng quả lửa không hạ được
 *   flytrap   cây bẫy ruồi        = thò lên khỏi ống theo nhịp, Pipo đứng sát ống thì không lên
 *   lift      bệ                  = o.mode 'updown' / 'side' / 'fall', o.w ô
 *   spring lò xo, firebar thanh lửa xoay, lavablob cục dung nham nhảy, boss vua rùa cá sấu (+ bossfire), helper giọt nước
 *   shroom nấm lớn, flower hoa lửa (ném quả lửa), oneup nấm 1-UP, star sao (bất tử),
 *   vine dây leo, shot quả lửa của Pipo, goal bánh van trên cột cuối màn, castle lâu đài cuối màn.
 * World 2-8 (12/11, thiết kế cũ trong game, vẽ thêm khung plumber-art/v5):
 *   fish      cá nóc xanh / cam   = bơi ngang nhấp nhô trong màn nước (o.color 'o' nhanh hơn); o.leap: cá nhảy khỏi nước
 *   fishgen   máy thả cá nhảy     = Pipo trong đoạn cột tới o.to thì thả cá nhảy vòng cung từ dưới màn
 *   jelly     sứa                 = chìm dần rồi đẩy chéo lên về phía Pipo; không dẫm được
 *   imp       yêu tinh cưỡi mây   = bay theo trên cao, ném trứng gai; tới cột o.to thì bay đi
 *   spikyegg trứng gai -> spiky nhím gai (đi bộ, không dẫm được)
 *   mech      rùa thợ hàn         = đi qua lại quanh chỗ đứng, nhảy, ném cờ lê vòng cung (wrench)
 *   cannon    pháo (ô K)          = bắn rocket về phía Pipo khi Pipo không đứng sát
 * Hàm gọi với this = World; e = vật (x mép trái, y ĐÁY, w / h px). box = hộp va chạm [trái, trên, phải, dưới] tính từ
 * (x, đáy) theo hộp bản cũ: quái nhỏ 3..13 × đáy-10..đáy-4, quái cao 2..14 × đáy-15..đáy-3. Thông số ở PRFeel.
 */
(function () {
    var F = PRFeel, E = PRWorld.ENT;
    var BOX_SMALL = [3, -10, 13, -4], BOX_TALL = [2, -15, 14, -3], BOX_ITEM = [0, -16, 16, 0];

    function flipStep(e) {                       // quái đã bị hất: rơi khỏi màn, không va chạm
        e.y += e.vy; e.x += e.vx;
        e.vy += F.E_GRAV; if (e.vy >= F.E_FALL_CLAMP) e.vy = F.E_FALL_MAX;
        if (e.y > 320) e.on = false;
    }
    PRWorld.flipStep = flipStep;                 // quái đang lộn rơi vẫn rơi tiếp lúc kéo cờ / tính giờ (PRWorld._flyStep)

    // ---------------------------------------------------------------- nấm bolete (§3.1)
    E.bolete = {
        enemy: true, walker: true, box: BOX_SMALL,
        init: function (e) { e.w = 16; e.h = 16; e.dir = -1; },
        step: function (e) {
            if (e.st === 99) { flipStep(e); return; }
            if (e.st === 1) { e.a++; if (--e.t <= 0) e.on = false; return; }   // e.a: khung kể từ lúc bẹp (hình)
            this.walker(e, F.BOLETE_SPEED, false);
            this.bumpOthers(e);
        },
        touch: function (e) {
            if (!e.live || this.starKill(e)) return;
            if (this.isStomp(e)) {
                e.st = 1; e.live = false; e.a = 0; e.t = this._ticks(F.FLAT_TICKS);   // bẹp 22–42 khung theo pha nhịp
                this.bounce(e); this.stompScore(e); this._event('stomp');
            } else this.hurtPlayer(e);
        },
        bumped: function (e) { this.flipKill(e); e.vy = F.BUMP_KILL_VY; this.addScore(100, e.x + 8, e.y - 16); }
    };

    // ---------------------------------------------------------------- rùa xanh / cam (+ bọ thép dùng chung) (§3.2)
    // st 0 bò, 1 vỏ nằm (đếm tới SHELL_WAKE thì ló ra), 2 vỏ trượt, 3 bị cụng lật ngửa đang bay (đáp đất thành vỏ nằm)
    function shellTouch(w, e) {
        var p = w.p;
        if (!e.live || w.starKill(e)) return;
        if (e.st === 0) {
            if (w.isStomp(e)) {
                e.st = 1; e.t = 0; e.vx = 0;
                w.bounce(e); w.stompScore(e); w._event('stomp');
            } else w.hurtPlayer(e);
        } else if (e.st === 1 || e.st === 3) {                       // vỏ nằm: chạm phía nào cũng đá (kể cả rơi lên trên, không nảy)
            e.st = 2; e.t = 0; e.chain = 0; e.vy = 0; e.up = false;
            e.dir = (p.x + 8 < e.x + 8) ? 1 : -1;
            w._chainScore(2 + w.chain, e.x + 8, e.y - 16);
            w._event('kick');
        } else {                                                     // vỏ đang trượt
            if (w.isStomp(e)) {
                e.st = 1; e.t = 0; e.vx = 0; w.bounce(e); w.stompScore(e); w._event('stomp');
            } else if (e.t > F.KICK_GRACE) w.hurtPlayer(e);
        }
    }
    function shellStep(w, e, speed, ledge) {
        if (e.st === 99) { flipStep(e); return; }
        e.t++;
        if (e.st === 0) {
            w.walker(e, speed, ledge, 0, true);
            w.bumpOthers(e);
        } else if (e.st === 1) {
            w.fall(e);
            // hướng bò ra chọn lúc bắt đầu ló (khung ló đã quay đúng hướng), vẫn ngẫu nhiên theo khung như bản cũ
            if (e.t === F.SHELL_WAKE - F.SHELL_PEEK) e.dir = (w.frames & 1) ? 1 : -1;
            if (e.t >= F.SHELL_WAKE) { e.st = 0; e.t = 0; e.up = false; }
        } else if (e.st === 3) {                                     // lật ngửa bay ra xa Pipo, đáp đất thành vỏ nằm
            e.x += e.vx;
            w.fall(e);
            if (e.top) { e.st = 1; e.t = 0; e.vx = 0; }
        } else {
            e.vx = e.dir * F.SHELL_SPEED;
            e.x += e.vx;
            var yb = e.y - 4;
            if (e.dir > 0 ? w.solidAt(e.x + e.w, yb) : w.solidAt(e.x - 0.01, yb)) {
                e.x -= e.vx; e.dir = -e.dir; w._event('bumpwall');
            }
            w.fall(e);
            w.shellHits(e);
        }
    }
    function shellBumped(e) {                                        // cụng gạch dưới chân: lật ngửa thành vỏ, không chết
        var away = e.x + 8 >= this.p.x + 8 ? 1 : -1;
        e.st = 3; e.t = 0; e.vy = F.FLIP_VY; e.vx = away * F.FLIP_VX; e.top = false; e.up = true;
        this.addScore(100, e.x + 8, e.y - 16);
        this._event('kick');
    }
    E.tortoise = {
        enemy: true, walker: true, shell: true, box: BOX_TALL,
        init: function (e) { e.w = 16; e.h = 24; e.dir = -1; e.st = e.o.shell ? 1 : 0; e.up = false; },
        step: function (e) { shellStep(this, e, F.TORT_SPEED, e.o.color === 'o'); },
        touch: function (e) { shellTouch(this, e); },
        bumped: shellBumped
    };
    E.beetle = {
        enemy: true, walker: true, shell: true, noShot: true, box: BOX_SMALL,
        init: function (e) { e.w = 16; e.h = 16; e.dir = -1; e.up = false; },
        step: function (e) { shellStep(this, e, F.TORT_SPEED, false); },
        touch: function (e) { shellTouch(this, e); },
        bumped: shellBumped
    };

    // ---------------------------------------------------------------- rùa chong chóng (§3.3)
    // 'hop': đi -0,5, chạm đất là nhảy vy -3 (g 0,109) -> cao 43 px, chu kỳ 56 khung.
    // 'fly': đứng yên ngang, tâm = chỗ đặt + 48 (đặt thấp: -32), gia tốc 3/256 về tâm, trần 2 -> ±52 px, chu kỳ ~407 khung.
    E.heli = {
        enemy: true, hi: true, box: BOX_TALL,
        init: function (e) {
            e.w = 16; e.h = 24; e.dir = -1;
            e.a = e.y + (e.y - 24 >= 128 ? F.FLY_DROP_HI : F.FLY_DROP);   // tâm bay
            e.b = e.x;
        },
        step: function (e) {
            if (e.st === 99) { flipStep(e); return; }
            e.t++;
            if (e.o.mode === 'fly') {
                e.vy += e.y < e.a ? F.FLY_ACC : -F.FLY_ACC;
                if (e.vy > F.FLY_MAX) e.vy = F.FLY_MAX; else if (e.vy < -F.FLY_MAX) e.vy = -F.FLY_MAX;
                e.y += e.vy;
                e.x = e.b;
                e.dir = this.p.x + 8 < e.x + 8 ? -1 : 1;
            } else {
                this.walker(e, F.TORT_SPEED, false, F.HOP_G, true);
                if (e.top) { e.vy = F.HOP_VY; e.top = false; }
            }
        },
        touch: function (e) {
            if (!e.live || this.starKill(e)) return;
            if (this.isStomp(e)) {                                   // rụng chong chóng: thành rùa đi bộ ra xa Pipo, 400 điểm
                e.k = 'tortoise'; e.st = 0; e.t = 0; e.vy = 0; e.o = { color: e.o.color };
                e.dir = e.x + 8 >= this.p.x + 8 ? 1 : -1;
                this.bounce(e); this.addScore(400, e.x + 8, e.y - 16); this._event('stomp');
            } else this.hurtPlayer(e);
        },
        bumped: function (e) { this.flipKill(e); this.addScore(100, e.x + 8, e.y - 16); }
    };

    // ---------------------------------------------------------------- cây bẫy ruồi trong ống (§3.4)
    // lên / xuống 24 px, 0,5 px / khung; nghỉ 63 khung trên và dưới; Pipo cách < 33 px thì nằm yên trong ống.
    E.flytrap = {
        enemy: true, noShell: true, despawnL: 16, stay: true,
        init: function (e) {
            e.x = e.x + 8; e.w = 16; e.h = 0;
            e.a = e.y + 0;                                           // miệng ống (đáy cây khi thụt hết)
            e.st = 0; e.t = F.TRAP_WAIT;
        },
        step: function (e) {
            if (e.st === 99) { flipStep(e); return; }
            var p = this.p;
            switch (e.st) {
                case 0:                                              // thụt, chờ
                    if (e.t > 0) e.t--;
                    else if (Math.abs(p.x - e.x) >= F.TRAP_NEAR) e.st = 1;
                    break;
                case 1: e.h = Math.min(F.TRAP_H, e.h + F.TRAP_SPEED); if (e.h >= F.TRAP_H) { e.st = 2; e.t = F.TRAP_UP; } break;
                case 2: if (--e.t <= 0) e.st = 3; break;
                case 3: e.h = Math.max(0, e.h - F.TRAP_SPEED); if (e.h <= 0) { e.st = 0; e.t = F.TRAP_WAIT; } break;
            }
            e.y = e.a + 0;
            e.live = e.h > 0;
            // hộp nhỏ theo khung 24 px tính từ đỉnh phần đã trồi (như cây bản cũ)
            e.box[1] = -e.h + 14; e.box[3] = -e.h + 20;
        },
        box: [3, 14, 13, 20],
        touch: function (e) {
            if (!e.live) return;
            if (this.starKill(e)) return;
            this.hurtPlayer(e);
        }
    };

    // ---------------------------------------------------------------- bệ (§4 "Bệ")
    // 'updown': gia tốc 5/256 kéo về chỗ đặt (trần 3), biên ±range ô; 'side': gia tốc 1/64 về chỗ đặt, biên ±range/2 ô,
    // ra là đi TRÁI trước (vận tốc tam giác ~0,875 px / khung như bản cũ); 'fall': chỉ rơi khi có Pipo đứng (g 0,496, trần 2).
    E.lift = {
        stay: true,
        init: function (e) {
            e.w = (e.o.w || 3) * 16; e.h = 8; e.a = e.x; e.b = e.y;
            var m = e.o.mode || 'updown', rng = (e.o.range || 3) * 16;
            if (m === 'updown') e.y = e.b + ((e.o.phase || 0) >= 0.5 ? rng : -rng);
            else if (m === 'side') e.x = e.a + rng / 2;
        },
        step: function (e) {
            var p = this.p, ox = e.x, oy = e.y, m = e.o.mode || 'updown', on = p.onLift === e.id;
            if (m === 'updown') {
                e.vy += e.y < e.b ? F.LIFT_Y_ACC : -F.LIFT_Y_ACC;
                if (e.vy > F.LIFT_Y_MAX) e.vy = F.LIFT_Y_MAX; else if (e.vy < -F.LIFT_Y_MAX) e.vy = -F.LIFT_Y_MAX;
                e.y += e.vy;
            } else if (m === 'side') {
                e.vx += e.x < e.a ? F.LIFT_X_ACC : -F.LIFT_X_ACC;
                e.x += e.vx;
            } else if (m === 'fall' && on) {
                e.vy = Math.min(F.LIFT_FALL_MAX, e.vy + F.LIFT_FALL_G);
                e.y += e.vy;
            }
            if (on) {
                p.x += e.x - ox;
                p.y = e.y;
            } else if (!p.ground && p.vy >= 0 && p.x + F.FOOT_R > e.x && p.x + F.FOOT_L < e.x + e.w &&
                       p.y >= e.y - 2 - Math.max(0, e.y - oy) && p.y <= e.y + p.vy + 3) {
                p.onLift = e.id; p.y = e.y; p.vy = 0; p.ground = true; p.jumping = false; this.chain = 0;
            }
            if (e.y > 360) e.on = false;                               // rơi HẲN khỏi khung nhìn (đáy 292) mới gỡ
        }
    };

    // ---------------------------------------------------------------- lò xo (§4 "Lò xo")
    // đáp lên: Pipo xuống 2 px / khung 7 khung, lên 2 px / khung 4 khung, bật ở khung 12 vy -7; có cú bấm A MỚI trong lúc
    // nén (khung 3–11) thì -12. Sau khi bật Pipo đang RƠI: trọng lực rơi của cú nhảy trước, giữ / thả A không tác dụng.
    E.spring = {
        stay: true,
        init: function (e) { e.w = 16; e.h = 24; e.a = 0; e.hi = false; },
        step: function (e) {
            var p = this.p;
            if (e.st > 0) {                                          // đang nén
                e.st++;
                var k = e.st - 1, off = k <= F.SPRING_DOWN ? k * F.SPRING_STEP : (F.SPRING_DOWN * 2 - k) * F.SPRING_STEP;
                e.a = k < 4 ? 8 : k < 8 ? 16 : 8;                    // mặt lò xo lún 8 / 16 / 8 px theo nhịp 4 khung
                if (k >= 3 && (this._lastIn & 0x80) && !(p.prevIn & 0x80)) e.hi = true;
                p.y = e.y - e.h + off; p.vy = 0; p.vx = 0; p.ground = false; p.jumping = false; p.jumpBuf = 0;
                if (k >= F.SPRING_DOWN + F.SPRING_UP) {
                    e.st = 0; e.a = 0;
                    p.vy = e.hi ? F.SPRING_VY_HI : F.SPRING_VY; p.jumping = false; p.coyote = 0;
                    this._event('spring');
                }
                return;
            }
            if (!p.ground && p.vy > 0 && p.x + F.FOOT_R > e.x && p.x + F.FOOT_L < e.x + e.w &&
                p.y >= e.y - e.h - 2 && p.y <= e.y - e.h + p.vy + 4) {
                e.st = 1; e.hi = false; p.y = e.y - e.h;
            }
        }
    };

    // ---------------------------------------------------------------- thanh lửa xoay (§3.11)
    // vòng 204,8 khung (o.speed ±2: 146,3; dài 12 quả: 192); quả cách 8 px; chạm khi |dx| < 8 và |dy| < 8 với các điểm
    // thân Pipo (lớn: đỉnh+4, +16, +28; nhỏ: đáy-4) ở giữa x+8. Không hạ được.
    E.firebar = {
        stay: true,
        init: function (e) {
            e.a = e.x + 8; e.b = e.y - 8;                            // tâm ô trục
            e.phase = (e.o.start || 0) * Math.PI / 180;
            var s = e.o.speed || 1, rev = (e.o.len || 6) > 6 ? F.FIREBAR_REV_LONG : Math.abs(s) > 1 ? F.FIREBAR_REV_FAST : F.FIREBAR_REV;
            e.vx = (s < 0 ? -1 : 1) * Math.PI * 2 / rev;
            e.w = 8; e.h = 8;
        },
        step: function (e) {
            e.phase += e.vx;
            var p = this.p, n = e.o.len || 6;
            if (p.dead || this.cheatGod || p.star > 0 || p.hurt > 0 || (this.frames & 1)) return;
            var big = p.size > 0 && !p.crouch, cx = p.x + 8, c = Math.cos(e.phase), s = Math.sin(e.phase);
            for (var i = 0; i < n; i++) {
                var bx = e.a + c * i * 8, by = e.b + s * i * 8;
                if (Math.abs(bx - cx) >= 8) continue;
                if (Math.abs(by - (p.y - 4)) < 8 || (big && (Math.abs(by - (p.y - 16)) < 8 || Math.abs(by - (p.y - 28)) < 8))) {
                    this.hurtPlayer(e); return;
                }
            }
        }
    };

    // ---------------------------------------------------------------- cục dung nham nhảy (§3.10)
    // nằm dưới đáy, nghỉ 6/7/14/15 nhịp, bật vy -7 lên ~185 px rồi rơi (trần 3). Chạm là bị thương, không dẫm, miễn quả lửa.
    E.lavablob = {
        enemy: true, noShot: true, ghost: true, noShell: true, stay: true, box: [2, -14, 14, -2],
        init: function (e) { e.w = 16; e.h = 16; e.y = F.LAVA_Y; e.t = (e.o.delay || 0) + 1; },
        step: function (e) {
            if (e.st === 0) { if (--e.t <= 0) { e.st = 1; e.vy = F.LAVA_VY; } return; }
            e.y += e.vy;
            e.vy += F.LAVA_G; if (e.vy > F.LAVA_FALL_MAX) e.vy = F.LAVA_FALL_MAX;
            if (e.y >= F.LAVA_Y && e.vy > 0) {
                e.y = F.LAVA_Y; e.st = 0;
                e.t = this._ticks(F.LAVA_WAIT_TICKS[this._rnd(4)]);
            }
        },
        touch: function (e) { if (e.st && !this.starKill(e)) this.hurtPlayer(e); }
    };

    // ---------------------------------------------------------------- boss vua rùa cá sấu (§3.12)
    // đi 0,25 px / khung qua lại quanh chỗ đứng (biên ngẫu nhiên 33/65/17/49 px), Pipo lọt ra sau lưng thì quay theo
    // 0,5 px / khung; nhảy sau 17/33/49/65 khung đứng (vy -2, g 0,0586, trần 2 -> cao 37 px); phun hơi: há miệng 32 khung
    // rồi phun, giãn theo bảng 191/64 khung; hơi bay -1,25 px / khung, trôi dọc 1 px / khung tới 152/136/120.
    // 5 quả lửa -> rơi, 5000 điểm. Hộp va chạm = nửa trước 16 px, đỉnh+2..đỉnh+21 (như boss bản cũ).
    E.boss = {
        enemy: true, keep: true, noShell: true,
        init: function (e) {
            e.w = 32; e.h = 32; e.a = e.x; e.hp = F.BOSS_HP; e.dir = -1; e.t = 0;
            e.b = F.BOSS_FIRST; e.phase = 0; e.fireT = 0;
            e.wdir = -1; e.wto = e.a - F.BOSS_RANGE[1]; e.jt = F.BOSS_JUMP_WAIT[0];
        },
        box: [0, -30, 16, -11],
        step: function (e) {
            var p = this.p;
            if (e.st === 99) { flipStep(e); return; }
            if (e.st === 9) return;                                   // đứng hình lúc cầu sập
            if (e.st === 10) {                                        // cầu sập: rơi chậm xuống hồ dung nham, chìm hẳn mới gỡ
                e.t++;
                e.y += e.vy; e.vy = Math.min(F.BOSS_FALL_MAX, e.vy + F.BOSS_G);
                if (e.hp >= 0 && e.y - 12 > PRWorld.GROUND_Y) {           // chạm mặt dung nham: bắn tung
                    e.hp = -1; this.hitX = e.x + 16; this.hitY = PRWorld.GROUND_Y; this._event('bosssplash');
                }
                if (e.y > F.BOSS_GONE) e.on = false;
                return;
            }
            e.t++;
            var behind = p.x > e.x + 24;
            e.dir = behind ? 1 : -1;
            if (behind) e.x += F.BOSS_BACK;
            else {
                e.x += e.wdir * F.BOSS_WALK;
                if ((e.wdir < 0 && e.x <= e.wto) || (e.wdir > 0 && e.x >= e.wto)) {
                    e.wdir = -e.wdir;
                    e.wto = e.a + e.wdir * F.BOSS_RANGE[this._rnd(4)];
                }
            }
            // nhảy
            var was = e.top;
            e.y += e.vy; e.vy = Math.min(F.BOSS_FALL_MAX, e.vy + F.BOSS_G);
            e.top = false;
            if (e.vy >= 0 && (this.solidAt(e.x + 4, e.y) || this.solidAt(e.x + 28, e.y))) {
                e.y = Math.floor((e.y - PRWorld.TOP) / 16) * 16 + PRWorld.TOP; e.vy = 0; e.top = true;
            }
            if (e.top && !was) e.jt = F.BOSS_JUMP_WAIT[this._rnd(4)];
            if (e.top && e.fireT === 0 && --e.jt <= 0) { e.vy = F.BOSS_JUMP_VY; e.top = false; }   // đang phun thì không nhảy
            // phun lửa (anh 13/11 "boss bắn đạn từ hư vô, cho há mồm rồi bắn"): chỉ đếm khi boss lọt HẲN vào khung hình
            // (bản cũ phun cả lúc còn ngoài màn -> lửa bay vào từ mép phải); lấy hơi (fireT 1, boss_inhale) -> há mồm
            // (2, boss_fire) -> lửa ra đúng MIỆNG theo hướng boss quay, giữ mồm há thêm BOSS_SHUT khung (3)
            var seen = e.x >= this.camX && e.x + 32 <= this.camX + this.viewW;
            if (e.fireT === 0) {
                if (seen && e.top && --e.b <= 0) { e.fireT = 1; e.phase = F.BOSS_INHALE; }       // chỉ lấy hơi khi đứng trên cầu
            } else if (--e.phase <= 0) {
                if (e.fireT === 1) { e.fireT = 2; e.phase = F.BOSS_MOUTH; }
                else if (e.fireT === 2) {
                    e.fireT = 3; e.phase = F.BOSS_SHUT;
                    var fd = e.dir > 0 ? 1 : -1;
                    var f = this._newEnt('bossfire', e.x + (fd > 0 ? F.BOSS_MOUTH_X[1] : F.BOSS_MOUTH_X[0]), e.y - F.BOSS_MOUTH_Y + 4, {});
                    if (f) { f.vx = fd * F.BOSS_FIRE_VX; f.a = F.BOSS_FIRE_Y[this._rnd(3)]; f.sleep = false; this._event('bossfire'); }
                } else {
                    e.fireT = 0;
                    e.b = F.BOSS_FIRE_T[(this._fireI = ((this._fireI || 0) + 1) & 7)];
                }
            }
            // hộp = nửa trước
            e.box[0] = e.dir < 0 ? 0 : 16; e.box[2] = e.box[0] + 16;
        },
        touch: function (e) {
            if (e.st >= 9) return;
            if (this.p.star > 0) { this.flipKill(e); e.vy = F.BOSS_DEAD_VY; this.addScore(5000, e.x + 16, e.y - 32); this._event('bossdie'); return; }
            this.hurtPlayer(e);
        },
        shot: function (e) {
            if (--e.hp <= 0) { this.flipKill(e); e.vy = F.BOSS_DEAD_VY; this.addScore(5000, e.x + 16, e.y - 32); this._event('bossdie'); }
            else this._event('bosshit');
        }
    };
    E.bossfire = {
        enemy: true, noShot: true, ghost: true, noShell: true, box: [2, -7, 22, -1],
        init: function (e) { e.w = 24; e.h = 8; },
        step: function (e) {
            e.x += e.vx;
            if (Math.abs(e.y - e.a) >= 1) e.y += e.y < e.a ? 1 : -1;
            if (e.x < this.camX - 32 || e.x > this.camX + this.viewW + 32) e.on = false;
        },
        touch: function (e) { if (this.p.star <= 0) this.hurtPlayer(e); }
    };
    E.helper = { keep: true, init: function (e) { e.w = 16; e.h = 24; } };
    E.goal = { keep: true, init: function (e) { e.w = 16; e.h = 26; e.x -= 8; e.y = F.FLAG_START; } };      // cờ đầu boss: y = đáy cờ
    E.castle = { keep: true, init: function (e) { e.w = 80; e.h = 80; e.x -= 32; } };

    // ================================================================ quái World 2-8
    function towardP(w, e) { return w.p.x + 8 < e.x + e.w / 2 ? -1 : 1; }
    function hurtOrStar(w, e) { if (!w.starKill(e)) w.hurtPlayer(e); }
    function rndIn(w, r) { return r[0] + w._rnd(r[1] - r[0] + 1); }
    function setBox(e, b) { e.box[0] = b[0]; e.box[1] = b[1]; e.box[2] = b[2]; e.box[3] = b[3]; }
    function countK(w, k) { var n = 0; for (var i = 0; i < w.ents.length; i++) if (w.ents[i].on && w.ents[i].k === k && w.ents[i].live) n++; return n; }

    // cá nóc: bơi ngang (màn nước, không dẫm được khi đang bơi) hoặc cá nhảy (o.leap: vòng cung, dẫm được)
    E.fish = {
        enemy: true, noShell: true, hi: true, light: true, box: [2, -13, 14, -3],
        init: function (e) {
            e.w = 16; e.h = 16; e.b = e.y; e.dir = e.o.dir || -1;
            e.phase = (e.x * 7) % F.FISH_BOB_T;
        },
        step: function (e) {
            if (e.st === 99) { flipStep(e); return; }
            if (e.o.leap) {
                e.x += e.vx; e.y += e.vy; e.vy += F.LEAP_G;
                e.dir = e.vx < 0 ? -1 : 1;
                if (e.vy > 0 && e.y > 300) e.on = false;
                return;
            }
            e.t++;
            e.x += e.dir * F.FISH_SPEED[e.o.color === 'o' ? 1 : 0];
            e.y = e.b + Math.sin((e.t + e.phase) * Math.PI * 2 / F.FISH_BOB_T) * F.FISH_BOB;
        },
        touch: function (e) {
            if (!e.live || this.starKill(e)) return;
            if (e.o.leap && !this.p.swim && this.isStomp(e)) {
                this.flipKill(e); this.bounce(e); this.stompScore(e); this._event('stomp');
            } else this.hurtPlayer(e);
        }
    };
    E.fishgen = {
        stay: true, keep: true,
        init: function (e) { e.w = 16; e.h = 16; e.t = 30; },
        step: function (e) {
            var p = this.p;
            if (p.x < e.x - 32 || p.x > (e.o.to || 0) * 16) return;
            if (--e.t > 0) return;
            e.t = rndIn(this, F.LEAP_EVERY);
            if (countK(this, 'fish') >= F.LEAP_MAX) return;
            var right = this._rnd(3) > 0;                            // phần lớn nhảy cùng chiều Pipo chạy
            var fx = this.camX + (right ? 16 + this._rnd(this.viewW / 2) : this.viewW / 2 + this._rnd(this.viewW / 2));
            var f = this._newEnt('fish', fx, 256, { leap: true, color: this._rnd(2) ? 'o' : 'g' });
            if (!f) return;
            f.sleep = false;
            f.vy = F.LEAP_VY[0] + (F.LEAP_VY[1] - F.LEAP_VY[0]) * this._rnd(100) / 100;
            f.vx = (right ? 1 : -1) * (F.LEAP_VX[0] + (F.LEAP_VX[1] - F.LEAP_VX[0]) * this._rnd(100) / 100);
        }
    };
    // sứa: chìm 0,5 px / khung tới ngang Pipo (hoặc sát đáy) rồi đẩy chéo lên 24 khung về phía Pipo
    E.jelly = {
        enemy: true, noShell: true, box: [2, -20, 14, -6],
        init: function (e) { e.w = 16; e.h = 24; e.st = 0; },
        step: function (e) {
            if (e.st === 99) { flipStep(e); return; }
            var p = this.p;
            if (e.st === 0) {
                e.y += F.JELLY_SINK;
                if (e.y >= p.y - 4 || e.y >= F.JELLY_FLOOR) { e.st = 1; e.t = F.JELLY_UP_T; e.vx = towardP(this, e) * F.JELLY_VX; }
            } else {
                e.y += F.JELLY_UP_VY; e.x += e.vx;
                if (e.y < F.JELLY_TOP) e.y = F.JELLY_TOP;
                if (--e.t <= 0) e.st = 0;
            }
        },
        touch: function (e) { if (e.live) hurtOrStar(this, e); }
    };
    // yêu tinh mây: giữ độ cao IMP_Y, đuổi tới trước Pipo IMP_AHEAD px; ném trứng gai (tối đa IMP_EGGS con trên màn)
    E.imp = {
        enemy: true, noShell: true, hi: true, light: true, box: [2, -26, 22, -6],
        init: function (e) { e.w = 24; e.h = 28; e.y = PRWorld.TOP + F.IMP_Y; e.b = e.y; e.t = 60; e.fireT = 0; },
        step: function (e) {
            if (e.st === 99) { flipStep(e); return; }
            var p = this.p, leave = e.o.to && p.x > e.o.to * 16;
            if (leave) { e.vx = Math.min(F.IMP_MAX, e.vx + F.IMP_ACC); e.y -= 0.5; if (e.y < -40) e.on = false; }
            else {
                var tx = p.x + (p.vx >= 0 ? F.IMP_AHEAD : -F.IMP_AHEAD / 2);
                e.vx += tx > e.x ? F.IMP_ACC : -F.IMP_ACC;
                var mx = F.IMP_MAX + Math.abs(p.vx) / 16;
                if (e.vx > mx) e.vx = mx; else if (e.vx < -mx) e.vx = -mx;
                e.y = e.b + Math.sin(this.frames * 0.05) * 3;
            }
            e.x += e.vx;
            e.dir = towardP(this, e);
            if (leave) return;
            if (e.fireT > 0) {
                if (--e.fireT === 8 && countK(this, 'spikyegg') + countK(this, 'spiky') < F.IMP_EGGS) {
                    var g = this._newEnt('spikyegg', e.x + 4, e.y - 18, {});
                    if (g) { g.sleep = false; g.vy = F.EGG_VY; g.vx = e.dir * F.EGG_VX; this._event('throw'); }
                }
            } else if (--e.t <= 0) { e.t = rndIn(this, F.IMP_THROW); e.fireT = F.IMP_WIND + 8; }
        },
        touch: function (e) {
            if (!e.live || this.starKill(e)) return;
            if (this.isStomp(e)) { this.flipKill(e); this.bounce(e); this.stompScore(e); this._event('stomp'); }
            else this.hurtPlayer(e);
        },
        shot: function (e) { this.flipKill(e); this.addScore(800, e.x + 8, e.y - 16); }
    };
    E.spikyegg = {
        enemy: true, noShell: true, box: [3, -12, 13, -2],
        init: function (e) { e.w = 16; e.h = 16; },
        step: function (e) {
            if (e.st === 99) { flipStep(e); return; }
            e.x += e.vx;
            this.fall(e, F.E_GRAV * 0.6);
            if (e.top) {                                             // nở thành nhím gai, đi về phía Pipo
                e.k = 'spiky'; e.st = 0; e.vx = 0; e.dir = towardP(this, e); setBox(e, BOX_SMALL);
            }
        },
        touch: function (e) { if (e.live) hurtOrStar(this, e); }
    };
    E.spiky = {
        enemy: true, walker: true, box: BOX_SMALL,
        init: function (e) { e.w = 16; e.h = 16; e.dir = -1; },
        step: function (e) {
            if (e.st === 99) { flipStep(e); return; }
            this.walker(e, F.SPIKY_SPEED, false, 0, true);
            this.bumpOthers(e);
        },
        touch: function (e) { if (e.live) hurtOrStar(this, e); }           // gai: dẫm là bị thương
    };
    // rùa thợ hàn: đi qua lại ±MECH_RANGE quanh chỗ đặt, nhảy nhỏ, ném cờ lê vòng cung về phía Pipo
    E.mech = {
        enemy: true, light: true, box: [2, -22, 14, -3],
        init: function (e) {
            e.w = 16; e.h = 26; e.a = e.x; e.dir = -1; e.b = -1;
            e.t = rndIn(this, F.MECH_THROW); e.jt = rndIn(this, F.MECH_HOP); e.fireT = 0;
        },
        step: function (e) {
            if (e.st === 99) { flipStep(e); return; }
            e.dir = towardP(this, e);
            e.x += e.b * F.MECH_WALK;
            if ((e.b < 0 && e.x <= e.a - F.MECH_RANGE) || (e.b > 0 && e.x >= e.a + F.MECH_RANGE)) e.b = -e.b;
            this.fall(e);
            if (e.top && --e.jt <= 0) { e.vy = F.MECH_HOP_VY; e.top = false; e.jt = rndIn(this, F.MECH_HOP); }
            if (e.fireT > 0) {
                if (--e.fireT === 8) {
                    var wr = this._newEnt('wrench', e.x + 4, e.y - 18, {});
                    if (wr) { wr.sleep = false; wr.vx = e.dir * F.WRENCH_VX; wr.vy = F.WRENCH_VY; this._event('throw'); }
                }
            } else if (--e.t <= 0) {
                e.t = rndIn(this, F.MECH_THROW);
                if (this._rnd(3) === 0) e.t = 20;                    // thỉnh thoảng ném dồn hai cái
                e.fireT = F.MECH_WIND + 8;
            }
        },
        touch: function (e) {
            if (!e.live || this.starKill(e)) return;
            if (this.isStomp(e)) { this.flipKill(e); this.bounce(e); this.addScore(1000, e.x + 8, e.y - 24); this._event('stomp'); }
            else this.hurtPlayer(e);
        },
        shot: function (e) { this.flipKill(e); this.addScore(1000, e.x + 8, e.y - 24); }
    };
    E.wrench = {
        enemy: true, ghost: true, noShot: true, noShell: true, box: [2, -10, 10, -2],
        init: function (e) { e.w = 12; e.h = 12; },
        step: function (e) {
            e.x += e.vx; e.y += e.vy; e.vy += F.WRENCH_G;
            e.phase += e.vx > 0 ? 0.35 : -0.35;
            if (e.y > 360) e.on = false;                               // rơi HẲN khỏi khung nhìn (đáy 292) mới gỡ
        },
        touch: function (e) { if (this.p.star <= 0) this.hurtPlayer(e); }
    };
    // pháo: ô 'K' (miệng) trên 'k' (chân); bắn khi trong khung nhìn và Pipo cách xa hơn CANNON_NEAR
    E.cannon = {
        stay: true,
        init: function (e) { e.w = 16; e.h = 16; e.t = 40 + this._rnd(80); },
        step: function (e) {
            if (--e.t > 0) return;
            e.t = rndIn(this, F.CANNON_EVERY);
            var p = this.p;
            if (e.x < this.camX - 8 || e.x > this.camX + this.viewW - 8 || Math.abs(p.x - e.x) < F.CANNON_NEAR) return;
            var d = p.x < e.x ? -1 : 1, r = this._newEnt('rocket', e.x + d * 12, e.y, {});
            if (r) { r.sleep = false; r.dir = d; this._event('cannon'); this.hitX = e.x + 8 + d * 10; this.hitY = e.y - 8; }
        }
    };
    E.rocket = {
        enemy: true, noShot: true, noShell: true, light: true, hi: true, box: [2, -14, 20, -3],
        init: function (e) { e.w = 22; e.h = 16; },
        step: function (e) {
            if (e.st === 99) { flipStep(e); return; }
            e.x += e.dir * F.ROCKET_VX;
            if (e.x > this.camX + this.viewW + 48 || e.x < this.camX - 48) e.on = false;
        },
        touch: function (e) {
            if (!e.live || this.starKill(e)) return;
            if (this.isStomp(e)) { this.flipKill(e); e.vx = 0; this.bounce(e); this.stompScore(e); this._event('stomp'); }
            else this.hurtPlayer(e);
        }
    };

    // ---------------------------------------------------------------- vật phẩm (§4)
    function rise(e) {                                               // trồi khỏi hộp: 1 px / 4 khung, 16 px
        if (e.st === 0) { e.y -= F.ITEM_RISE; e.t++; if (e.t >= 16 / F.ITEM_RISE) { e.st = 1; e.t = 0; } return true; }
        return false;
    }
    function itemWalk(w, e, speed) {
        e.x += e.dir * speed;
        var yb = e.y - 4;
        if (e.dir > 0 ? w.solidAt(e.x + e.w, yb) : w.solidAt(e.x - 0.01, yb)) { e.x -= e.dir * speed; e.dir = -e.dir; }
        w.fall(e);
    }
    E.shroom = {
        item: true, box: BOX_ITEM,
        init: function (e) { e.w = 16; e.h = 16; e.dir = 1; e.y += 16; e.sleep = false; },
        step: function (e) { if (rise(e)) return; itemWalk(this, e, F.ITEM_SPEED); },
        touch: function (e) { if (e.st === 0) return; e.on = false; this.powerUp(1, e); },
        bumped: function (e) { e.vy = F.ITEM_BUMP_VY; e.dir = this.p.x + 8 < e.x + 8 ? 1 : -1; }
    };
    E.oneup = {
        item: true, box: BOX_ITEM,
        init: function (e) { e.w = 16; e.h = 16; e.dir = 1; e.y += 16; e.sleep = false; },
        step: function (e) { if (rise(e)) return; itemWalk(this, e, F.ITEM_SPEED); },
        touch: function (e) { if (e.st === 0) return; e.on = false; this.oneUp(e.x + 8, e.y - 16); },
        bumped: function (e) { e.vy = F.ITEM_BUMP_VY; }
    };
    E.flower = {
        item: true, box: BOX_ITEM,
        init: function (e) { e.w = 16; e.h = 16; e.y += 16; e.sleep = false; },
        step: function (e) { rise(e); },
        touch: function (e) { if (e.st === 0) return; e.on = false; this.powerUp(2, e); }
    };
    E.star = {
        item: true, box: BOX_ITEM,
        init: function (e) { e.w = 16; e.h = 16; e.dir = 1; e.y += 16; e.sleep = false; },
        step: function (e) {
            if (rise(e)) return;
            e.x += e.dir * F.STAR_VX;
            if (e.dir > 0 ? this.solidAt(e.x + e.w, e.y - 4) : this.solidAt(e.x - 0.01, e.y - 4)) { e.x -= e.dir * F.STAR_VX; e.dir = -e.dir; }
            e.y += e.vy;
            e.vy = Math.min(F.E_FALL_MAX, e.vy + F.STAR_G);
            if (e.vy > 0 && (this.solidAt(e.x + 2, e.y) || this.solidAt(e.x + e.w - 2, e.y))) {
                e.y = Math.floor((e.y - PRWorld.TOP) / 16) * 16 + PRWorld.TOP; e.vy = F.STAR_VY;
            }
            if (e.vy < 0 && this.solidAt(e.x + 8, e.y - e.h)) e.vy = 0;
        },
        touch: function (e) {
            if (e.st === 0) return;
            e.on = false;
            this.p.star = this._ticks(F.STAR_TICKS);                     // 35 nhịp ≈ 715–735 khung
            this.addScore(1000, e.x + 8, e.y - 16);
            this._event('star');
        }
    };
    E.vine = {
        keep: true,
        init: function (e) { e.w = 16; e.h = 0; e.a = e.y; e.sleep = false; },
        step: function (e) {
            if (e.h < e.a - 8) e.h += F.VINE_GROW;
            var p = this.p;
            if (!p.climb && p.x + 8 > e.x + 2 && p.x + 8 < e.x + 14 && p.y - 4 < e.y && p.y > e.y - e.h &&
                (p.prevIn & 0x88) && !p.dead) {
                p.climb = true; p.vineId = e.id; p.x = e.x - 8; p.dir = 1; p.ground = false; p.vx = 0; p.crouch = false;
            }
        }
    };
    // quả lửa của Pipo (§1.10): 4 px / khung, rơi g 0,3125 (trần 3), chạm đỉnh ô thì nảy -3; đụng tường / đụng ô khi đang
    // lên / chạm đất hai khung liền -> vỡ. Tắt ở mép khung nhìn.
    E.shot = {
        init: function (e) { e.w = 8; e.h = 8; },
        step: function (e) {
            e.x += e.vx;
            if (this.solidAt(e.x + (e.vx > 0 ? 8 : 0), e.y - 4)) { this._shotPop(e); return; }
            e.y += e.vy;
            e.vy = Math.min(F.SHOT_FALL_MAX, e.vy + F.SHOT_G);
            var landed = false;
            if (e.vy > 0 && this.solidAt(e.x + 4, e.y)) {
                if (e.b) { this._shotPop(e); return; }
                e.y = Math.floor((e.y - PRWorld.TOP) / 16) * 16 + PRWorld.TOP; e.vy = F.SHOT_BOUNCE; landed = true;
            } else if (e.vy < 0 && this.solidAt(e.x + 4, e.y - 8)) { this._shotPop(e); return; }
            e.b = landed ? 1 : 0;
            if (e.x < this.camX - 8 || e.x > this.camX + this.viewW) { e.on = false; return; }
            for (var i = 0; i < this.ents.length; i++) {
                var o = this.ents[i];
                if (!o.on || !o.live || o.sleep || o === e) continue;
                var d = PRWorld.ENT[o.k];
                if (!d || d.ghost || !(d.enemy || d.shot)) continue;
                var b = o.box;
                if (e.x + 8 > o.x + b[0] && e.x < o.x + b[2] && e.y > o.y + b[1] && e.y - 8 < o.y + b[3]) {
                    this._shotPop(e);
                    if (d.noShot) return;
                    if (d.shot) { d.shot.call(this, o); return; }
                    this.flipKill(o);
                    this._event('burn');                                 // quái cháy: nổ lửa + khói (PRView)
                    this.addScore(o.k === 'bolete' ? 100 : 200, o.x + 8, o.y - 16);
                    return;
                }
            }
        }
    };
    PRWorld.prototype._shotPop = function (e) {
        e.on = false;
        this._fx('splash', e.x + 4, e.y - 4, 0, 0, 15);                 // nổ fire9_boom 5 khung x 3
        this._event('bumpwall');
    };

    // ---------------------------------------------------------------- lên đồ (trên World để quái gọi)
    // nấm: nhỏ -> lớn (đứng hình 59 khung); hoa: nhỏ -> lớn, lớn -> ném lửa (63 khung); +1000 điểm.
    PRWorld.prototype.powerUp = function (kind, e) {
        var p = this.p;
        this.addScore(1000, e.x + 8, e.y - 16);
        this._growDir = 1;
        if (p.size === 0) { p.size = 1; this.mode = 'grow'; this.modeT = 0; this._growLen = F.GROW_FRAMES; this._event('grow'); }
        else if (kind === 2 && !p.fire) { p.fire = true; this.mode = 'grow'; this.modeT = 0; this._growLen = F.FLOWER_FRAMES; this._event('grow'); }
        else this._event('powerup');
    };
})();
