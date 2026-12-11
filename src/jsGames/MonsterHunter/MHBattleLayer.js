// FILE: src/jsGames/MonsterHunter/MHBattleLayer.js
/**
 * MHBattleLayer — màn chơi Safari của Monster Catch: nền theo khu, số điểm mờ giữa màn, HUD (thanh gem, thanh
 * item, dock 4 ô skill, nút pause/thống kê) dựng từ PlayScene gốc, quái + thanh ký hiệu, nét vẽ, hiệu ứng.
 *
 * Logic nằm hết ở MHBattle (mét); lớp này mỗi khung gọi b.update(dt) (trừ lúc có popup: thế giới đứng hình như
 * bản gốc) rồi rút sự kiện ra vẽ. Quái/đối tượng skill: dựng node một lần, mỗi khung chỉ setPosition/setScale.
 *
 * Thanh ký hiệu = FlatHealthBarManager gốc: ô frame_gesture_5 x1,2 (rộng ô + 0,04 m), thanh frame_HP_5 kéo theo
 * số ô, đặt ở (0, bán kính + 0,2 m) trên tâm quái; mạng > 1 thì chữ "xN" bên phải. Mất ô (nét trúng / skill): khung ô
 * trắng 0,18 s rồi explosionstart ở ký hiệu và ô biến, các ô còn lại trượt về giữa 0,3 s (OutQuad); quái còn ô thì
 * loé trắng 0,25 s + nảy (MonsterBehavior.SetDamageEffect). Quái luôn lắc nhẹ quanh trục Z (đứng hình thì thôi).
 * Hết ô: bóng mở hút quái (co 0,25 s), bóng đóng, lắc 3D 0,25 s rồi bay về nút thống kê (bắt được) hoặc lắc 2 nhịp
 * rồi bung ra (WildFaint_*). Behit theo skillType của Dealdam; item: hiệu ứng cả màn gốc (thiên thạch / lốc / bão tuyết).
 * Skill đội (đạn, tia, vẻ khống chế, hiệu ứng ở mình / nút skill, vòng sáng sau lưng): MHSkillFx theo prefab gốc.
 *
 * Trận Challenge (o.survival = dòng SurvivalLevelConfig, o.level = chỉ số dòng; lastScene 3 gốc): nền theo theme khu
 * Challenge, chữ giữa màn chỉ để hiện "FINAL WAVE", thanh gem chế độ 0 (gem hồ sơ) tới lúc hồi sinh, pause / thống kê /
 * mất focus mở TourPausePopup, hết trận mở SurvivalGameoverPopup (MHSurvival).
 */
