// FILE: src/jsGames/MonsterHunter/MHBreed.js
/**
 * MHBreed — tab BREED (ấp trứng) theo BreedTabManager + BreedButtonInfo gốc (mã dịch ngược, đọc 08/10/2026).
 *
 * Mỗi mùa một cặp quái từ đội (CreateNewHatchSeason: MHRules.breedPair), trứng nở sau 180 phút kể từ đầu mùa. Chạm
 * trứng tăng % ra loài hạng cao (Lerp base -> max theo số chạm / 1000), lưu số chạm mỗi 3 s. Nút Boost (gem) đẩy % lên
 * 70 một lần mỗi mùa, sau đó / khi đã >= 70% thành "Finish now" (gem theo thời gian còn lại). Hết giờ: đang ở tab Breed
 * thì nở ngay, ở tab khác thì nút tab hiện "!?" và nở khi vào tab (lúc trượt xong). Nở = BreedPopup (MHUpgrade.hatch,
 * +1 kẹo) rồi sang mùa mới ngay. Thêm 10/10 (anh duyệt, gốc không có): bong bóng video cạnh lồng ấp, xem hết video thì
 * nở ngay (Model.videoHatch).
 *
 *   Model(io, o)  phần luật thuần (không cc, tools/mh-tests.js nhóm breed): init / update(dt) / tap / boost / videoHatch /
 *                 onStartFocus(k) (event 3001) / onFocused(k) (event 3002). io = giao diện nhận lệnh (Tab bên dưới).
 *   Tab(lobby)    dựng lúc dựng sảnh (gốc Init ở InitTabs): giữ đồng hồ + "!?" trên nút tab; bố cục tab BreedLayout
 *                 gắn vào khi sảnh dựng tab (attach) — trước đó lệnh của Model được nhớ lại rồi áp khi gắn.
 *
 * Hiệu ứng spawn ở gốc cảnh (ObjectPool.Spawn không cha): trái tim EggClickEffect (z trứng - 5) và EggRespawnEffect
 * (z trứng - 4) nằm ở lớp riêng trên container sảnh — đứng yên khi tab trượt đi. Bong bóng decoDialog (z -6,1, trước
 * cả hai) dời ra lớp trên đó, bám theo ChanceSection mỗi khung.
 */