var MHBattleLayer = cc.Layer.extend({
    ctor: function (scene, zone, o) {
        this._super();
        o = o || {};
        this.scene = scene;
        this.zone = zone || 0;
        this.opts = o;
        this.paused = false;
        this.popups = [];
        this.views = {};
        this.stage = MHLayout.stage(this, 0, o.survival ? 'SurvivalScene' : 'PlayScene');
        this.hy = this.stage.hy;
        this.hx = this.stage.hx;
        this.input = new MHLayout.Input(this);
        this.scope = this.input.push(new MHLayout.Scope('battle'));
        this.scope.modal = true;
        this._buildBackground();
        this._buildScore();
        this.world = new cc.Node();
        this.stage.addChild(this.world, 10);
        this._buildHud();
        // vệt vẽ theo Line shop, đời của prefab (NewVisualGestureDraw không đổi Lifetime); nằm trên HUD như gốc
        this.trail = MHTrail.create(this.stage, 40, MHProfile.lineCode());
        this.pts = null;

        var self = this;
        this.b = MHBattle.create({
            zone: this.zone, team: o.team || MHProfile.teamForBattle(), hy: this.hy / 100, hx: this.hx / 100, rng: Math.random,
            noSpawn: !!o.noSpawn, survival: o.survival || null, level: o.level | 0,
            hasItem: function () { return MHProfile.itemCount(0) + MHProfile.itemCount(1) + MHProfile.itemCount(2) > 0; }
        });
        this._initMembers();
        this.sfx = new MHSkillFx(this);
        // tiếng boss (BossSkill12 / 18 / 19 / 40) không nằm trong bộ COMMON: nạp trước, phát lần đầu khỏi khựng
        MHSound.preloadList(MHBattleLayer.BOSS_SFX);
        this._refreshItems();
        // GemBarIncrementEffect của PlayScene (createGemDur 0,5, flyingDur 0,9, delay 0,1, nhảy 2-3,5 m như sảnh); gem bay vẽ ở
        // z 30 trên stage: trên quái (10) và HUD (20), dưới vệt vẽ (40) và popup
        this.gemShow = 0;
        this.gem = new MHRewardBall.GemBar(this._gemHost());
        // GemBarManager.displayMode: 0 (mặc định, gem hồ sơ) tới khi GameLogicSystem.OnStartGame (Safari) / Revive
        // (Challenge) đặt 1
        this.gemMode = o.survival ? 0 : 1;
        this._gemsRefresh();
        // Challenge: SurvivalLogicSystem.OnStartGame tắt backgroundScore (chỉ bật lại cho "FINAL WAVE")
        if (o.survival) this.scoreNode.setVisible(false);
        else this._setScore(0);
        this.scope.drag = {
            began: function (pt) { return self._strokeBegan(pt); },
            moved: function (pt) { self._strokeMoved(pt); },
            ended: function (pt, cancel) { self._strokeEnded(pt, cancel); }
        };
        this._keys = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                self.onBack();
            }
        });
        cc.eventManager.addListener(this._keys, this);
        // PlaySceneInit.OnApplicationFocus(false): không có popup thì mở pause (cả lúc đang hết trận)
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.CUSTOM, eventName: 'game_on_hide', callback: function () { self._onHide(); }
        }), this);
        this.scheduleUpdate();
        // trận có tutorial (MHTutorial.battleOpts): chưa gắn banner tới khi Director xong bài (tutorialDone)
        this.tutorial = !!o.tutorial;
        // rương quà trong trận (thêm 10/10): chỉ trận Safari
        this._gift = o.survival ? null : { run: 0, chk: 0, node: null, left: 0 };
        // chẩn đoán crash / giật, chỉ gói test (MHSettingTab.cheatOn): mỗi giây một dòng logcat "MH hb" (_hbTick)
        this._hb = typeof MHSettingTab !== 'undefined' && MHSettingTab.cheatOn() ? { t: 0, run: 0, n: {}, f: 0, mx: 0 } : null;
        if (this._hb) cc.log('MH hb start zone ' + this.zone + (o.survival ? ' survival' : ''));
        if (o.onStart) o.onStart(this);
        if (o.noCooldown) this._noCooldown();
    },

    onEnter: function () {
        this._super();
        // soundConnection PlayScene = playSceneMusic: nạp scene thì crossfade 1 s từ nhạc sảnh
        MHSound.crossTo('battle', 1);
        if (typeof CasualAds !== 'undefined') CasualAds.runStarted();
        if (!this.tutorial) this._bannerOn();
    },
    onExit: function () {
        if (this._banner) {
            CasualAds.detachBanner(this);
            try { MyGameAds.getInstance().hideBanner(); } catch (e) {}
        }
        if (this.input) this.input.release();
        this._super();
    },
    /**
     * Banner NEO ĐÁY (anh chốt 09/10; lệ chung game casual là neo trên — CasualAds.attachBanner): chỉ gắn khi không còn
     * tutorial. Bản gốc không có quảng cáo banner nên không có bố cục nào để theo.
     */
    _bannerOn: function () {
        if (this._banner || typeof CasualAds === 'undefined' || typeof MyGameAds === 'undefined') return;
        this._banner = true;
        CasualAds.attachBanner(this, 'MonsterHunter', this._onBanner.bind(this), MyGameAds.BannerAnchor.Bottom);
    },
    /** Director tutorial xong bài (EndTutorial / bỏ dở): giờ mới hiện banner. */
    tutorialDone: function () {
        if (!this.tutorial) return;
        this.tutorial = false;
        this._bannerOn();
    },
    /**
     * Banner đáy cao h (đơn vị thiết kế màn): neo dưới (dock 4 ô đội, pause, thống kê) nâng lên đúng chiều cao banner, sân
     * logic nâng theo (MHBattle.setFloor: đất, chỗ đứng đội, vạch nguy hiểm). Chỉ NÂNG: banner tắt giữa trận (no-fill lúc
     * refresh) thì giữ nguyên, khỏi giật cả sân xuống rồi lại lên.
     */
    _onBanner: function (h) {
        var dy = (h || 0) / this.stage.K;
        if (!this.ancLC || !(dy > (this.floorPx || 0) + 0.5)) return;
        if (this.lcY === undefined) this.lcY = this.ancLC.getPositionY();
        this.floorPx = dy;
        this.ancLC.setPositionY(this.lcY + dy);
        this.b.setFloor(dy / 100);
    },

    // ------------------------------------------------------------------ dựng cảnh
    /** PlaySceneInit.Start: BackgroundPrefab/background + theme của khu (Challenge: GetThemeId(chapter - 1), khu 12 = 3). */
    _buildBackground: function () {
        var bg = MHLayout.build('background' + MHProfile.themeOf(this.zone));
        bg.setVisible(true);
        // nền dọc (ảnh 1280 điểm ảnh) kéo cho phủ hết chiều cao máy dài hơn 16:9 (và bề ngang khi camera FitHeight)
        var lay = MHLayout.find(bg, 'layout');
        var kids = lay ? lay.getChildren() : [];
        for (var i = 0; i < kids.length; i++) {
            var d = kids[i]._def;
            if (!d || !d.sp || !/background/i.test(d.sp)) continue;
            var sz = MHArt.size(d.sp);
            var need = (this.hy * 2 + 8) / (sz.h * (d.ss ? d.ss[1] : 1));
            if (need > 1) kids[i].setScaleY(need);
            need = (this.hx * 2 + 8) / (sz.w * (d.ss ? d.ss[0] : 1));
            if (need > 1) kids[i].setScaleX(need);
        }
        // BackgroundBehavior.Start -> ScreenfitBehavior.SetLayoutFullScreen: vách đá neo trái / phải ra mép màn thật
        MHLayout.fitLayouts(bg, this.hy, this.hx);
        this.stage.addChild(bg, 0);
        this.bg = bg;
    },
    _buildScore: function () {
        var d = MHLayout.def('PlayScene', 'backgroundScore');
        this.scoreNode = MHLayout.build(d);
        this.stage.addChild(this.scoreNode, 2);
        // cỡ dòng "ZONE n" so với số (gốc 12%; reskin ghi tx.zp vì số nhỏ lại còn một nửa)
        this.zonePct = (d && d.tx && d.tx.zp) || 12;
    },
    _setScore: function (s) {
        MHLayout.setText(this.scoreNode, s + '\n<size=' + this.zonePct + '%>ZONE ' + (this.zone + 1));
    },
    _buildHud: function () {
        var cam = MHLayout.build(MHLayout.def('PlayScene', 'tk2dCamera'), { hy: this.hy, hx: this.hx });
        this.stage.addChild(cam, 20);
        this.hud = cam;
        this.ancUR = MHLayout.find(cam, 'Anchor (UpperRight)');
        this.ancUL = MHLayout.find(cam, 'Anchor (UpperLeft)');
        this.ancLC = MHLayout.find(cam, 'Anchor (LowerCenter)');
        this.gemBar = MHLayout.find(this.ancUR, 'GemBar');
        this.itemBar = MHLayout.find(this.ancUL, 'item bar');
        this.pg = MHLayout.find(this.ancLC, 'playgroundContainer');
        this.dock = MHLayout.find(this.pg, 'Ground');
        this.dangerNoti = MHLayout.find(this.pg, 'dangerousNoti');
        this.skillNoti = MHLayout.find(this.pg, 'skillNoti');
        this.statBtn = MHLayout.find(this.ancLC, 'statisticBtn');
        var self = this;
        this.scope.on(MHLayout.find(this.ancLC, 'pauseBtn'), function () { self.openPause(0); });
        this.scope.on(this.statBtn, function () { self.openPause(1); });
        this.scope.on(this.itemBar, function () { self.openItems(false); });
        this._flash(this.dangerNoti);
        this._flash(this.skillNoti);
    },
    /** FlashingEffect: alpha qua lại 70% <-> 100% mỗi 0,3 s (chỉ chạy khi node hiện). */
    _flash: function (n) {
        if (!n || !n._vis) return;
        var a = n._vis.getOpacity();
        n._vis.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.3, Math.round(a * 0.7)), cc.fadeTo(0.3, a))));
    },

    // ------------------------------------------------------------------ đội
    _initMembers: function () {
        this.mviews = [];
        var b = this.b, self = this;
        for (var i = 0; i < 4; i++) {
            var node = MHLayout.find(this.pg, i ? 'MemberPrefab (' + i + ')' : 'MemberPrefab');
            var mb = b.member(i);
            // PlaySceneInit gốc: emptySlotObject[i].SetActive(myTeam[i] > 0). Khung ô (có mũi tam giác trên đầu)
            // chỉ nằm dưới ô CÓ quái; ô không quái để lộ ổ khoá Sprite8 (luôn bật), kể cả ô đã mở.
            var empty = MHLayout.find(this.dock, i ? 'emptySlot (' + i + ')' : 'emptySlot');
            if (empty) empty.setVisible(!!mb);
            // đợt 15: lòng ô khoá / lòng khung "M" (bỏ viền, cùng dưới vành ổ dock) — ô có quái thì lòng "M" thay hẳn lòng khoá
            var lock = MHLayout.find(this.dock, i ? 'Sprite8 (' + i + ')' : 'Sprite8');
            if (lock && empty) lock.setVisible(!mb);
            var v = { node: node, mb: mb, mon: null, icon: null, cover: null, cd: null, block: null, hl: null, hlBack: null,
                      home: node ? node.getPosition() : null, out: null };
            this.mviews.push(v);
            if (!node) continue;
            if (!mb) { node.setVisible(false); continue; }
            v.mon = MHLayout.find(node, 'PokemonPrefab');
            this._setSprite(v.mon, 'PokemonCollection/' + mb.id, null);
            v.icon = MHLayout.find(node, 'skillIcon');
            this._setSprite(v.icon, 'OfficialSpriteCollection/' + mb.id, MHBattleLayer.SK_SS);
            v.cover = MHLayout.find(v.icon, 'cover');
            v.cd = MHLayout.find(v.cover, 'countdown');
            v.block = MHLayout.find(v.icon, 'blockBtnObj');
            v.hl = MHLayout.find(node, 'highlighSkillBtn');
            v.hlBack = MHLayout.find(node, 'highlightMonsterBack');
            // việc 12 (anh 09/11 "thú đứng trên ô skill không thẳng ô skill do dáng"): dời HÌNH cho thân đứng giữa ô skill,
            // chân trên mép dock (MEMBER_X logic giữ nguyên); vòng sáng sau lưng theo hình
            var fix = MHBattleLayer.dockFix(mb.id, v.icon ? v.icon.getPositionX() : 0);
            v.fx = fix.x; v.fy = fix.y; v.cx = fix.cx; v.cy = fix.y + fix.mid;
            if (v.mon) v.mon.setPosition(v.fx, 23 + v.fy);
            if (v.hlBack) v.hlBack.setPosition(v.cx, 23 + v.cy);
            if (v.hl && v.hl._vis) v.hl._vis.runAction(cc.repeatForever(cc.rotateBy(1, 360)));
            if (v.hlBack && v.hlBack._vis) v.hlBack._vis.runAction(cc.repeatForever(cc.rotateBy(1, 360)));
            (function (k) {
                self.scope.on(v.icon, function () { self.tapSkill(k); });
            })(i);
            this._memberLook(i);
        }
    },
    _setSprite: function (node, name, ss) {
        if (!node) return;
        if (node._vis) node._vis.removeFromParent(true);
        var s = MHArt.sprite(name, ss);
        node.addChild(s, 0);
        node._vis = s;
        MHLayout.restamp(s);
    },
    /**
     * Vẻ một ô đội theo trạng thái (MemberObjectManager): hồi chiêu = số giây trên icon (icon KHÔNG tô tối — gốc không đổi
     * màu skillIcon), sẵn sàng = vòng sáng + nảy, bị chặn = dấu X đỏ. Gục: quái + nút cùng nhảy ra (_memberOut).
     */
    _memberLook: function (i) {
        var v = this.mviews[i], mb = this.b.member(i);
        if (!v || !mb || !v.icon) return;
        var alive = mb.alive && mb.on, ready = this.b.canUse(i);
        if (v.mon) v.mon.setVisible(alive || !!v.out);
        var cdOn = alive && mb.cd > 0 && !ready;
        if (v.cd) {
            v.cd.setVisible(cdOn);
            if (cdOn) {
                var s = String(Math.ceil(mb.cd));
                if (v.cdText !== s) { v.cdText = s; MHLayout.setText(v.cd, s); }
            }
        }
        if (v.block) v.block.setVisible(alive && mb.block > 0);
        if (v.hl) v.hl.setVisible(ready);
        if (v.ready !== ready) {
            v.ready = ready;
            // BouncingEffect của skillIcon (nén 0,09, bật 0,11, nghỉ 2,2 s): MemberObjectManager bật khi sẵn sàng,
            // tắt là Reset về tỉ lệ gốc (không kẹt méo giữa nhịp)
            MHLayout.bounce(v.icon, ready);
        }
    },
    /**
     * Thành viên gục (DamageManagerSystem.OnHPDropToZero, cả Safari lẫn Challenge): nút bất hoạt (tắt nảy + vòng sáng),
     * DisableSkillButton (tắt số hồi chiêu), rồi WildGroundAtk_JumpOut cho CẢ MemberPrefab (quái + nút skill) — DOJump tới vị
     * trí quái (TransformComponent = monsterSprite, +23 px) + (±1, -6) m, lực 2,2 m, JumpOutOfGroundDur 0,65 s; hết giờ
     * RemovePokemon tắt node (ObjectPool.Recycle = SetActive false), ô lộ khung "M" dock_emptyskill. Không có hiệu ứng khói.
     */
    _memberOut: function (i) {
        var v = this.mviews[i], mb = this.b.member(i);
        if (!v || !v.node || !mb || !v.home) return;
        var n = v.node, dx = Math.random() < 0.5 ? -100 : 100;
        // cú rung (BossSkill18 / tấn công đất) đã về chỗ cũ lúc OnComplete gây đòn: nhảy ra từ chỗ đứng
        n.stopActionByTag(MHSkillFx.TAG_SHAKE);
        n.setPosition(v.home);
        v.out = { t: 0, sx: n.getPositionX(), sy: n.getPositionY(),
                  ex: v.home.x + (mb.x - mb.hx) * 100 + dx, ey: v.home.y + 23 + (mb.y - mb.hy) * 100 - 600, done: false };
        this._memberLook(i);
    },
    /** Hồi sinh (CreateMyPokemonCmd bật lại MemberPrefab + MemberObjectManager.Init về originalObjectLocalPos): không hiệu ứng. */
    _memberBack: function (i) {
        var v = this.mviews[i];
        if (!v || !v.node || !v.home) return;
        v.out = null;
        v.node.setPosition(v.home);
        v.node.setVisible(true);
        this._memberLook(i);
    },
    /** DOJump bản DOTween cũ (như gem bay): e = OutQuad(t / D), vị trí = Lerp(đầu, đích, e) + (0, 2,2 m x 4e(1 - e)). */
    _memberJumps: function (dt) {
        for (var i = 0; i < 4; i++) {
            var v = this.mviews[i], o = v && v.out;
            if (!o || o.done) continue;
            o.t += dt;
            var u = Math.min(1, o.t / MHBattleLayer.MEMBER_OUT_T), e = 1 - (1 - u) * (1 - u);
            v.node.setPosition(o.sx + (o.ex - o.sx) * e, o.sy + (o.ey - o.sy) * e + MHBattleLayer.MEMBER_OUT_H * 4 * e * (1 - e));
            if (u >= 1) { o.done = true; v.node.setVisible(false); }
        }
    },
    tapSkill: function (i) {
        if (this.paused) return;
        var mb = this.b.member(i);
        if (!mb) return;
        if (this.b.useSkill(i, false) && this.opts.onSkill) this.opts.onSkill(i);
    },
    memberPos: function (i) {
        var mb = this.b.member(i), v = this.mviews && this.mviews[i];
        if (!mb) return null;
        // việc 12: hiệu ứng trúng ở giữa THÂN hình đã dời (tâm ô skill)
        return cc.p(mb.x * 100 + (v && v.cx ? v.cx : 0), mb.y * 100 + 23 + (v && v.cy ? v.cy : 0));
    },
    /** Việc 12: độ dời HÌNH thành viên ô i so chỗ logic (px thiết kế) — thân giữa ô skill, chân trên mép dock. */
    memberBase: function (i) {
        var v = this.mviews && this.mviews[i];
        return { x: v && v.fx ? v.fx : 0, y: v && v.fy ? v.fy : 0 };
    },
    memberView: function (i) { var v = this.mviews[i]; return v ? v.mon : null; },
    monsterView: function (m) { return this.views[m.uid] || null; },

    // ------------------------------------------------------------------ thanh gem / item
    _gemText: function (s) { MHLayout.setText(MHLayout.find(this.gemBar, 'GemQuantity'), s); },
    /** Ghi số lên thanh theo chế độ (1: "+N") và nhớ số đang hiện (gốc đếm của gói gem kế tiếp ở chế độ 1). */
    _gemNum: function (n) {
        this._gemN = n;
        this._gemText(this.gemMode ? '+' + n : String(n));
    },
    /**
     * Số "+N" của chế độ 1 = gemEarnedIngame + gemBonus (hai số này mới vào SetAverageGem của Pick and keep) + gemShow:
     * gem không phải nhặt trong trận (video xN GEMS, x2 GEMS Challenge) — CHỈ để hiện (sửa 12/10: anh "+12 xem video x3
     * thì hiện +36", gốc về lại "+12").
     */
    _gemRun: function () { return MHBattle.gemEarned() + this.b.gemBonus + this.gemShow; },
    /**
     * GemBarManager.OnGemQuantityChanged: chế độ 0 = gem hồ sơ; chế độ 1 = "+" + _gemRun (gemEarned TĨNH: Challenge không
     * đặt lại nên hiện số gem của trận Safari trước đó).
     */
    _gemsRefresh: function () {
        this._gemNum(this.gemMode ? this._gemRun() : MHProfile.gems());
    },
    /**
     * Host của GemBar (MHRewardBall). Chế độ 0 như gốc: gói gem đếm gem hồ sơ. Chế độ 1 (sửa 12/10): đếm từ số "+N" đang
     * hiện thay cho số ví (gốc loé số ví rồi giật về "+N" lúc hết gói), gói không phải gem nhặt (không có o.run) cộng vào gemShow
     * trước khi đếm — hết gói _gemsRefresh ra đúng số vừa đếm tới và giữ nguyên. Chế độ 0 không cộng gemShow (số ví đã có).
     */
    _gemHost: function () {
        var self = this;
        return {
            stage: this.stage, gemBar: this.gemBar, topZ: 29,
            _setGems: function (n) { self._gemNum(n); },
            gemDone: function () { self._gemsRefresh(); },
            gemFrom: function (o) { return self.gemMode ? self._gemN : MHProfile.gems() - (o.applied || 0); },
            gemAdding: function (n, o) { if (!o.run && self.gemMode) self.gemShow += n; }
        };
    },
    /** GemBarManager.SetDisplayMode: đổi chế độ rồi vẽ lại ngay (gói đang bay thì bay hết trước: không lẫn số hai chế độ). */
    setGemMode: function (m) {
        if (m !== this.gemMode && this.gem.busy()) this.gem.finish();
        this.gemMode = m;
        this._gemsRefresh();
    },
    /** Sự kiện 6 (mua gem, hồi sinh bằng gem): gói gem đang bay thì GemBar giữ số tới lúc hết gói. */
    refreshTop: function () { if (!this.gem.busy()) this._gemsRefresh(); },
    _refreshItems: function () {
        var names = ['item', 'item (1)', 'item (2)'];
        for (var k = 0; k < 3; k++) {
            var it = MHLayout.find(this.itemBar, names[k]);
            MHLayout.setText(MHLayout.find(it, 'itemQuantity'), String(MHProfile.itemCount(k)));
        }
    },
    // ------------------------------------------------------------------ rương quà (thêm 10/10)
    /**
     * Thêm 10/10 (anh duyệt; theo MatchInGameGiftManager của Battle Match, gốc Monster Catch không có): trận Safari hết
     * tutorial, đã chạy GIFT.RUN giây, quá GIFT.WAIT giây từ lần trước (MHProfile.giftAt) và có video -> hộp quà 'gift' (hình
     * đảo cross-promo của sảnh gốc) bật ra dưới thanh gem; GIFT.SHOW giây không chạm thì ẩn. Ẩn hay chạm đều tính lần (đếm lại
     * 4 phút). Chạm: MHBattlePopups.gift (thoại mời, dừng trận như mọi popup).
     * 12/10 (anh: "cho di chuyển, nhún, có ánh sáng phía sau tạo cảm giác quý"): cả cụm trôi nhẹ, hộp nhún + lắc mỗi 1,5 s,
     * phía sau có tia sáng quay (fx/Light_02 cộng sáng, texture CFX gốc) + quầng sao quay ngược (OfficialSpriteCollection/
     * highlight — chính quầng gốc xoay sau thành viên sẵn skill), hai lớp thở theo nhịp nhún. Số liệu: MHBattleLayer.GIFT_FX,
     * tư thế từng khung: MHBattleLayer.giftPose (chỉ setPosition / setScale / setRotation / setOpacity, không vẽ lại gì).
     * Cụm nằm SAU thanh gem (z 4 > GemBar 3) cho tia sáng không đè số gem; vùng chạm cố định GIFT_FX.RECT phủ hết đường đi.
     */
    _giftTick: function (dt) {
        var g = this._gift;
        if (this.tutorial || this.b.over) return;
        g.run += dt;
        if (g.node) {
            g.left -= dt;
            if (g.left <= 0) this._giftHide();
            return;
        }
        g.chk -= dt;
        if (g.chk > 0) return;
        g.chk = 1;
        if (MHRules.giftDue(MHProfile.now(), MHProfile.giftAt(), g.run) && MHBattlePopups.adReady()) this._giftShow();
    },
    _giftShow: function () {
        var g = this._gift, self = this, F = MHBattleLayer.GIFT_FX;
        // gốc cụm (vùng chạm, đứng yên) > trôi (quầng + hộp) > nhún (gốc ở ĐÁY hộp: nén / giãn / lắc quanh đáy) > hình hộp
        g.node = new cc.Node();
        g.node.setPosition(F.POS[0], F.POS[1]);
        this.ancUR.addChild(g.node, MHLayout.zOrder({ z: F.Z }));
        g.float = new cc.Node();
        g.node.addChild(g.float, 0);
        g.rays = MHArt.sprite(F.RAYS[0]);
        MHArt.tint(g.rays, F.RAYS[3]);
        // cộng sáng như hạt gốc: texture nhân sẵn alpha thì (ONE, ONE), không thì (SRC_ALPHA, ONE) — xem MHParticle.setBlend
        var tx = g.rays.getTexture && g.rays.getTexture();
        if (g.rays.setBlendFunc) g.rays.setBlendFunc(tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha() ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
        g.float.addChild(g.rays, 0);
        g.halo = MHArt.sprite(F.HALO[0]);
        MHArt.tint(g.halo, F.HALO[3]);
        g.float.addChild(g.halo, 1);
        g.raysK = g.rays.getScaleX(); g.haloK = g.halo.getScaleX();
        g.half = MHArt.size(F.SP).h / 2;
        g.hop = new cc.Node();
        g.float.addChild(g.hop, 2);
        var box = MHArt.sprite(F.SP);
        box.setPosition(0, g.half);
        g.hop.addChild(box, 0);
        MHLayout.restamp(g.node);
        g.left = MHRules.GIFT.SHOW;
        g.t = 0;
        this._giftPose(g);
        // mỗi khung (cả lúc popup dừng trận, như tween cũ): chỉ đặt lại vị trí / tỉ lệ / góc / độ mờ
        g.node.schedule(function (dt) { g.t += Math.min(dt, 0.1); self._giftPose(g); }, 0);
        MHSound.play('sfx_skill_ready');
        this.scope.on(g.node, function () {
            self._giftHide();
            MHSound.play('sfx_click_positive');
            MHBattlePopups.gift(self);
        }, { down: 0.9, rect: F.RECT });
    },
    /** Đặt tư thế cụm hộp quà theo MHBattleLayer.giftPose(g.t). */
    _giftPose: function (g) {
        var p = MHBattleLayer.giftPose(g.t, g.pose || (g.pose = {}));
        g.float.setPosition(p.fx, p.fy);
        g.float.setScale(p.s);
        g.rays.setRotation(p.raysRot);
        g.rays.setScale(g.raysK * p.raysS);
        g.rays.setOpacity(p.raysA);
        g.halo.setRotation(p.haloRot);
        g.halo.setScale(g.haloK * p.haloS);
        g.hop.setPosition(0, p.hy - g.half);
        g.hop.setScaleX(p.sx);
        g.hop.setScaleY(p.sy);
        g.hop.setRotation(p.rot);
    },
    _giftHide: function () {
        var g = this._gift;
        if (!g || !g.node) return;
        this.scope.off(g.node);
        g.node.removeFromParent(true);     // cleanup: gỡ luôn lịch _giftPose mỗi khung
        g.node = g.float = g.rays = g.halo = g.hop = null;
        MHProfile.setGiftAt(MHProfile.now());
    },
    /** Item k vừa nhận (rương quà): số trên thanh item + ô đó nảy. */
    itemGot: function (k) {
        this._refreshItems();
        var it = MHLayout.find(this.itemBar, k ? 'item (' + k + ')' : 'item');
        if (it) MHLayout.punchScale(it, 0.3, 0.3, 0.5, 10, 1);
    },
    useItem: function (k) {
        if (!MHProfile.useItem(k)) return false;
        this.b.useItem(k);
        MHSound.item(k);
        this._refreshItems();
        return true;
    },

    // ------------------------------------------------------------------ quái
    /**
     * Quái = go gốc (MediatorComponent.go): v.cont co giãn lúc vào / ra bóng (ScaleDown / ScaleUp) cả quái, thanh ký hiệu,
     * gem, vẻ khống chế, cục băng; v.wrap = transform của MonsterBehavior (lắc quanh Z, nảy khi ăn đòn) bọc sprite quái
     * (loé trắng); bóng (v.ball) là vật riêng ở vị trí quái - 0,05 m z: trước quái, không co theo.
     */
    _view: function (m) {
        var v = new cc.Node();
        v.m = m;
        v.r = m.r * 100;
        v.cont = new cc.Node();
        v.addChild(v.cont, 1);
        v.wrap = new cc.Node();
        v.wrap.setScale(m.scale || 1);
        v.cont.addChild(v.wrap, 1);
        v.body = MHArt.sprite('PokemonCollection/' + m.id, [1.5, 1.5]);
        // việc 10: quái có ảnh chính diện thì sprite nằm trong v.pose (phối cảnh / nhún / lật), wrap giữ tỉ lệ boss + nảy
        if (!this._frontInit(v, m)) v.wrap.addChild(v.body, 0);
        v.hb = new cc.Node();
        v.hb.setPosition(0, (m.r + 0.2) * 100);
        v.cont.addChild(v.hb, 10);
        if (m.gem) {
            v.gemIcon = MHArt.sprite('OfficialSpriteCollection/icon_gem', [0.45, 0.45]);
            v.gemIcon.setPosition(-0.7071 * v.r, -0.7071 * v.r);
            v.cont.addChild(v.gemIcon, 6);
        }
        v.ices = [];
        v.ball = null;
        // MonsterBehavior.Init: biên độ Random(2,5; 5)°, mỗi chiều 0,3 s, pha Random(0; 0,3); tint đen (không loé)
        var amp = 2.5 + Math.random() * 2.5, T = MHBattleLayer.WOBBLE_T;
        v.wb = { min: -amp, max: amp, dur: T, t: Math.random() * T, slow: 1, white: 0 };
        this._healthBar(v, m);
        v.setPosition(m.x * 100, m.y * 100);
        this.world.addChild(v, m.z || 0);
        this.views[m.uid] = v;
        return v;
    },
    /** FlatHealthBarManager.Init (AttactHealthBar lúc sinh, InitHealthBar lúc bung khỏi bóng). */
    _healthBar: function (v, m) {
        var hb = v.hb;
        hb.removeAllChildren(true);
        hb.setVisible(true);
        v.blocks = [];
        v.dying = [];
        var n = m.syms.length;
        if (!n) { hb.setVisible(false); return; }
        var BW = MHBattleLayer.BLOCK_W;
        // FlatHealthBarManager.Init: khung ô / nền thanh mang số sao của tier (D1 C2 B3 A4 A+4 S5 S+5) -> màu
        var star = MHRules.TIER_STAR[m.tier] || 1;
        v.star = star;
        v.barNode = new cc.Node();
        hb.addChild(v.barNode, 0);
        var black = MHArt.sprite('OfficialSpriteCollection/frame_HP_black', [0.46, 1.5]);
        var bar = MHArt.sprite('OfficialSpriteCollection/frame_HP_' + star, [0.7, 1.6]);
        v.barNode.addChild(black, 0);
        v.barNode.addChild(bar, 1);
        v.barNode.setScaleX(0.832 * n);
        for (var i = 0; i < n; i++) {
            var blk = new cc.Node();
            blk.frame = MHArt.sprite('OfficialSpriteCollection/frame_gesture_' + star, [1.2, 1.2]);
            blk.addChild(blk.frame, 0);
            var g = MHArt.sprite('OfficialSpriteCollection/' + MHGesture.NAMES[m.syms[i]]);
            g.setPosition(0, MHBattleLayer.GESTURE_Y);
            blk.addChild(g, 1);
            blk.setPosition(-(n - 1) * BW / 2 + i * BW, MHBattleLayer.BLOCK_Y);
            hb.addChild(blk, 2);
            v.blocks.push(blk);
        }
        var lives = Math.ceil(m.hp / 5);
        v.lives = null;
        if (lives >= 2) {
            v.lives = MHArt.text({ t: 'x' + lives, f: 'Lalezar-Regular SDF', fs: 60, c: '#ffffffff', al: 4,
                                   ol: [0.12, '#000000ff'], ul: [0, -1, 0, 0, '#00000080'] }, [200, 100, 3]);
            v.lives.setPosition(BW * n / 2, -6.6);
            hb.addChild(v.lives, 3);
        }
    },
    /**
     * Mất ô: idxs = chỉ số ô logic vừa xoá. Gốc: nét trúng xoá ô KHỚP ĐẦU TIÊN trên thanh còn HealthComponent xoá lần xuất
     * hiện CUỐI -> ký hiệu trùng thì thanh lệch logic, sau đó skill xoá "n ô cuối" làm thanh hiện ký hiệu đã mất (lỗi gốc,
     * đã sửa: thanh xoá đúng ô logic xoá; từ 09/10 logic cũng ăn ô trùng bên TRÁI trước như thanh gốc).
     * Rồi UpdateBlockPos + UpdateHealthBar; còn ô thì SetDamageEffect.
     */
    _takeBlocks: function (v, idxs) {
        if (!v.blocks) return;
        idxs = idxs.slice().sort(function (a, b) { return b - a; });
        for (var i = 0; i < idxs.length; i++) {
            if (idxs[i] < 0 || idxs[i] >= v.blocks.length) continue;
            var blk = v.blocks.splice(idxs[i], 1)[0];
            // FlatHealthBlock.SetRemoveEffect: _TintColor trắng (khung ô thành mảng trắng), đếm 0,18 s
            MHArt.white(blk.frame, true);
            blk.rm = MHBattleLayer.BLOCK_GONE_T;
            v.dying.push(blk);
        }
        this._layoutBlocks(v);
        if (v.blocks.length) this._hurt(v);
    },
    /** UpdateBlockPos (DOKill + DOLocalMoveX 0,3 s, OutQuad) + UpdateHealthBar (thanh và chữ xN đặt ngay). */
    _layoutBlocks: function (v) {
        var BW = MHBattleLayer.BLOCK_W, n = v.blocks.length;
        for (var i = 0; i < n; i++) {
            var blk = v.blocks[i];
            blk.stopActionByTag(MHBattleLayer.TAG_SLIDE);
            var a = cc.moveTo(MHBattleLayer.SLIDE_T, -(n - 1) * BW / 2 + i * BW, MHBattleLayer.BLOCK_Y)
                .easing(cc.easeQuadraticActionOut());
            a.setTag(MHBattleLayer.TAG_SLIDE);
            blk.runAction(a);
        }
        if (v.barNode) v.barNode.setScaleX(Math.max(1e-4, 0.832 * n));
        if (v.lives) v.lives.setPositionX(BW * n / 2);
    },
    /** MonsterBehavior.SetDamageEffect: _TintColor trắng 0,25 s + DOPunchPosition((0; 0,7 m), 0,25 s, rung 10, đàn hồi 1). */
    _hurt: function (v) {
        this._white(v, true);
        v.wb.white = MHBattleLayer.WHITE_T;
        MHMiningLayer.punchPos(v.wrap, 0, 70, MHBattleLayer.WHITE_T, 10, 1);
    },
    /**
     * Mỗi khung, cả lúc có popup (Update của MonoBehaviour không dừng): MonsterBehavior (lắc Lerp(min, max, t / dur),
     * hết nửa chu kỳ thì đảo chiều; SetSpeed theo hệ số chậm: dur = (2 - speedDiffProp) x 0,3; đứng hình (trói / choáng /
     * ngủ) thì giữ góc; hết loé thì về màu thường) và FlatHealthBlock (ô đang biến: chỉ đếm khi thanh còn bật).
     */
    _tickViews: function (dt) {
        for (var id in this.views) {
            var v = this.views[id], m = v.m, w = v.wb;
            if (w.slow !== m.slow) {
                var nd = (2 - m.slow) * MHBattleLayer.WOBBLE_T;
                w.t = w.t / w.dur * nd; w.dur = nd; w.slow = m.slow;
            }
            if (w.white > 0) { w.white -= dt; if (w.white <= 0) this._white(v, false); }
            if (v.fk) this._look(v, m, dt);
            else if (!(m.freeze > 0)) {
                w.t += dt;
                if (w.t > w.dur) { w.t -= w.dur; var a = w.min; w.min = w.max; w.max = a; }
                var u = Math.min(1, w.t / w.dur);
                // eulerAngles.z gốc (+ ngược kim) -> cocos góc ngược dấu
                v.wrap.setRotation(-(w.min + (w.max - w.min) * u));
            }
            if (v.dying.length && v.hb.isVisible()) this._tickDying(v, dt);
        }
    },
    /** Loé trắng (MonsterBehavior.SetDamageEffect) cả ảnh nghiêng lẫn 3 khung chính diện. */
    _white: function (v, on) {
        MHArt.white(v.body, on);
        if (v.fr) for (var i = 0; i < v.fr.length; i++) MHArt.white(v.fr[i], on);
    },
    /**
     * Việc 10 (anh chốt 09/11, phương án D): quái có ảnh Codex chính diện (PokemonFront/<id>_0..2) và có loại dáng trong
     * FRONT -> v.pose (trong v.wrap) chứa ảnh nghiêng cũ + 3 khung; bóng đổ mc_shadow trong v.cont dưới quái (co theo bóng
     * bắt). Không có ảnh thì giữ y như cũ (lắc quanh Z). Trả true khi đã dựng.
     */
    _frontInit: function (v, m) {
        var kind = MHBattleLayer.FRONT[m.id], F = MHBattleLayer.LOOK, i;
        if (!kind || !(MHArt.size('PokemonFront/' + m.id + '_1').w > 0)) return false;
        v.fk = kind;
        v.pose = new cc.Node();
        v.wrap.addChild(v.pose, 0);
        v.pose.addChild(v.body, 0);
        // việc 12: thân (bỏ đuôi / cánh) giữa tâm logic = giữa bóng
        var bd = MHBattleLayer.BODY[m.id] || [0, 0, 0, 0];
        v.body.setPositionX(bd[0] * 1.5);
        v.fr = [];
        for (i = 0; i < 3; i++) {
            var s = MHArt.sprite('PokemonFront/' + m.id + '_' + i, [1, 1]);
            s.setPositionX(bd[2]);
            s.setVisible(false);
            v.pose.addChild(s, 1);
            v.fr.push(s);
        }
        // cỡ hiển thị + đỉnh / chân so với tâm logic (đơn vị thiết kế, trước phối cảnh / tỉ lệ boss)
        // khung chính diện cắt sát alpha TỪNG khung (nén 09/11): cỡ / dưới / trên lấy lớn nhất của 3 khung (cánh giơ cao ở
        // khung 0 vẫn dưới thanh máu)
        var so = MHArt.size('PokemonCollection/' + m.id), ao = v.body.getAnchorPoint(), df = [0, 0, 0];
        for (i = 0; i < 3; i++) {
            var sf = MHArt.size('PokemonFront/' + m.id + '_' + i), af = v.fr[i].getAnchorPoint();
            df = [Math.max(df[0], sf.w), Math.max(df[1], af.y * sf.h), Math.max(df[2], (1 - af.y) * sf.h)];
        }
        so = { w: so.w * 1.5, h: so.h * 1.5 };
        v.dim = { s: [so.w, ao.y * so.h, (1 - ao.y) * so.h], f: df };
        v.shadow = MHArt.sprite(F.SH_SP, [1, 1]);
        v.shW = Math.max(1, MHArt.size(F.SH_SP).w);
        v.cont.addChild(v.shadow, 0);
        var front = MHBattleLayer.frontStart(m, this.b.vMul);
        v.look = { x: m.x, y: m.y, ph: 0, t: Math.random() * 2, mode: front ? 'f' : 's', dir: m.dx > 0 ? 1 : -1,
                   turn: 0, from: null, hb: (m.r + 0.2) * 100, idx: -1 };
        this._lookShow(v, v.look.mode, v.look.dir, 1);
        return true;
    },
    /** Hiện đúng ảnh: dáng mode ('f' chính diện khung idx, 's' nghiêng lật theo dir), trả hệ số lật ngang. */
    _lookShow: function (v, mode, dir, idx) {
        var L = v.look;
        v.body.setVisible(mode === 's');
        for (var i = 0; i < 3; i++) v.fr[i].setVisible(mode === 'f' && i === idx);
        L.idx = idx;
        if (mode !== 's') return 1;
        var face = MHBattleLayer.OLD_FACE[v.m.id];
        face = face === undefined ? -1 : face;
        return face && dir ? dir * face : 1;
    },
    /**
     * Mỗi khung (việc 10, chỉ là hình — logic / va chạm / tốc độ của MHBattle không đổi):
     *   dáng: đi XUỐNG (thành phần dọc trội) = chính diện; đi NGANG (chạm đất tới đội, sinh từ mép, bị đẩy ngang), đứng
     *         đánh / chờ đánh = ảnh nghiêng cũ quay mặt theo hướng đi (đứng thì về phía thành viên đích). Bị đẩy lùi lên
     *         giữ dáng đang có. Đổi dáng / hướng = quay nửa vòng: scaleX 1 -> 0 -> 1 trong TURN_T, ảnh đổi ở giữa.
     *   khung: 4 chân / 2 chân / bò theo QUÃNG ĐƯỜNG (bước STRIDE m, chuỗi 1-0-1-2, tối đa STEP_MAX bước / giây khi bị
     *          kéo nhanh); nảy (h) khung theo pha nảy; bay (f) vỗ cánh 0-1-2-1 mỗi FLY_T; lơ lửng (o) 1-0-1-2 mỗi FLOAT_T.
     *          Đứng hình (đóng băng / trói / ngủ) thì khung + nhịp đứng.
     *   phối cảnh: k = P0 ở mép trên màn -> 1 ở mặt đất (ảnh, bóng, khoảng cách thanh ký hiệu).
     *   nhún: |sin| theo bước, cao BOB (m) + nén / giãn SQ quanh chân; bay / lơ lửng: lên xuống HOVER.
     *   bóng: dưới chân (bay: thấp hơn SH_FLY[1], nhỏ + mờ), rộng theo ảnh đang hiện; tắt lúc nhảy ra.
     *   thanh ký hiệu: (r x k + 0,2 m) trên tâm, ảnh chính diện cao hơn thì đặt trên đỉnh ảnh; trượt êm về chỗ mới.
     */
    _look: function (v, m, dt) {
        var L = v.look, F = MHBattleLayer.LOOK, b = this.b, k = v.fk;
        var dx = m.x - L.x, dy = m.y - L.y, d = Math.sqrt(dx * dx + dy * dy);
        L.x = m.x; L.y = m.y;
        if (d > 2) d = 0;
        v.wrap.setRotation(0);
        var st = m.st, mode = L.mode, dir = L.dir, mb, still = m.freeze > 0;
        if (st === 'ground' || st === 'last' || st === 'attack') {
            mode = 's';
            mb = b.member(m.target);
            var hx = Math.abs(dx) > 1e-4 ? dx : (mb ? mb.x - m.x : 0);
            if (Math.abs(hx) > 1e-3) dir = hx > 0 ? 1 : -1;
        } else if ((st === 'move' || st === 'drop' || st === 'toward' || st === 'flee') && d > 1e-4) {
            if (-dy > Math.abs(dx) * F.TURN_K) mode = 'f';
            else if (Math.abs(dx) > Math.abs(dy) * F.TURN_K) { mode = 's'; dir = dx > 0 ? 1 : -1; }
        }
        // quay nửa vòng khi đổi dáng / hướng
        if (mode !== L.mode || (mode === 's' && dir !== L.dir)) {
            L.from = { mode: L.mode, dir: L.dir, idx: L.idx };
            L.turn = F.TURN_T;
            L.mode = mode; L.dir = dir;
        }
        // nhịp bước / vỗ cánh
        var idx = 1, a = 0, hop = 0, sqx = 1, sqy = 1;
        var moving = st === 'move' || st === 'drop' || st === 'toward' || st === 'flee' || st === 'ground';
        if (k === 'f' || k === 'o') {
            if (!still) L.t += dt;
            var T = k === 'f' ? F.FLY_T : F.FLOAT_T, seq = k === 'f' ? F.SEQ_FLY : F.SEQ_WALK;
            idx = seq[Math.floor(L.t / T) % 4];
            hop = F.HOVER[0] * (1 + Math.sin(2 * Math.PI * L.t / F.HOVER[1])) / 2;
        } else {
            var sd = F.STRIDE[k] || 0.32;
            if (moving && !still) L.ph += Math.min(d / sd, dt * F.STEP_MAX);
            if (k === 'h') {
                a = Math.abs(Math.sin(Math.PI * L.ph / 2));
                idx = a < 0.25 ? 0 : (a > 0.65 ? 2 : 1);
            } else {
                a = Math.abs(Math.sin(Math.PI * L.ph));
                idx = F.SEQ_WALK[Math.floor(L.ph) % 4];
            }
            hop = (F.BOB[k] || 0) * a;
            sqx = 1 + F.SQ[0] * (1 - a);
            sqy = 1 - F.SQ[1] * (1 - a);
        }
        // ảnh đang hiện (nửa đầu cú quay: ảnh cũ)
        var turnMul = 1, show = L, showIdx = idx;
        if (L.turn > 0) {
            L.turn = Math.max(0, L.turn - dt);
            var u = 1 - L.turn / F.TURN_T;
            turnMul = Math.abs(Math.cos(Math.PI * u));
            if (u < 0.5 && L.from) { show = L.from; showIdx = L.from.idx < 0 ? idx : L.from.idx; }
        }
        var flip = this._lookShow(v, show.mode, show.dir, showIdx);
        // phối cảnh
        var span = Math.max(0.1, b.hy - b.groundY), pu = Math.max(0, Math.min(1, (b.hy - m.y) / span));
        var kp = F.P0 + (1 - F.P0) * pu;
        v.pose.setScale(kp * sqx * turnMul * flip, kp * sqy);
        v.pose.setPositionY(hop * 100 * kp);
        // bóng
        var dm = show.mode === 'f' ? v.dim.f : v.dim.s, fly = k === 'f' || k === 'o', sc = m.scale || 1;
        var jump = st === 'jump';
        v.shadow.setVisible(!jump);
        if (!jump) {
            var sw = dm[0] * kp * sc * (fly ? F.SH_FLY[0] : F.SH_W) * (1 - 0.25 * (hop / Math.max(0.01, F.HOVER[0] + 0.2)));
            v.shadow.setScale(sw / v.shW);
            v.shadow.setPosition(0, -dm[1] * kp * sc - (fly ? F.SH_FLY[1] * kp : -F.SH_UP));
            v.shadow.setOpacity(fly ? F.SH_FLY[2] : 255);
        }
        // thanh ký hiệu
        var hbT = (m.r * kp + 0.2) * 100;
        if (L.mode === 'f') hbT = Math.max(hbT, (v.dim.f[2] * kp + F.HB_PAD) * sc + hop * 100 * kp);
        L.hb += (hbT - L.hb) * Math.min(1, dt * F.HB_EASE);
        v.hb.setPositionY(L.hb);
    },
    /** FlatHealthBlock.Update: hết 0,18 s thì explosionstart ở ký hiệu (vật rời, không theo quái) rồi ô tắt. */
    _tickDying: function (v, dt) {
        for (var k = v.dying.length - 1; k >= 0; k--) {
            var d = v.dying[k];
            d.rm -= dt;
            if (d.rm > 0) continue;
            v.dying.splice(k, 1);
            var p = this.world.convertToNodeSpace(d.convertToWorldSpace(cc.p(0, MHBattleLayer.GESTURE_Y)));
            MHParticle.play('explosionstart', this.world, p.x, p.y, { z: MHBattleLayer.Z_BEHIT, zw: -1, bg: 0 });
            d.removeFromParent(true);
        }
    },
    /**
     * SkillRoutine.AddBehitEffect: prefab ở vị trí đối tượng - (0, 0, 1), không gắn theo. type = skillType của Dealdam
     * (1 normalBehitEffect3, 2 fireBehitEffect2) hoặc tên prefab; member = vẽ ở tầng đội (stage) thay vì thế giới.
     */
    /**
     * WildGroundAtk_DealDam (quái hoang chạm đất tấn công, cả boss đi bộ): skill_melee1, NormalBehitEffect
     * (normalBehitEffect3) ở GIỮA TransformComponent quái và hình thành viên (+0,23 m), z = max(hai z) = z quái;
     * DOShakePosition(WildAttackDuration 0,6 s, 0,2 m, vibrato 10) lên CẢ container quái lẫn gốc thành viên. Đòn sau 0,6 s
     * không thêm behit (None). Gốc không co giãn quái.
     */
    _groundAttack: function (m, i) {
        MHSound.play('skill_melee1');
        var v = this.views[m.uid], mb = i >= 0 ? this.b.member(i) : null, T = MHData.timing.WildAttackDuration || 0.6;
        if (!mb) return;
        var zo = -(m.z || 10) / 10;
        this.sfx.world('normalBehitEffect3', (m.x + mb.x) / 2, (m.y + mb.y + 0.23) / 2, Math.max(zo, -6.6));
        if (v) {
            v.cont.stopActionByTag(MHBattleLayer.TAG_ATK_SHAKE);
            v.cont.setPosition(0, 0);
            var a = MHUpgrade.shakeSeq(v.cont, T, 20, 10);
            a.setTag(MHBattleLayer.TAG_ATK_SHAKE);
            v.cont.runAction(a);
        }
        this.sfx.shake(i, T, 0.2, 10);
    },
    _behit: function (type, x, y, member) {
        var name = typeof type === 'string' ? type : MHBattleLayer.BEHIT[type];
        if (!name) return;
        if (member) MHParticle.play(name, this.stage, x, y, { z: MHBattleLayer.Z_MEMBER_FX, zw: -1, bg: 0 });
        else MHParticle.play(name, this.world, x, y, { z: MHBattleLayer.Z_BEHIT, zw: -1, bg: 0 });
    },
    /**
     * StunBonusEffect có effects [iceEffect, iceBreak] (item Freezer, Skill83-85): mỗi lượt đóng băng một cục băng
     * (tk2d ice x4, alpha 0,453) con của go ở (0, 0, -1) - trước quái; tan: Recycle cục băng + iceBreak ở quái. iceBreak
     * lúc bắt đầu là của routine (mỗi mục tiêu một cái), cùng khung.
     */
    _ice: function (v, m, on) {
        if (on) {
            var s = MHArt.sprite('OfficialSpriteCollection2/ice', [4, 4]);
            s.setOpacity(116);
            v.cont.addChild(s, 12);
            v.ices.push(s);
        } else {
            var o = v.ices.pop();
            if (o) o.removeFromParent(true);
        }
        this._behit('iceBreak', m.x * 100, m.y * 100);
    },
    /** Hiệu ứng cả màn của item ở (0, 0, -10): trước mọi quái, dưới HUD; meteor / storm gỡ lúc routine hết. */
    _itemFx: function (e) {
        var map = this.itemFx || (this.itemFx = {});
        if (e.on) {
            map[e.key] = MHParticle.play(MHBattleLayer.ITEM_FX[e.k], this.world, 0, 0, { z: MHBattleLayer.Z_ITEM, zw: -10, bg: 0 });
            return;
        }
        var fx = map[e.key];
        delete map[e.key];
        if (fx) fx.stop();
    },
    /** Bóng ở chỗ quái: true = OpenedPokeball (tk2d 1 x 1,2), false = bóng đóng (1 x 1), null = gỡ. */
    _setBall: function (v, open) {
        if (v.ball) { v.ball.removeFromParent(true); v.ball = null; }
        v.shake = null;
        v.fly = null;
        if (open === null) return;
        v.ball = new cc.Node();
        v.ball.addChild(MHMiningLayer.FX.ball(open), 0);
        v.addChild(v.ball, 4);
    },
    /**
     * Pha bắt bóng theo m.t còn lại của logic: ScaleDown / ScaleUp (behavior, đứng khi có popup) co giãn v.cont tuyến tính;
     * chuỗi bắt được (Sequence DOTween, chạy cả lúc có popup - MHBattle.tweens) = lắc 3D rồi bay OutQuad về nút thống kê.
     */
    _capture: function (v, m) {
        var T = MHBattle.T, t = Math.max(0, m.t);
        switch (m.st) {
        case 'ball': v.cont.setScale(t / T.ball); break;
        case 'close': case 'escape': v.cont.setScale(0); break;
        case 'catch':
            v.cont.setScale(0);
            if (v.ball && v.shake) MHBattleLayer.shakeBall(v.ball, v.shake, T['catch'] - t);
            break;
        case 'fly':
            v.cont.setScale(0);
            if (v.ball && v.fly) {
                var u = 1 - t / T.fly, k = 1 - (1 - u) * (1 - u);
                v.ball.setPosition(v.fly.x * k, v.fly.y * k);
            }
            break;
        case 'scaleup': v.cont.setScale(1 - t / T.scaleup); break;
        }
    },
    _removeView: function (m) {
        var v = this.views[m.uid];
        if (!v) return;
        delete this.views[m.uid];
        v.removeFromParent(true);
    },
    _syncViews: function () {
        var ms = this.b.monsters();
        for (var i = 0; i < ms.length; i++) {
            var m = ms[i], v = this.views[m.uid];
            if (!v) continue;
            v.setPosition(m.x * 100, m.y * 100);
            if (v.ball || m.st === 'scaleup') this._capture(v, m);
        }
        for (var j = 0; j < 4; j++) {
            var mv = this.mviews[j], mb = this.b.member(j);
            if (!mv || !mb || !mv.mon) continue;
            if (this.sfx.busy(j)) { this._memberLook(j); continue; }     // hình đang nhảy / trượt về chỗ (skill)
            if (mb.x !== mb.hx || mb.y !== mb.hy || mv.moved) {
                mv.moved = mb.x !== mb.hx || mb.y !== mb.hy;
                mv.mon.setPosition((mv.fx || 0) + (mb.x - mb.hx) * 100, 23 + (mv.fy || 0) + (mb.y - mb.hy) * 100);
            }
            this._memberLook(j);
        }
    },

    // ------------------------------------------------------------------ nét vẽ
    _toStage: function (pt) { return this.stage.convertToNodeSpace(pt); },
    _strokeBegan: function (pt) {
        // noDraw: bài skill của tutorial tắt vẽ tới khi dùng skill (GestureManager.OnPopupOpened gốc)
        // Challenge: hết trận (quái lao vào đội 0,7 s) vẫn vẽ được — UserInputManagerSystem gốc không chặn
        if (this.paused || (this.b.over && !this.b.sv) || this.noDraw) return false;
        var p = this._toStage(pt);
        this.pts = [[p.x, p.y]];
        // NewVisualGestureDraw.Update: chạm xuống ClearTrail, giữ SetEmit(true) + vị trí, nhấc SetEmit(false) (vệt tự tàn)
        this.trail.clear();
        this.trail.move(p.x, p.y);
        this.trail.emit(true);
        return true;
    },
    _strokeMoved: function (pt) {
        if (!this.pts) return;
        var p = this._toStage(pt), last = this.pts[this.pts.length - 1];
        this.trail.move(p.x, p.y);
        var dx = p.x - last[0], dy = p.y - last[1];
        if (dx * dx + dy * dy < 36) return;
        this.pts.push([p.x, p.y]);
    },
    _strokeEnded: function (pt, cancel) {
        var pts = this.pts;
        this.pts = null;
        if (pts) {
            var p = this._toStage(pt);
            this.trail.move(p.x, p.y);
        }
        this.trail.emit(false);
        if (cancel || !pts || pts.length < 3 || this.paused) return;
        var g = MHGesture.recognize(pts);
        if (g < 0) return;
        var hit = this.b.stroke(g);
        if (this.opts.onStroke) this.opts.onStroke(g, hit);
    },

    // ------------------------------------------------------------------ vòng khung
    update: function (dt) {
        if (!this.paused) {
            this.b.update(dt);
            if (this.opts.onTick) this.opts.onTick(dt);
            if (this._gift) this._giftTick(dt);
        } else this.b.tweens(dt);   // DOTween gốc chạy cả lúc có popup: quái đang nhảy ra vẫn bay khỏi màn
        this._tickViews(dt);
        this.trail.update(dt);
        // GemBarIncrementEffect.Update chạy cả lúc có popup (gốc không dừng Time.timeScale): gem x2 ở popup hồi sinh vẫn bay
        this.gem.update(dt);
        this._memberJumps(dt);
        var evs = this.b.drainEvents();
        // một sự kiện ném lỗi không được nuốt các sự kiện sau cùng khung (mất sự kiện = hình quái / ô kẹt lại)
        for (var i = 0; i < evs.length; i++) {
            try { this._onEvent(evs[i]); }
            catch (ex) { cc.log('MH event ' + evs[i].t + ': ' + ex + (ex && ex.stack ? '\n' + ex.stack : '')); }
        }
        if (this._hb) this._hbTick(dt, evs);
        this._syncViews();
        this.sfx.update(dt);
    },
    /**
     * Nhịp chẩn đoán crash (gói test; anh 12/10: "bị 1 lần crash, chạy test nhiều ván và tìm lỗi"): crash native không để
     * lại log JS nên mỗi giây ghi một dòng — giờ trận (P = đang dừng), số con của thế giới / stage, sprite nằm chờ trong
     * bể vỏ hạt của thế giới / stage, sự kiện trận theo loại trong giây vừa qua. Dòng cuối trước lúc sập = trận đang làm gì.
     */
    _hbTick: function (dt, evs) {
        var h = this._hb, i, k, s = [];
        h.t += dt;
        h.f++;                                 // số khung trong giây vừa qua
        if (dt > h.mx) h.mx = dt;              // khung dài nhất (giật)
        if (!this.paused) h.run += dt;
        for (i = 0; i < evs.length; i++) h.n[evs[i].t] = (h.n[evs[i].t] || 0) + 1;
        if (h.t < 1) return;
        for (k in h.n) s.push(k + ':' + h.n[k]);
        var w = this.world, st = this.stage;
        cc.log('MH hb ' + h.run.toFixed(1) + (this.paused ? ' P' : '') + ' f' + h.f + ' mx' + Math.round(h.mx * 1000) +
               ' w' + (w ? w.getChildrenCount() : 0) + ' s' + (st ? st.getChildrenCount() : 0) + ' pool' +
               (w && w._mhfx ? w._mhfx.n : 0) + '/' + (st && st._mhfx ? st._mhfx.n : 0) + ' ' + s.join(','));
        h.t = 0;
        h.f = 0;
        h.mx = 0;
        h.n = {};
    },
    _onEvent: function (e) {
        var v, m = e.m;
        if (this.sfx.onEvent(e)) {
            if (this.opts.onEvent) this.opts.onEvent(e);
            return;
        }
        switch (e.t) {
        case 'spawn':
            this._view(m);
            break;
        case 'sym':
            // UserInputManagerSystem.OnInputGesture: mediator.SubstractHealth(ký hiệu) + Dealdam skillType 1 (normalBehitEffect3)
            v = this.views[m.uid];
            if (v) this._takeBlocks(v, [e.idx]);
            this._behit(1, m.x * 100, m.y * 100);
            break;
        // 'stroke' (nét trúng): UserInputManagerSystem.OnInputGesture gốc không phát tiếng (sfx_rightGes chỉ có ở
        // Mining / Tournament / MonsterIncrementEffect)
        case 'ball':
            // WildFaint_ScaleDown: DisableHealthBar (ô đang biến dở cũng thôi), bóng mở ở chỗ quái, quái co theo m.t
            v = this.views[m.uid];
            if (!v) break;
            v.hb.setVisible(false);
            this._setBall(v, true);
            break;
        case 'close':
            // hết ScaleDown: Recycle bóng mở, ClosePkball sinh bóng đóng cùng chỗ
            v = this.views[m.uid];
            if (v) this._setBall(v, false);
            break;
        case 'catching':
            // ClosePkball hết 0,1 s: sfx_getin_ball; bắt được -> DOShakeRotation(0,25 s, 50, rung 10, ngẫu nhiên 90, tắt dần)
            MHSound.play('sfx_getin_ball');
            v = this.views[m.uid];
            if (v && v.ball) v.shake = MHBattleLayer.shakeTargets();
            break;
        case 'catchFly':
            // m__0 (hết lắc, gem đã toả): DOMove bóng tới nút thống kê 0,25 s (OutQuad)
            v = this.views[m.uid];
            if (v && v.ball) {
                v.shake = null;
                v.ball.setRotation(0);
                v.ball.setScale(1);
                v.fly = this.statBtn ? v.convertToNodeSpace(this.statBtn.convertToWorldSpace(cc.p(0, 0))) : cc.p(0, 0);
            }
            break;
        case 'caught':
            // m__1 (bóng tới nơi): sfx_catch, sự kiện 2003 (điểm), Recycle bóng + RemovePokemon ('remove' ngay sau)
            MHSound.play('sfx_catch');
            if (!this.b.sv) this._setScore(e.score);
            if (this.opts.onCaught) this.opts.onCaught(m);
            break;
        case 'shake':
            // ClosePkball hết 0,1 s, còn mạng: sfx_getin_ball, AboutToEscape lắc bóng đóng 2 nhịp (0,96 s)
            MHSound.play('sfx_getin_ball');
            v = this.views[m.uid];
            if (v && v.ball) v.ball.runAction(MHBattleLayer.swing());
            break;
        case 'scaleup':
            // AboutToEscape hết: Recycle bóng đóng; ScaleUp: bóng mở lại, quái nở từ 0 theo m.t
            v = this.views[m.uid];
            if (v) this._setBall(v, true);
            break;
        case 'out':
            // ScaleUp xong: Recycle bóng mở, GenerateGestureList + InitHealthBar (thanh hiện lại lúc này)
            v = this.views[m.uid];
            if (v) {
                this._setBall(v, null);
                v.cont.setScale(1);
                this._healthBar(v, m);
            }
            break;
        case 'remove':
            this._removeView(m);
            break;
        case 'gem':
            this._gemEvent(e);
            break;
        case 'attack':
            this._groundAttack(m, e.i);
            break;
        case 'jump':
            v = this.views[m.uid];
            if (v) { v.hb.setVisible(false); if (v.gemIcon) v.gemIcon.setVisible(false); }
            break;
        case 'memberDie':
            // Skill40 tự nổ: Dealdam skillType 2 lên chính nó (fireBehitEffect2). BossSkill18: MHBoss phát behit ('ab')
            var dp = this.memberPos(e.i);
            if (dp && e.why === 'explode') this._behit(2, dp.x, dp.y, true);
            this._memberOut(e.i);
            break;
        case 'memberRevive':
            this._memberBack(e.i);
            break;
        case 'skillReady':
            MHSound.play('sfx_skill_ready');
            break;
        case 'skillUse':
            // ActiveSkillRoutine..ctor -> TurnOnSkillButtonClickedEffect: mọi skill chủ động (bị động Skill25_26 / Skill30 ghi đè
            // rỗng, không qua useSkill); vòng sáng sau lưng: MHSkillFx
            this._clickFx(e.i);
            break;
        case 'status':
            v = this.views[m.uid];
            // vẻ prefab gốc (e.fx): MHSkillFx; đóng băng (item Freezer, Skill83-85): cục băng ở đây
            if (v && e.look === 'ice') this._ice(v, m, e.on);
            if (e.on && e.kind === 'tie') MHSound.play('skill_tie');
            if (e.on && e.kind === 'bubble') MHSound.play('skill_bubble_hit');
            break;
        case 'dmg':
            // SkillRoutine.Dealdam: mediator.SubstractHealth(n) (n ô cuối) + behit theo skillType (lửa 2, cận chiến 1, khác 0)
            if (e.n > 0) {
                v = this.views[m.uid];
                if (v) {
                    var last = [];
                    for (var q = 0; q < e.n; q++) last.push(v.blocks.length - 1 - q);
                    this._takeBlocks(v, last);
                }
                this._behit(MHBattleLayer.DMG_BEHIT[e.kind] || 0, m.x * 100, m.y * 100);
            }
            break;
        case 'fx':
            // PlaySFX gốc; free = mỗi lần một tiếng (BossSkill18 trúng nhiều thành viên cùng khung: tiếng chồng nhau)
            if (e.name === 'sfx') { MHSound.play(e.clip, !!e.free); break; }
            if (e.name === 'item') { this._itemFx(e); break; }
            // hình boss theo prefab gốc: MHSkillFx ('ab', 'spawn', 'attach', 'abStop', 'shake')
            break;
        case 'danger':
            if (this.dangerNoti) this.dangerNoti.setVisible(e.on);
            if (this.skillNoti) this.skillNoti.setVisible(e.on);
            break;
        case 'emergency':
            if (!this.opts.noEmergency) this.openItems(true);
            break;
        case 'itemUse':
            break;
        case 'over':
            // Challenge: đối tượng skill gỡ lúc mở popup (MHBattle._svTickEnd), không phải lúc hết trận
            if (e.survival) break;
            this.sfx.clearObjs();
            if (this.dangerNoti) this.dangerNoti.setVisible(false);
            if (this.skillNoti) this.skillNoti.setVisible(false);
            break;
        case 'finalWave':
            // SurvivalLogicSystem.InitNewSpawnWave (đợt cuối): backgroundScore hiện "FINAL WAVE"; OnStartGame tắt
            this.scoreNode.setVisible(e.on);
            if (e.on) MHLayout.setText(this.scoreNode, '<size=25%>FINAL WAVE');
            break;
        case 'gameover':
            if (e.survival) { MHSurvival.gameOver(this, e); break; }
            if (this.opts.onGameOver) { this.opts.onGameOver(e); break; }
            MHBattlePopups.gameOver(this, e);
            break;
        case 'revive':
            this.resume();
            break;
        case 'turn':
            if (this.opts.onTurn) this.opts.onTurn(e);
            break;
        }
        if (this.opts.onEvent) this.opts.onEvent(e);
    },
    /**
     * Gem trong trận (WildFaint_ClosePkballBehavior / Skill30 / BossSkill30): SkillButtonRecoverEffect tại chỗ (quái mang
     * gem, boss), AddGemIncrement (gem toả rồi nhảy về thanh gem; gốc cho số trên thanh chạy theo gem HỒ SƠ rồi giật về "+N"
     * khi hết gói — sửa 12/10: chế độ 1 chạy "+N" -> "+N+n", xem _gemHost), cộng hồ sơ NGAY (AddSmallNumOfGem: QUIT giữa trận
     * vẫn giữ gem), sfx_drop_gem. Skill30: sfx_drop_gem + sfx_skill_ready trước, SkillBtnClickedEffect ở nút skill sau.
     */
    _gemEvent: function (e) {
        var x = e.x * 100, y = e.y * 100, skill = e.slot >= 0;
        if (skill) { MHSound.play('sfx_drop_gem'); MHSound.play('sfx_skill_ready'); }
        else if (e.recover) {
            // SkillButtonRecoverEffect ở TransformComponent - z (quái mang gem: - 5, BossSkill30: - 3)
            var z = e.z === null || e.z === undefined ? -6 : e.z;
            MHParticle.play('SkillBtnRecoverEffect', this.world, x, y, { z: MHSkillFx.zc(z), zw: z, bg: 0 });
        }
        // run: gem nhặt — MHBattle đã cộng vào gemEarned lúc phát sự kiện, không cộng thêm vào số hiện
        this.gem.add(cc.p(x, y), e.n, e.fly, e.range, { run: true });
        MHProfile.addGems(e.n);
        if (skill) this._clickFx(e.slot);
        else MHSound.play('sfx_drop_gem');
    },
    /** SkillBtnClickedEffect ở tâm nút skill ô i (MemberObjectManager.TurnOnSkillBtnClickedEffect: icon - 5 m z, trên HUD). */
    _clickFx: function (i) { this.btnFx(i, null); },
    /** TurnOnSkillBtnClickedEffect(prefab) ở tâm nút skill ô i (z icon - 5 = -11,6); null = SkillBtnClickedEffect mặc định. */
    btnFx: function (i, name) {
        var v = this.mviews[i];
        if (!v || !v.icon) return;
        var p = this.stage.convertToNodeSpace(v.icon.convertToWorldSpace(cc.p(0, 0)));
        if (name) MHParticle.play(name, this.stage, p.x, p.y, { z: 25, zw: -11.6, bg: 0 });
        else MHUpgrade.FX.clicked(this.stage, p.x, p.y, 25);
    },

    // ------------------------------------------------------------------ popup / dừng
    pause: function () { this.paused = true; },
    resume: function () {
        if (this.popups.length) return;
        this.paused = false;
    },
    pushPopup: function (p) {
        this.popups.push(p);
        this.paused = true;
        var self = this, prev = p.onClose;
        p.onClose = function () {
            var k = self.popups.indexOf(p);
            if (k >= 0) self.popups.splice(k, 1);
            if (prev) prev();
            if (!self.popups.length && !self.b.over) self.paused = false;
        };
        return p;
    },
    /**
     * NoCooldownPopup (item "no cooldown" mua ở ZoneInfo, vào trận là bật): thế giới đứng hình, 0,5 s rồi từng ô
     * đội từ cuối về đầu cách nhau 0,4 s về hồi chiêu 0,01 (chữ "0", hiệu ứng hồi nút, sfx_skill_ready), 0,3 s sau đóng.
     */
    _noCooldown: function () {
        var self = this, p = this.pushPopup(new MHLayout.Popup(this, 'nocooldownpopup'));
        var steps = [cc.delayTime(0.5)];
        for (var i = 3; i >= 0; i--) (function (k) {
            var mb = self.b.member(k);
            if (!mb || !mb.alive || !mb.on) return;
            steps.push(cc.delayTime(0.4), cc.callFunc(function () {
                if (!mb.passive && mb.cdMax > 0 && !mb.ready) mb.cd = 0.01;
                var v = self.mviews[k];
                if (v && v.cd) { v.cdText = '0'; MHLayout.setText(v.cd, '0'); }
                // TurnOnSkillBtnClickedEffect(LevelDesignData.SkillButtonRecoverEffect) ở tâm nút skill, z icon - 5 m = -11,6:
                // trước popup tầng 0 (-7, popup này không có lớp tối)
                if (v && v.icon) {
                    var at = self.stage.convertToNodeSpace(v.icon.convertToWorldSpace(cc.p(0, 0)));
                    MHUpgrade.FX.recover(self.stage, at.x, at.y, p.z + 1);
                }
                MHSound.play('sfx_skill_ready');
            }));
        })(i);
        steps.push(cc.delayTime(0.3), cc.callFunc(function () { p.close(); }));
        p.node.runAction(cc.sequence(steps));
    },
    /** Nút pause / thống kê (gameStarted gốc: hết trận thì thôi). Challenge: TourPausePopup cho cả hai nút. */
    openPause: function (page) {
        if (this.b.over || this.popups.length) return;
        this._pausePopup(page || 0);
    },
    _pausePopup: function (page) {
        if (this.b.sv) MHSurvival.pause(this);
        else MHBattlePopups.pause(this, page);
    },
    /** Mất focus (game_on_hide): popupCount == 0 thì mở trang PAUSE — không xét hết trận; đang rời trận thì thôi. */
    _onHide: function () {
        if (this.popups.length || this._leaving) return;
        this._pausePopup(0);
    },
    openItems: function (emergency) {
        if (this.b.over) return;
        if (this.popups.length && !emergency) return;
        MHBattlePopups.items(this, emergency);
    },
    onBack: function () {
        var top = this.popups[this.popups.length - 1];
        if (top) { if (top.onBack) top.onBack(); return; }
        if (!this.b.over) this.openPause(0);
    },
    /**
     * Rời trận: afterAd = hết ván (CasualAds.roundEnded, có thể chiếu quảng cáo chèn trước go). Từ đây mất focus không mở
     * pause nữa (quảng cáo chèn che app).
     */
    leave: function (go, afterAd) {
        this._leaving = true;
        if (afterAd && typeof CasualAds !== 'undefined') CasualAds.roundEnded(go);
        else go();
    },
    /** Rời trận về sảnh (QUIT trong pause, FINISH của Pick and keep, HOME của Challenge). */
    exitToLobby: function (afterAd) {
        var scene = this.scene;
        this.leave(function () { scene.showLobby(); }, afterAd);
    }
});
// WildGroundAtk_JumpOut của thành viên gục: JumpOutOfGroundDur (LevelDesignData) và lực nhảy 2,2 m (px)
MHBattleLayer.MEMBER_OUT_T = (MHData.timing && MHData.timing.JumpOutOfGroundDur) || 0.65;
MHBattleLayer.MEMBER_OUT_H = 220;
// MonsterBehavior: nửa chu kỳ lắc 0,3 s, loé trắng 0,25 s; FlatHealthBlock: trắng 0,18 s rồi nổ; FlatHealthBarManager:
// movePosDur 0,3 s, ô rộng 0,832 m (khung x1,2 + 0,04), ô ở y 0,54 m trong thanh, ký hiệu cao hơn khung 6,1 px
MHBattleLayer.WOBBLE_T = 0.3;
MHBattleLayer.WHITE_T = 0.25;
MHBattleLayer.BLOCK_GONE_T = 0.18;
MHBattleLayer.SLIDE_T = 0.3;
MHBattleLayer.BLOCK_W = 83.2;
MHBattleLayer.BLOCK_Y = 54;
MHBattleLayer.GESTURE_Y = 6.1;
MHBattleLayer.TAG_SLIDE = 7392;
/*
 * Việc 10 (anh chốt 09/11 "làm theo đề xuất", phương án D = A + C ở mc-reskin-art/xem/fb0611/de_xuat_goc_nhin): quái đi
 * xuống dùng ảnh Codex nhìn chính diện 3 khung (PokemonFront/<id>_<0..2>; tờ mc-reskin-art/gen/v10, cắt bằng
 * mc-reskin-art/tools/v10_front.py) + phối cảnh + nhún + bóng; đi ngang giữ ảnh nghiêng cũ lật theo hướng (MHBattleLayer._look).
 * FRONT = loại dáng (gen/v10/kinds.json): l 4 chân, b 2 chân, c bò, h nảy, f bay có cánh, o lơ lửng. Quái 22 / 73 không
 * xuất hiện trong trận nên không có ảnh.
 */
MHBattleLayer.FRONT = {
    1: 'l', 2: 'l', 3: 'l', 4: 'l', 5: 'l', 6: 'b', 7: 'l', 8: 'b', 9: 'o', 10: 'c', 11: 'h', 12: 'f', 13: 'c', 14: 'h',
    15: 'f', 16: 'h', 17: 'b', 18: 'f', 19: 'c', 20: 'c', 21: 'l', 23: 'h', 24: 'b', 25: 'f', 26: 'f', 27: 'h', 28: 'b',
    29: 'b', 30: 'l', 38: 'b', 39: 'b', 40: 'b', 51: 'o', 52: 'o', 64: 'o', 65: 'f', 66: 'l', 67: 'l', 68: 'l', 69: 'l',
    70: 'l', 71: 'l', 72: 'l', 74: 'b', 75: 'b', 76: 'f', 77: 'l', 78: 'l', 79: 'l', 80: 'h', 81: 'l', 82: 'l', 83: 'o',
    84: 'o', 85: 'b', 86: 'l'
};
// ảnh nghiêng cũ nhìn sang PHẢI (1) hoặc gần chính diện (0, không lật); còn lại nhìn sang trái
MHBattleLayer.OLD_FACE = {
    77: 1, 78: 1, 79: 1, 86: 1,
    11: 0, 12: 0, 14: 0, 16: 0, 17: 0, 18: 0, 20: 0, 25: 0, 26: 0, 27: 0, 28: 0, 29: 0, 38: 0, 39: 0, 40: 0, 64: 0, 65: 0,
    76: 0, 80: 0, 83: 0, 84: 0, 85: 0
};
// P0 phối cảnh ở mép trên; TURN_T quay nửa vòng (s), TURN_K độ trội của hướng mới đổi dáng; STRIDE bước (m) / STEP_MAX
// bước tối đa mỗi giây; BOB nhún (m), SQ nén ngang / dọc lúc chạm đất; FLY_T / FLOAT_T giây mỗi khung; HOVER [cao m, chu
// kỳ s]; bóng: SH_W rộng theo ảnh, SH_UP nâng (px), SH_FLY [rộng, hạ px, độ đậm]; thanh ký hiệu: HB_PAD trên đỉnh ảnh (px),
// HB_EASE tốc độ trượt
MHBattleLayer.LOOK = {
    P0: 0.8, TURN_T: 0.14, TURN_K: 1.2, STRIDE: { l: 0.32, b: 0.30, c: 0.40, h: 0.42 }, STEP_MAX: 8,
    BOB: { l: 0.07, b: 0.07, c: 0.035, h: 0.16 }, SQ: [0.04, 0.06], SEQ_WALK: [1, 0, 1, 2], SEQ_FLY: [0, 1, 2, 1],
    FLY_T: 0.08, FLOAT_T: 0.2, HOVER: [0.12, 0.9], SH_SP: 'OfficialSpriteCollection2/mc_shadow', SH_W: 0.7, SH_UP: 6,
    SH_FLY: [0.45, 55, 150], HB_PAD: 6, HB_EASE: 10
};
/** Dáng lúc sinh: đi xuống (thành phần dọc trội, tính cả vMul) = chính diện; sinh từ mép đi ngang = nghiêng. */
MHBattleLayer.frontStart = function (m, vMul) {
    if (m.f === 5 || m.st === 'drop') return true;
    return -m.dy * (vMul || 1) > Math.abs(m.dx) * MHBattleLayer.LOOK.TURN_K;
};
/**
 * Việc 12 (anh 09/11): đo THÂN từng ảnh (mc-reskin-art/tools/v12_body.py: mặt nạ alpha mở hình thái bỏ phần mảnh — đuôi,
 * đuôi lửa, cánh mỏng — lấy khối lớn nhất; soát tờ xem/fb0611/viec12/do_than_*.jpg, chỉnh tay HAND): id -> [dx nghiêng,
 * chân nghiêng, dx chính diện, chân chính diện], đơn vị thiết kế ở tỉ lệ meta, so điểm neo. dx = dời hình để tâm thân về
 * điểm neo; chân = đáy chân so điểm neo (âm = dưới).
 */