var MHBreed = (function () {
    var F = Math.fround || function (x) { return x; };
    var TAB = 4;                 // SceneTabToId.Breed

    // ------------------------------------------------------------------ luật (BreedTabManager)
    function Model(io, o) {
        o = o || {};
        this.io = io;
        this.rng = o.rng || Math.random;
        this.inited = false;
        this.cur = 2;            // curFocusedSceneTab
        this.p = 0;              // higherTierPercentage
        this.taps = 0;           // tapCount
        this.unsaved = 0;        // unsavedTapCount
        this.countdown = 0;      // saveTapCountdown
        this.state = 1;          // breedingState: 0 respawnEgg, 1 Hatching, 2 Open
        this.next = 0;           // nextMilestoneTime (ms; DateTime mặc định -> giá Finish now 1)
        this.last = 0;           // lastTimeFinishHatching
        this.func = 0;           // curBoostBtnFunc: 0 boost %, 1 finish now
        this.base = 0;           // baseBoostPrice
        this.clicked = false;    // isClickedAtleastOnce
    }
    Model.prototype = {
        /** Init: tab đang xem coi là Home (2) tới SetFocus đầu của sảnh. Đội trống (chưa có quái khởi đầu): không chạy. */
        init: function () {
            this.cur = 2;
            if (!this.setup()) return false;
            this.inited = true;
            this.clicked = false;
            return true;
        },
        /** CreateNewHatchSeason. */
        newSeason: function () {
            var pair = MHRules.breedPair(MHProfile.team(), MHProfile.areaCount(), this.rng);
            if (!pair) return false;
            MHProfile.newBreedSeason(pair.hi * 1000 + pair.lo);
            return true;
        },
        /** SetupHatch. */
        setup: function () {
            var R = MHRules, B = R.BREED, io = this.io, b = MHProfile.breed();
            if (b.res < 1) {
                if (!this.newSeason()) return false;
                b = MHProfile.breed();
            }
            this.taps = b.taps;
            this.unsaved = 0;
            this.countdown = B.SAVE_DELAY;
            var now = MHProfile.now();
            this.last = b.last || now;
            var el = (now - this.last) / 60000;
            if (el < 0) { this.state = 0; this.next = this.last; }
            else if (el < B.HATCH_MIN) { this.state = 1; this.next = this.last + B.HATCH_MIN * 60000; }
            else this.state = 2;
            this.hiId = Math.floor(b.res / 1000);
            this.loId = b.res % 1000;
            this.hiTier = MHData.monsters[this.hiId].tier;
            this.loTier = MHData.monsters[this.loId].tier;
            io.tiers(this.hiTier, this.loTier);
            this.p = 0;
            this.p = this.pct();
            this.chanceBar();
            this.boostBtn(true);
            switch (this.state) {
            case 0: io.show(false); io.timer(false); io.noti(false); break;
            case 1: io.show(true); io.timer(this.cur !== TAB); io.noti(false); break;
            default: io.show(true); io.timer(false); io.noti(true); io.dialog('Oh?'); break;
            }
            io.resetScale();
            return true;
        },
        /** GetHigherTierPercentage. */
        pct: function () { return MHRules.hatchPct(this.hiTier, this.taps + this.unsaved, this.p); },
        /** UpdateChanceBar: thanh + hai số % + bong bóng theo đầu thanh. */
        chanceBar: function () { this.io.bar(this.p); },
        /** UpdateBoostButton(updateBasePrice). */
        boostBtn: function (update) {
            var R = MHRules, B = R.BREED;
            if (this.p < B.BOOST && !MHProfile.boostHatch()) {
                this.func = 0;
                this.io.boost('Boost ' + B.BOOST + '% tier ' + R.TIER_NAME[this.hiTier] + '\n<size=150%>' +
                              this.boostPrice(update) + ' <sprite=0>');
            } else {
                this.func = 1;
                this.io.boost('Finish now\n<size=150%>' + this.timePrice() + ' <sprite=0>');
            }
        },
        /** GetBoostPercentagePrice(updateBasePrice). */
        boostPrice: function (update) {
            if (update) this.base = MHRules.boostBase(this.hiTier);
            return MHRules.boostPrice(this.base, this.p);
        },
        /** GetBoostTimePrice. */
        timePrice: function () { return MHRules.finishPrice(this.next - MHProfile.now()); },
        /** Update: chạy mọi khung, ở tab nào cũng vậy. */
        update: function (dt) {
            if (!this.inited) return;
            var io = this.io, B = MHRules.BREED, ms;
            if (this.unsaved > 0) {
                this.countdown -= dt;
                if (this.countdown <= 0) this.saveTaps();
            }
            if (this.state === 1) {
                ms = this.next - MHProfile.now();
                if (ms >= 0) {
                    io.dialog('Egg hatches in\n<size=150%>' + MHRules.clock(ms));
                    io.timerText(MHRules.clockHM(ms));
                } else {
                    io.timer(false);
                    this.state = 2;
                    if (this.cur !== TAB) io.noti(true);
                    io.dialog('OH?');
                    if (this.cur === TAB) this.finish();
                }
            } else if (this.state === 0) {
                ms = this.next - MHProfile.now();
                if (ms < 0) {
                    if (this.cur !== TAB) io.timer(true);
                    io.show(true);
                    this.state = 1;
                    this.next = this.last + B.HATCH_MIN * 60000;
                    if (this.cur !== TAB) return;
                    io.respawn();
                } else io.dialog('New egg may appear in\n' + MHRules.clock(ms));
            }
        },
        /** OnClickEgg (Background của tab, cả màn). */
        tap: function () {
            if (this.state === 2) { this.finish(); return; }
            if (this.state !== 1) return;
            this.io.tapFx();
            if (!this.clicked) this.io.pointerOff();
            this.clicked = true;
            this.unsaved++;
            this.p = this.pct();
            this.io.pct(this.p);
        },
        /** SaveTapCount. */
        saveTaps: function () {
            if (this.unsaved <= 0) return;
            this.taps += this.unsaved;
            this.unsaved = 0;
            MHProfile.setBreedTaps(this.taps);
            this.countdown = MHRules.BREED.SAVE_DELAY;
            this.chanceBar();
            this.boostBtn(false);
        },
        /** OnBoostButtonClicked. */
        boost: function () {
            var R = MHRules, B = R.BREED, price = this.func === 0 ? this.boostPrice(false) : this.timePrice();
            if (MHProfile.gems() < price) { this.io.outOfGem(price); return; }
            MHProfile.spendGems(price);
            this.io.paid(price);
            if (this.func === 0) {
                this.io.boostDialog('Awesome! Your monster egg have ' + B.BOOST + '% chance hatched into a tier ' +
                                    R.TIER_NAME[this.hiTier] + ' monster');
                MHProfile.setBoostHatch();
                this.p = B.BOOST;
                var t = R.boostTaps(this.hiTier);
                if (t >= 0) this.unsaved = t - this.taps;
                this.chanceBar();
                this.boostBtn(false);
            } else this.next = MHProfile.now() - 1000;
        },
        /** Thêm 10/10 (anh duyệt): xem hết video thì nở ngay — như "Finish now" bằng gem, không trừ gem. */
        videoHatch: function () {
            if (this.state !== 1) return false;
            this.next = MHProfile.now() - 1000;
            return true;
        },
        /**
         * Cheat gói test (popup CHEAT, góp ý anh 06/11 "breed trứng nhanh"): trứng đang ấp nở sau sec giây — dời mốc bắt đầu
         * ấp (lưu hồ sơ, vào lại sảnh vẫn giữ). Đang chờ trứng mới (state 0) thì trứng hiện ngay rồi cũng nở sau sec giây
         * (update(): next = last + HATCH_MIN). Trứng đã nở xong chờ mở (state 2) thì thôi.
         */
        cheatHatch: function (sec) {
            if (!this.inited || this.state === 2) return false;
            var B = MHRules.BREED, now = MHProfile.now();
            this.last = now + sec * 1000 - B.HATCH_MIN * 60000;
            MHProfile.setBreedLast(this.last);
            if (this.state === 0) this.next = now - 1;
            else this.next = this.last + B.HATCH_MIN * 60000;
            return true;
        },
        /** FinishHatching: mở BreedPopup (popup cộng kẹo ngay lúc mở) rồi sang mùa mới, không có hoạt cảnh trứng mới. */
        finish: function () {
            var r = MHRules.hatchRoll(this.p, this.rng() * 100);
            this.p = r.p;
            this.io.hatch(r.high ? this.hiId : this.loId);
            if (this.newSeason()) this.setup();
        },
        /** OnStartFocusTab (event 3001, lúc tab bắt đầu trượt). */
        onStartFocus: function (k) {
            if (!this.inited) return;
            if (this.cur === TAB) {
                if (k === TAB || this.state !== 1) return;
                this.io.timer(true);
                return;
            }
            if (k !== TAB) return;
            this.io.timer(false);
        },
        /** OnSceneTabFocused (event 3002, lúc trượt xong). */
        onFocused: function (k) {
            if (!this.inited) { this.cur = k; return; }
            if (this.cur === TAB) {
                if (k !== TAB) this.saveTaps();
            } else if (k === TAB && this.state === 2) {
                // gốc gọi FinishHatching khi cur còn là tab cũ -> SetupHatch bật đồng hồ ngay trên nút Breed đang chọn
                // (lỗi gốc, đã sửa: đặt cur trước để mùa mới thấy đúng tab hiện tại)
                this.cur = k;
                this.finish();
                this.io.noti(false);
            }
            this.cur = k;
        }
    };

    // ------------------------------------------------------------------ hiệu ứng
    /*
     * Particles/Alpha Blended (vật liệu Heart_01, _TintColor (1,1,1,1)): màu = 2 x màu hạt x tint x texture, kẹp [0, 1]
     * (khung hình LDR), blend SrcAlpha OneMinusSrcAlpha. Sprite cocos: texture alpha nhân sẵn -> chia lại; màu đỉnh để
     * thẳng (setOpacityModifyRGB false); xuất nhân sẵn, blend (ONE, ONE_MINUS_SRC_ALPHA).
     */
    var VSH = 'attribute vec4 a_position;\nattribute vec2 a_texCoord;\nattribute vec4 a_color;\n' +
              '#ifdef GL_ES\nvarying lowp vec4 v_fragmentColor;\nvarying mediump vec2 v_texCoord;\n' +
              '#else\nvarying vec4 v_fragmentColor;\nvarying vec2 v_texCoord;\n#endif\n' +
              'void main() {\n    gl_Position = CC_PMatrix * a_position;\n    v_fragmentColor = a_color;\n' +
              '    v_texCoord = a_texCoord;\n}\n';
    function fsh(pma) {
        return '#ifdef GL_ES\nprecision mediump float;\n#endif\nvarying vec4 v_fragmentColor;\nvarying vec2 v_texCoord;\n' +
               'void main() {\n    vec4 t = texture2D(CC_Texture0, v_texCoord);\n' +
               (pma ? '    vec3 rgb = t.a > 0.0 ? t.rgb / t.a : vec3(0.0);\n' : '    vec3 rgb = t.rgb;\n') +
               '    vec4 c = clamp(2.0 * v_fragmentColor * vec4(rgb, t.a), 0.0, 1.0);\n' +
               '    gl_FragColor = vec4(c.rgb * c.a, c.a);\n}\n';
    }
    var _progs = {};
    // mất context GL (Android dựng lại renderer): program cũ vô hiệu, lần sau dựng lại. Listener gọi qua MHBreed
    // (bản đang chạy): CdnUpdater nạp lại file thì listener đóng trên _progs của bản cũ (xem MHArt, 12/10)
    function lost() { _progs = {}; }
    if (typeof cc !== 'undefined' && cc.eventManager && !cc._mhBreedLost) {
        cc._mhBreedLost = true;
        cc.eventManager.addCustomListener('event_renderer_recreated', function () {
            if (MHBreed._lost) MHBreed._lost();
        });
    }
    function alphaBlended(s) {
        var tex = s.getTexture && s.getTexture(), pma = !!(tex && tex.hasPremultipliedAlpha && tex.hasPremultipliedAlpha());
        var key = pma ? 'p' : 's';
        try {
            if (!_progs[key]) { _progs[key] = cc.GLProgram.createWithByteArrays(VSH, fsh(pma)); _progs[key].retain(); }
            s.setGLProgramState(cc.GLProgramState.getOrCreateWithGLProgram(_progs[key]));
        } catch (e) { cc.log('MHBreed: shader ' + e); }
        if (s.setOpacityModifyRGB) s.setOpacityModifyRGB(false);
        s.setBlendFunc(cc.ONE, cc.ONE_MINUS_SRC_ALPHA);
    }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    /**
     * EggClickEffect: 1 hạt lúc t 0, đời 0,8 s; SingleSidedEdge bán kính 1,41 m -> x ngẫu nhiên trên đoạn ±141 px, bay
     * thẳng lên 4-6 m/s; cỡ 0,6 m (60 px), xoay đầu ±10 độ, màu (1, 0, 0); alpha 1 tới 73% đời rồi giảm thẳng về 0.
     */
    function heart(parent, x, y, z) {
        var s = MHArt.fx('Heart_01'), w = MHArt.size('fx/Heart_01').w || 64, v = rnd(400, 600), life = 0.8;
        alphaBlended(s);
        s.setColor(cc.color(255, 0, 0));
        s.setScale(60 / w);
        s.setRotation(rnd(-10, 10));
        s.setPosition(x + rnd(-141, 141), y);
        parent.addChild(s, z || 0);
        s.runAction(cc.sequence(cc.spawn(cc.moveBy(life, 0, v * life),
                                         cc.sequence(cc.delayTime(life * 0.73), cc.fadeOut(life * 0.27))), cc.removeSelf()));
    }
    function oq(a) { return a.easing(cc.easeQuadraticActionOut()); }
    var BAR_TAG = 7311;         // action ruột thanh chạy lúc vào tab (dừng khi số liệu đổi)

    // ------------------------------------------------------------------ tab
    function Tab(lobby) {
        this.lobby = lobby;
        var bg = lobby.bar[TAB].bg;
        this.timeNode = MHLayout.find(bg, 'TimeRemainText');
        this.notiNode = MHLayout.find(bg, 'OhBackground');
        this.n = null;
        this.node = null;
        this._st = { tiers: null, barP: null, txtP: null, boost: null, dlg: null, show: true, ptrOff: false };
        this._shown = {};
        // lớp hiệu ứng ở gốc cảnh: trên container các tab (z 0), dưới thanh tab (20) và popup
        this.fx = new cc.Node();
        lobby.stage.addChild(this.fx, 1);
        this.model = new Model(this);
        this.model.init();
    }
    Tab.prototype = {
        /** Sảnh dựng xong bố cục BreedLayout: tìm node, gắn chạm, áp lại mọi lệnh Model đã nhớ. Trả đối tượng tab. */
        attach: function (node) {
            var f = function (p) { return MHLayout.find(node, p); }, self = this, L = this.lobby;
            var cs = f('eggSection/ChanceSection');
            var n = this.n = {
                sec: f('eggSection'), cs: cs, egg: f('eggSection/EggIncubator/egg'), pointer: f('eggSection/EggIncubator/pointer'),
                barBg: MHLayout.find(cs, 'chanceBarBg'), wrap: MHLayout.find(cs, 'higherTierChanceWrapper'),
                barHi: MHLayout.find(cs, 'higherTierChanceWrapper/higherTierChance'),
                hiPct: MHLayout.find(cs, 'HigherTierPercentageText'), loPct: MHLayout.find(cs, 'LowerTierPercentageText'),
                hiBg: MHLayout.find(cs, 'HigherTierBg'), loBg: MHLayout.find(cs, 'LowerTierBg'),
                hiType: MHLayout.find(cs, 'HigherTierBg/HIgherTierText'), loType: MHLayout.find(cs, 'LowerTierBg/LowerTierText'),
                deco: MHLayout.find(cs, 'decoDialog'), dlg: f('dialogBg (1)/DialogText'),
                boostBtn: f('dialogBg (1)/BoostBtn'), boostBg: f('dialogBg (1)/BoostBtn/buttonBg'),
                boostTxt: f('dialogBg (1)/BoostBtn/boostbtnText'), bgTap: f('Layout/Background'),
                track: MHLayout.find(cs, 'mcBarTrack'), fillAt: MHLayout.find(cs, 'mcBarFill')
            };
            // góp ý 06/11 ("thanh progress % bị lệch"): thanh 3 lớp Codex — rãnh mc_bar_track < ruột ProgressTimer mc_bar_fill
            // (mặt cắt thẳng) < viền rỗng mc_bar_rim (tools/mh_reskin.py _BREED_ADD); ruột dựng ở chỗ giữ mcBarFill
            if (n.fillAt) {
                n.fill = MHArt.bar('OfficialSpriteCollection2/mc_bar_fill', 0);
                n.fillAt.addChild(n.fill, 0);
                MHLayout.restamp(n.fill);
            }
            this.node = node;
            // decoDialog (z thế giới -6,1) vẽ trên trái tim (-5,3) và hiệu ứng trứng mới (-4,3): dời sang lớp trên lớp hiệu
            // ứng, giữ toạ độ trong ChanceSection; lớp bám vị trí + tỉ lệ ChanceSection (tick)
            this.decoHold = new cc.Node();
            L.stage.addChild(this.decoHold, 2);
            if (n.deco) {
                n.deco.retain();
                n.deco.removeFromParent(false);
                this.decoHold.addChild(n.deco);
                n.deco.release();
            }
            this._sync();
            // Background (tk2dUIItem OnClickEgg, cả tab; không co, không tiếng); BoostBtn đăng ký SAU để được ưu tiên,
            // tk2dUITweenItem nằm ở BoostBtn (co cả chữ) 0,97, vùng chạm là BoxCollider của buttonBg
            L.scope.on(n.bgTap, function () { self.model.tap(); }, { press: false });
            // uiItem gốc là buttonBg, tween (0,97) nằm trên BoostBtn
            L.scope.on(n.boostBtn, function () { self.model.boost(); }, { rect: n.boostBg ? n.boostBg._hit : null, ui: n.boostBg });
            this._videoBtn(node);
            var st = this._st;
            if (st.tiers) this._tiers();
            if (st.barP !== null) this._bar();
            if (st.txtP !== null) this._pct();
            if (st.boost !== null) this._set('boostTxt', st.boost);
            if (st.dlg !== null) this._set('dlg', st.dlg);
            this._show();
            if (st.ptrOff && n.pointer) n.pointer.setVisible(false);
            return this;
        },
        onFocus: function () {},
        /**
         * Wow 05/11 (MH_FX): vào tab thì lồng ấp bung, hộp thoại thợ săn trượt lên + bung, nút Boost thở. Không đụng
         * eggSection / ChanceSection (lớp bong bóng decoHold bám vị trí + tỉ lệ của chúng) và trứng (hoạt cảnh trứng mới).
         */
        wow: function () {
            if (!this.n) return;
            var F = MH_FX, L = MHLayout, inc = MHLayout.find(this.node, 'eggSection/EggIncubator'), dl = MHLayout.find(this.node, 'dialogBg (1)');
            L.popIn(inc, F.tab0, { from: 0.7, over: 1.05 });
            L.slideIn(dl, F.tab0, 0, -160, 0.3);
            L.popIn(dl, F.tab0, { from: 0.8, over: 1.04 });
            if (this.n.boostBtn && !this.n.boostBtn._br) L.popBreathe(this.n.boostBtn, F.tab0 + 0.1, F.breatheSoft);
            // ruột thanh chạy từ 0 tới số hiện tại (luật progress bar: mở trang cho thanh chạy dần)
            var fl = this.n.fill, p = this._st.barP;
            if (fl && p > 0 && cc.progressFromTo) {
                fl.stopActionByTag(BAR_TAG);
                var a = cc.progressFromTo(F.barT, 0, p).easing(cc.easeSineOut());
                a.setTag(BAR_TAG);
                fl.runAction(a);
            }
        },
        /** Mỗi khung (sảnh gọi, cả khi chưa dựng tab): luật + lớp bong bóng bám ChanceSection. */
        tick: function (dt) {
            this.model.update(dt);
            if (!this.n) return;
            this._sync();
            this._vt -= dt;
            if (this._vt <= 0) { this._vt = 0.5; this.vid.setVisible(this.model.state === 1 && MHBattlePopups.adReady()); }
        },
        /**
         * Thêm 10/10 (anh duyệt): bong bóng video cạnh lồng ấp (btn_talkvideo + icon_video, dáng decoDialog của tab, nhấp
         * nhô) — trứng đang ấp + có video thì hiện. Chạm: thoại mời tầng 1 mặt Offer, một nút icon video (như đảo gem free,
         * chạm nền là thôi) -> BlackCover tầng 0 -> xem hết video thì nở ngay (Model.videoHatch, rồi FinishHatching như cũ).
         */
        _videoBtn: function (node) {
            var self = this, L = this.lobby, B = MHBattlePopups;
            var d = { n: 'videoHatch', p: [300, 280], z: -2.9, sp: 'OfficialSpriteCollection/btn_talkvideo', ss: [1.5, 1.5],
                      flt: [0, 15, 0.6],
                      c: [{ n: 'icon', p: [2, 12], z: -0.1, sp: 'OfficialSpriteCollection/icon_video', ss: [2, 2] }] };
            this.vid = MHLayout.build(d);
            this.vid.setVisible(false);
            node.addChild(this.vid, MHLayout.zOrder(d));
            MHLayout.restamp(this.vid);
            this._vt = 0;
            L.scope.on(this.vid, function () {
                if (self.model.state !== 1) return;
                B.dialog(L, { text: 'Watch a video to hatch your egg right now!', ok: '<sprite=2>', mood: 2, layer: 1,
                              onOk: function () {
                                  var cover = B.blackCover(L, MHLayout.layerZ(L, 0) + 39);
                                  B.rewarded(function (got, shown) {
                                      if (!shown) return;
                                      cover.close();
                                      if (got) self.model.videoHatch();
                                  }, true);
                              } });
            }, { down: 0.95 });
        },
        _sync: function () {
            var n = this.n, L = this.lobby, c = L.container, t = this.node, h = this.decoHold;
            h.setPosition(c.getPositionX() + t.getPositionX() + n.sec.getPositionX() + n.cs.getPositionX(),
                          c.getPositionY() + t.getPositionY() + n.sec.getPositionY() + n.cs.getPositionY());
            h.setScale(n.cs.getScaleX(), n.cs.getScaleY());
            h.setVisible(n.cs.isVisible() && n.sec.isVisible() && t.isVisible());
        },
        /** Đặt chữ node k (bỏ qua nếu không đổi); tab chưa gắn thì thôi — attach áp lại từ _st. */
        _set: function (k, s) {
            if (!this.n || !this.n[k] || this._shown[k] === s) return;
            this._shown[k] = s;
            MHLayout.setText(this.n[k], s);
        },
        _tiers: function () {
            var n = this.n, hi = this._st.tiers[0], lo = this._st.tiers[1];
            var ch = MHLobbyPopups.tierColor(hi), cl = MHLobbyPopups.tierColor(lo);
            this._set('hiType', MHRules.TIER_NAME[hi]);
            this._set('loType', MHRules.TIER_NAME[lo]);
            [[n.barBg, cl], [n.loBg, cl], [n.barHi, ch], [n.hiBg, ch], [n.track, cl]].forEach(function (e) {
                if (e[0] && e[0]._vis) MHArt.tint(e[0]._vis, e[1]);
            });
            if (n.fill) MHArt.tint(n.fill, ch);
        },
        /**
         * Hai số % (góp ý anh 06/11: "số % nên để 1 chữ số sau dấu phẩy thôi"): một chữ số thập phân (37.5%); số thấp = 100 -
         * số cao ĐÃ làm tròn (tổng luôn 100.0).
         */
        _pct: function () {
            var t = Math.round(F(this._st.txtP) * 10);
            this._set('hiPct', (t / 10).toFixed(1) + '%');
            this._set('loPct', ((1000 - t) / 10).toFixed(1) + '%');
        },
        /**
         * Gốc: chanceBarBg rộng 5,6 (scale gốc) -> wrapper scale x = 5,6 x p / 100 (wrapper vẫn giữ cho số liệu); thanh 3 lớp:
         * ruột ProgressTimer = p %, bong bóng decoDialog theo đầu ruột (mép trái ruột + rộng ruột x p / 100).
         */
        _bar: function () {
            var n = this.n, p = this._st.barP, sx = F(F(F(5.6) * F(p)) / 100);
            if (n.wrap) n.wrap.setScaleX(sx);
            if (n.fill) {
                n.fill.stopActionByTag(BAR_TAG);
                n.fill.setPercentage(p);
                if (n.deco) {
                    var w = MHArt.size('OfficialSpriteCollection2/mc_bar_fill').w;
                    n.deco.setPositionX(n.fillAt.getPositionX() + w * (p / 100 - 0.5));
                }
            } else if (n.deco && n.wrap) n.deco.setPositionX(n.wrap.getPositionX() + 102 * sx);
        },
        _show: function () {
            var n = this.n, on = this._st.show;
            if (n.egg) n.egg.setVisible(on);
            if (n.cs) n.cs.setVisible(on);
            this._sync();
        },
        // ---- io của Model
        tiers: function (hi, lo) { this._st.tiers = [hi, lo]; if (this.n) this._tiers(); },
        pct: function (p) { this._st.txtP = p; if (this.n) this._pct(); },
        bar: function (p) { this._st.barP = p; this._st.txtP = p; if (this.n) { this._bar(); this._pct(); } },
        boost: function (s) { this._st.boost = s; this._set('boostTxt', s); },
        dialog: function (s) { this._st.dlg = s; this._set('dlg', s); },
        show: function (on) { this._st.show = on; if (this.n) this._show(); },
        timer: function (on) { if (this.timeNode) this.timeNode.setVisible(on); },
        timerText: function (s) { if (this._shown.time !== s) { this._shown.time = s; MHLayout.setText(this.timeNode, s); } },
        noti: function (on) { if (this.notiNode) this.notiNode.setVisible(on); },
        pointerOff: function () { this._st.ptrOff = true; if (this.n && this.n.pointer) this.n.pointer.setVisible(false); },
        /** SetupHatch cuối: trứng + ChanceSection về tỉ lệ 1 (không dừng tween đang chạy). */
        resetScale: function () {
            if (!this.n) return;
            if (this.n.egg) this.n.egg.setScale(1);
            if (this.n.cs) this.n.cs.setScale(1);
        },
        /** Update 0 -> 1 khi đang ở tab: trứng 0 -> 1 trong 1 s, ChanceSection (0, 1) -> 1 trong 0,7 s (OutQuad), EggRespawnEffect. */
        respawn: function () {
            var n = this.n;
            if (!n) return;
            n.egg.setScale(0);
            n.egg.runAction(oq(cc.scaleTo(1.0, 1)));
            n.cs.setScale(0, 1);
            n.cs.runAction(oq(cc.scaleTo(0.7, 1)));
            var p = this._fxAt(n.egg, 100);
            MHUpgrade.FX.eggRespawn(this.fx, p.x, p.y, 0);
        },
        /** Điểm (x, y + dy) của node trên lớp hiệu ứng. */
        _fxAt: function (node, dy) {
            var w = node.convertToWorldSpace(cc.p(0, 0)), p = this.fx.convertToNodeSpace(w);
            return { x: p.x, y: p.y + dy };
        },
        /** OnClickEgg: EggClickEffect 2 m trên tâm trứng (z trứng - 5) + sfx_click_egg (mọi lần chạm, không giới hạn). */
        tapFx: function () {
            var n = this.n;
            if (n && n.egg) { var p = this._fxAt(n.egg, 200); heart(this.fx, p.x, p.y, 1); }
            MHSound.play('sfx_click_egg', true);
        },
        hatch: function (id) { MHUpgrade.hatch(this.lobby, id); },
        outOfGem: function (price) { MHLobbyPopups.outOfGem(this.lobby, price, 1); },
        paid: function () { MHSound.play('sfx_buy_confirm'); this.lobby.refreshTop(); },
        boostDialog: function (s) { MHBattlePopups.dialog(this.lobby, { text: s, ok: 'Cool!', layer: 1, mood: 1 }); }
    };

    return { Model: Model, Tab: Tab, heart: heart, _lost: lost };
})();