// BODY>> sinh bởi tools/v12_body.py js --write
MHBattleLayer.BODY = {
    0:[0,-73,0,0],1:[4.2,-70.9,0.5,-105.9],2:[3.6,-96.8,0.5,-145.2],3:[17.1,-139.7,0.5,-209.6],
    4:[28.9,-65.7,3.5,-98.3],5:[37.4,-98.6,3.5,-147.6],6:[26.3,-145.8,1,-218.5],7:[-7.3,-71.5,0,-106.9],
    8:[8.8,-111.8,0.5,-167.8],9:[11.8,-149.5,-5,-225.3],10:[-0.2,-48.4,1.5,-72.8],11:[-3.5,-94.5,5.5,-142.6],
    12:[1.3,-102,0,-153.1],13:[-0.8,-51.6,0,-77.3],14:[9.4,-83.4,7.5,-124.7],15:[4.7,-120.6,-0.5,-180.7],
    16:[0.9,-59.9,4,-90.5],17:[-0.6,-90.8,0.5,-136.1],18:[0.8,-118.1,-1,-177.3],19:[2.1,-70,1,-105.9],
    20:[-15.9,-110,7.5,-165.8],21:[0,-59.5,-0.5,-89.6],22:[1.2,-95.5,0,0],23:[0,-70,9.5,-104.7],
    24:[-7,-90.5,2,-136.5],25:[0.7,-62,-0.5,-92.6],26:[2.3,-107,0,-161.3],27:[0.1,-67.7,5,-101.1],
    28:[-2.5,-94.7,-0.5,-143.1],29:[-10.9,-118.5,3,-178.1],30:[8.3,-78,0,-117.4],38:[0.2,-61.2,-0.5,-92.4],
    39:[-1.1,-91.5,0,-137.8],40:[0,-122.8,0,-183.8],51:[-11.4,-56.4,0,-84.4],52:[-2.9,-156.2,0.5,-234.6],
    64:[-6.1,-73.3,-7.5,-109.8],65:[16.5,-108.9,-3,-162.5],66:[7.3,-82.2,1,-122.8],67:[7.1,-81.8,0.5,-122.3],
    68:[-3.2,-70.2,0,-105.6],69:[21.2,-104,1,-157.1],70:[39,-140.1,0,-208.7],71:[-2,-57.5,-1.5,-86],
    72:[2.7,-77.1,-2.5,-114.4],73:[2.4,-108.9,0,0],74:[1.5,-67.8,-0.5,-102.5],75:[2.7,-106.5,-0.5,-159.3],
    76:[12.5,-133.9,-0.5,-201.9],77:[-15.8,-68,0,-102.3],78:[-2.9,-94,0,-141.7],79:[-13,-126,0,-189.2],
    80:[2.2,-69.2,7,-103.9],81:[1.2,-85.8,0.5,-127.6],82:[-6.3,-118.8,3,-178.6],83:[0,-66.8,0.5,-100.7],
    84:[-1.5,-98.1,2.5,-146.5],85:[0.4,-121.8,0.5,-182.9],86:[-33.1,-166.2,-1,-249.2]
};
// <<BODY
/** Dock: chân mọi quái trên mép dock (= chân Lilfire hiện tại, -66 dưới tâm PokemonPrefab); quái bay / lơ lửng nổi HOVER. */
MHBattleLayer.DOCK = { FOOT: -66, HOVER: 14 };
/**
 * Chỗ đặt hình quái id trong ô (so gốc MemberPrefab, trước +23 của PokemonPrefab): x / y = điểm neo hình (tâm ô skill + dx
 * thân; chân lên mép dock), cx = tâm thân (= tâm ô), mid = tâm hình so điểm neo theo dọc.
 */
MHBattleLayer.dockFix = function (id, slotX) {
    var b = MHBattleLayer.BODY[id], k = MHBattleLayer.FRONT[id], D = MHBattleLayer.DOCK, sz = MHArt.size('PokemonCollection/' + id);
    if (!b) return { x: slotX, y: 0, mid: 0, cx: slotX };
    var y = D.FOOT - b[1] + (k === 'f' || k === 'o' ? D.HOVER : 0);
    return { x: slotX + b[0], y: y, mid: b[1] + sz.h * 0.5, cx: slotX };
};
/**
 * Đợt 14 (anh 09/11, ảnh máy lần 2: "icon skill của các monster vẫn chưa khớp với ô vuông, trong bàn chơi nằm đè lên ô vuông"):
 * tranh skill (144 điểm ảnh x 0,6667, bo góc 17) x1,4 = 134 px phủ gần hết ô mc_slot 137 px -> góc / tia tranh đè viền vàng.
 * Viền ô vẽ ĐÈ lên tranh (con mcSlotRing của skillIcon, z -2,5) -> phần tranh thấy được đúng lòng ô, lề đều 4 phía; viền nảy
 * cùng tranh. Đợt 15 (ảnh máy v53 0911f: "2 lớp viền"): viền đó = mc_sock<i> cắt từ chính ổ ô vẽ trong dock (trùng khít viền
 * dock lúc nghỉ); lòng hở 116,3 x 113,6 px + 3 px mỗi phía dưới vành = 122,3 x 119,6 -> / 96 (144 x 0,6667).
 */
MHBattleLayer.SK_SS = [1.274, 1.246];
// tầng vẽ trong this.world: quái 10..52, đối tượng skill 200, behit / nổ ô 300, item cả màn 800; hiệu ứng ở đội: stage 21
MHBattleLayer.Z_BEHIT = 300;
MHBattleLayer.Z_ITEM = 800;
MHBattleLayer.Z_MEMBER_FX = 21;
// LevelDesignData behit theo skillType của Dealdam (0 = không có)
MHBattleLayer.BEHIT = { 1: 'normalBehitEffect3', 2: 'fireBehitEffect2' };
MHBattleLayer.BOSS_SFX = ['SFX_Buff_01', 'skill_lightning', 'SFX_PunchAttack_01', 'SFX_EarthMagic_02'];
MHBattleLayer.TAG_ATK_SHAKE = 7404;
// kind của MHBattle.damage -> skillType gốc: Skill4/5/6 + ItemSkill0 = 2 (lửa), Skill80_81_82 = 1, skill khác 0
MHBattleLayer.DMG_BEHIT = { fire: 2, melee: 1 };
// ItemSkill0/1/2 effects[0]
MHBattleLayer.ITEM_FX = ['meteorEffectWrapper', 'stormEffectWrapper', 'snowStormEffect'];
/**
 * Hộp quà trong trận (thêm 10/10, động 12/10 theo anh): gốc cụm ở POS của Anchor (UpperRight) (dưới thanh gem), z thế giới Z
 * (sau GemBar z 3). Px gốc, giây, độ (cocos: + = thuận kim).
 *   APPEAR   bật ra: cả cụm tỉ lệ 0 -> 1 trong 0,3 s (BackOut 1,70158 như cc.easeBackOut cũ).
 *   DRIFT    trôi Lissajous cả cụm: x = 16 sin(2πt / 3,2), y = 12 sin(2πt / 2,0).
 *   CYCLE    một nhịp nhún 1,5 s (giữ nhịp lắc 1,2-1,5 s của bản 10/10), HOP = thời lượng từng pha: nghỉ 0,62 -> nén 0,08 (x1,14 /
 *            y0,86) -> bật 0,18 (lên 34 px SineOut, giãn x0,92 / y1,10, lắc 0 -> -8°) -> rơi 0,18 (SineIn, về 1 / 1, lắc -8° -> +8°)
 *            -> chạm 0,08 (nén x1,12 / y0,88, lắc -> +4°) -> về 0,12 (SineOut về 1 / 1, 0°); nén / giãn / lắc quanh ĐÁY hộp.
 *   RAYS     tia sáng sau hộp: fx/Light_02 (texture CFX gốc, 12 tia) cộng sáng, tô vàng, tỉ lệ 2,6 (~333 px), quay 24°/s.
 *   HALO     quầng: OfficialSpriteCollection/highlight (quầng sao gốc xoay sau thành viên sẵn skill), tô vàng nhạt, tỉ lệ
 *            1,3 (~208 px), quay ngược 40°/s.
 *   PULSE    thở theo nhịp nhún (đỉnh lúc chạm đất): tia ±6 % tỉ lệ, opacity 204..255; quầng ±8 % tỉ lệ.
 *   RECT     vùng chạm [tâm x, tâm y, rộng, cao] quanh gốc cụm — cố định (không chạy theo hộp), phủ mọi chỗ hộp đi qua.
 */
MHBattleLayer.GIFT_FX = {
    SP: 'OfficialBackgroundCollection2/gift', POS: [-110, -250], Z: 4,
    APPEAR: 0.3, DRIFT: [16, 3.2, 12, 2.0],
    CYCLE: 1.5, HOP: [0.62, 0.08, 0.18, 0.18, 0.08, 0.12], HOP_H: 34,
    SQUASH: [1.14, 0.86], STRETCH: [0.92, 1.10], LAND: [1.12, 0.88], WOBBLE: 8,
    RAYS: ['fx/Light_02', 2.6, 24, '#ffcf3aff'],
    HALO: ['OfficialSpriteCollection/highlight', 1.3, -40, '#fff0a0ff'],
    PULSE: [0.06, 0.08, 0.2],
    RECT: [0, 24, 240, 256]
};
/**
 * Tư thế cụm hộp quà ở giây t kể từ lúc bật (hàm thuần, test dưới node): o.s tỉ lệ cụm, (o.fx, o.fy) trôi, o.hy độ cao nhún,
 * (o.sx, o.sy, o.rot) nén / giãn / lắc của hộp, o.raysRot / o.raysS / o.raysA, o.haloRot / o.haloS. Ghi vào o (không tạo
 * đối tượng mới mỗi khung).
 */
MHBattleLayer.giftPose = function (t, o) {
    var F = MHBattleLayer.GIFT_FX, PI2 = Math.PI * 2, h = F.HOP, k, w = F.WOBBLE;
    o = o || {};
    k = Math.min(1, t / F.APPEAR) - 1;
    o.s = 1 + k * k * (2.70158 * k + 1.70158);
    o.fx = F.DRIFT[0] * Math.sin(PI2 * t / F.DRIFT[1]);
    o.fy = F.DRIFT[2] * Math.sin(PI2 * t / F.DRIFT[3]);
    var t1 = h[0] + h[1], t2 = t1 + h[2], t3 = t2 + h[3], t4 = t3 + h[4], t5 = t4 + h[5], u = t % F.CYCLE;
    o.hy = 0; o.sx = 1; o.sy = 1; o.rot = 0;
    if (u >= h[0] && u < t1) {
        k = (u - h[0]) / h[1];
        o.sx = 1 + (F.SQUASH[0] - 1) * k; o.sy = 1 + (F.SQUASH[1] - 1) * k;
    } else if (u >= t1 && u < t2) {
        k = (u - t1) / h[2];
        o.hy = F.HOP_H * Math.sin(k * Math.PI / 2);
        o.sx = F.SQUASH[0] + (F.STRETCH[0] - F.SQUASH[0]) * k; o.sy = F.SQUASH[1] + (F.STRETCH[1] - F.SQUASH[1]) * k;
        o.rot = -w * k;
    } else if (u >= t2 && u < t3) {
        k = (u - t2) / h[3];
        o.hy = F.HOP_H * Math.cos(k * Math.PI / 2);
        o.sx = F.STRETCH[0] + (1 - F.STRETCH[0]) * k; o.sy = F.STRETCH[1] + (1 - F.STRETCH[1]) * k;
        o.rot = -w + 2 * w * k;
    } else if (u >= t3 && u < t4) {
        k = (u - t3) / h[4];
        o.sx = 1 + (F.LAND[0] - 1) * k; o.sy = 1 + (F.LAND[1] - 1) * k;
        o.rot = w * (1 - k / 2);
    } else if (u >= t4 && u < t5) {
        k = Math.sin((u - t4) / h[5] * Math.PI / 2);
        o.sx = F.LAND[0] + (1 - F.LAND[0]) * k; o.sy = F.LAND[1] + (1 - F.LAND[1]) * k;
        o.rot = w / 2 * (1 - k);
    }
    var p = Math.cos(PI2 * (u - t3) / F.CYCLE);
    o.raysRot = (F.RAYS[2] * t) % 360;
    o.raysS = F.RAYS[1] * (1 + F.PULSE[0] * p);
    o.raysA = Math.round(255 * (1 - F.PULSE[2] * (1 - p) / 2));
    o.haloRot = (F.HALO[2] * t) % 360;
    o.haloS = F.HALO[1] * (1 + F.PULSE[1] * p);
    return o;
};
/**
 * DOShakeRotation(0,25 s, 50, rung 10, ngẫu nhiên 90, tắt dần) = DOTween.Shake(vectorBased false, ignoreZAxis false):
 * (int)(10 x 0,25) = 2 nhịp; đích 1 = AngleAxis(Random(-90, 90), up) x (50cos a, 50sin a, 0) với a = Random(0, 360),
 * đích 2 = 0 (góc Euler độ, cộng vào localEulerAngles 0 lúc bắt đầu).
 */
MHBattleLayer.shakeTargets = function () {
    var a = Math.random() * 2 * Math.PI, b = (Math.random() * 2 - 1) * Math.PI / 2, s = 50;
    return [s * Math.cos(a) * Math.cos(b), s * Math.sin(a), -s * Math.cos(a) * Math.sin(b)];
};
/**
 * Góc lắc ở el giây: hai đoạn tuyến tính (SetShake ép Ease.Linear), thời lượng tắt dần (i + 1) / n chuẩn hoá = 1/3, 2/3
 * của 0,25 s. localRotation = Quaternion.Euler(x, y, z) = Ry . Rx . Rz (xoay 3D của bóng); camera trực giao nhìn theo +Z
 * nên bóng trên màn = khối 2x2 trên trái của ma trận: trục x ảnh (R00, R10), trục y ảnh (R01, R11) -> scaleX / scaleY +
 * xoay lệch trục của cocos (rotationX = skew trục y, rotationY = skew trục x; góc cocos thuận kim).
 */
MHBattleLayer.shakeBall = function (n, to, el) {
    var D = MHBattle.T['catch'], d0 = D / 3, k = el < d0 ? el / d0 : Math.max(0, 1 - (el - d0) / (D - d0));
    var R = Math.PI / 180, ax = to[0] * k * R, ay = to[1] * k * R, az = to[2] * k * R;
    var cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
    var r00 = cy * cz + sy * sx * sz, r01 = -cy * sz + sy * sx * cz, r10 = cx * sz, r11 = cx * cz;
    n.setScaleX(Math.sqrt(r00 * r00 + r10 * r10));
    n.setScaleY(Math.sqrt(r01 * r01 + r11 * r11));
    n.setRotationY(Math.atan2(-r10, r00) / R);
    n.setRotationX(Math.atan2(r01, r11) / R);
};
/**
 * WildFaint_AboutToEscape: Sequence DORotate z (ease mặc định OutQuad) Random(25, 35) 0,07 s, Random(-35, -25) 0,14 s,
 * 0 0,07 s, nghỉ 0,3 s, Random(20, 30) 0,07 s, Random(-30, -20) 0,14 s, 0 0,07 s (+ nghỉ 0,1 s; behavior đếm 0,96 s).
 * Góc Unity + là ngược kim -> cocos đổi dấu.
 */
MHBattleLayer.swing = function () {
    var d = 0.07;
    function r(a, b) { return a + Math.random() * (b - a); }
    function rot(t, a) { return cc.rotateTo(t, -a).easing(cc.easeQuadraticActionOut()); }
    return cc.sequence(rot(d, r(25, 35)), rot(2 * d, r(-35, -25)), rot(d, 0), cc.delayTime(0.3),
                       rot(d, r(20, 30)), rot(2 * d, r(-30, -20)), rot(d, 0));
};
