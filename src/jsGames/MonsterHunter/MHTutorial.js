// FILE: src/jsGames/MonsterHunter/MHTutorial.js
/**
 * MHTutorial — lần mở đầu (GAMEPLAY-RULES mục 9), hai phần:
 *  (a) lớp MHTutorial = TutorialScene + TutorialManager gốc: cậu bé gõ thoại (20 ký tự/s, chạm lúc đang gõ = hiện
 *      hết câu), Next qua 4 câu; câu 2 xong thì khung thoại lên trên (0,3 s), hàng 3 bóng từ dưới màn lên (0,3 s),
 *      1 s sau mở cả 3 (Budlemon / Lilfire / Bubblin), 0,3 s sau hiện 3 tay chỉ. Chạm bóng = xem thử: bóng về giữa
 *      phóng 1,5 (hai bóng kia sang hai bên, xoay vòng), khung CHOOSE trượt lên, khúc gỗ rơi xuống, demo skill lặp.
 *      CHOOSE = nhận partner (1 kẹo, ô đội 2), Next tới TUT_MONSTERAPPROACH rồi vào trận khu 1.
 *  (b) MHTutorial.battleOpts / Director: tutorial trong trận (BossSkill10Tutorial gốc), xem ghi chú ở dưới.
 * Mọi tween gốc dùng ease mặc định của DOTweenSettings = OutQuad.
 */
var MHTutorial = cc.Layer.extend({
    STARTERS: [1, 4, 7],

    ctor: function (scene) {
        this._super();
        this.scene = scene;
        this.stage = MHLayout.stage(this, 0, 'TutorialScene');
        this.hy = this.stage.hy;
        this.H = this.hy * 2;                 // extendedScreenHeight: trọn chiều cao màn
        this.input = new MHLayout.Input(this);
        this.scope = this.input.push(new MHLayout.Scope('tutorial'));
        var root = MHLayout.build('TutorialScene', { hy: this.hy, hx: this.stage.hx });
        MHLayout.cover(root, this.hy, this.stage.hx * 2);
        this.stage.addChild(root, 0);
        this.root = root;
        var f = function (p) { return MHLayout.find(root, p); }, self = this, i;
        this.dlg = f('dialogBg');
        this.dlg.setVisible(true);
        this.upY = f('dialogUpperPos').getPositionY();
        this.tt = new MHTutorial.TeleType(MHLayout.find(this.dlg, 'contentText'), 20, { boldCaps: true });
        this.faces = ['Graceful', 'Telling', 'Offer'].map(function (n) { return MHLayout.find(self.dlg, 'picFrame/face/' + n); });
        this.mons = MHLayout.find(this.dlg, 'mons');
        this.all = f('AllMonster');
        // Unity xếp theo z THẾ GIỚI: bóng z -1 nằm trên nền (z 0). Sắp theo z cục bộ thì AllMonster (z 0) hoà
        // với background0 đứng sau trong cây -> nền đè mất cả hàng bóng. Nâng tay lên đúng tầng z -1.
        this.all.setLocalZOrder(MHLayout.zOrder({ z: -1 }));
        this.allY = this.all.getPositionY();
        this.all.setPositionY(this.allY - this.H);
        this.balls = [f('AllMonster/RewardBall'), f('AllMonster/RewardBall (1)'), f('AllMonster/RewardBall (2)')];
        var pp = f('PickPos'), pb = pp.getPosition();
        this.picked = ['pos', 'pos (1)', 'pos (2)'].map(function (n) {
            var q = MHLayout.find(pp, n).getPosition();
            return cc.p(pb.x + q.x, pb.y + q.y);
        });
        this.ptrRoot = f('monsterPointer');
        // tay chỉ z -5 thế giới: trước cả bóng đã chọn (z -2, phóng 1,5 nên chạm tay) -> nâng monsterPointer lên tầng đó
        this.ptrRoot.setLocalZOrder(MHLayout.zOrder({ z: -5 }));
        this.ptrRoot.setVisible(false);
        this.ptrs = [f('monsterPointer/skillpointer'), f('monsterPointer/skillpointer (1)'), f('monsterPointer/skillpointer (2)')];
        for (i = 0; i < 3; i++) MHTutorial.floatUD(this.ptrs[i], -40, 0, 0.6);
        this.box = f('skillBox');
        this.boxY = this.box.getPositionY();
        this.box.setPositionY(this.boxY - this.H);
        this.wood = f('woodLogDummy');
        this.woodY = this.wood.getPositionY();
        this.wood.setPositionY(this.woodY + this.H);
        this.sparkles = f('Sparkles');
        // reskin (mockup gen/m3/m3_pick): thẻ nguyên tố một hàng, thẻ đang xem giữa x1,1, một tay chỉ; không khúc gỗ + demo
        // chiêu (mockup không có chỗ, hàng thẻ nằm ngay dưới khung thoại)
        this._rs = !!MHLayout.find(this.balls[0], 'MonsterReward/scaleWrapper/mcPkName');
        if (this._rs) this.wood.setVisible(false);
        this.next = f('tk2dCamera/Anchor (LowerRight)/next');
        for (i = 0; i < 3; i++) this._initBall(i);
        // Next phủ cả màn: đăng ký TRƯỚC để bóng / CHOOSE (đăng ký sau) được ưu tiên
        this.scope.on(this.next, function () { self.onNext(); });
        for (i = 0; i < 3; i++) (function (k) {
            self.scope.on(self.balls[k], function () { self.pick(k); });
        })(i);
        this.scope.on(MHLayout.find(this.box, 'chooseBtn'), function () { self.choose(); });
        // hiệu ứng demo nằm trong AllMonster: sau bóng đã chọn (z 2000), trước hai bóng kia (1000); bong bóng trước cả bóng chọn
        this.demoBack = new cc.Node();
        this.all.addChild(this.demoBack, 1500);
        this.demoFront = new cc.Node();
        this.all.addChild(this.demoFront, 2500);
        this.state = 0;
        this.chosen = -1;
        this.isInside = false;
        this._face(1);
        this.tt.set(MHBattlePopups.loc('TUT_STARTADVENTURE'));
        this._keys = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                self.scene.exitGame();
            }
        });
        cc.eventManager.addListener(this._keys, this);
    },
    onEnter: function () {
        this._super();
        MHSound.music('lobby');
    },
    onExit: function () {
        if (this.input) this.input.release();
        this._super();
    },
    _q: function (a) { return a.easing(cc.easeQuadraticActionOut()); },
    /** SetCharacterFaceMood: 0 Graceful, 1 Telling, 2 Offer. */
    _face: function (m) { for (var i = 0; i < 3; i++) if (this.faces[i]) this.faces[i].setVisible(i === m); },

    /** RewardBallManager.Init (thưởng quái, số lượng -1): bóng đóng lắc 4 độ mỗi 1,5 s, dựng sẵn quái bên trong. */
    _initBall: function (i) {
        var b = this.balls[i], id = this.STARTERS[i], mon = MHData.monsters[id];
        var mr = MHLayout.find(b, 'MonsterReward'), sw = MHLayout.find(mr, 'scaleWrapper');
        MHBattlePopups.setSprite(MHLayout.find(sw, 'monster'), 'PokemonCollection/' + id);
        var tb = MHLayout.find(sw, 'TierBg');
        if (tb && tb._vis) MHArt.tint(tb._vis, MHData.colors[MHBattlePopups.TIER_COL[mon.tier]] || '#325687ff');
        MHLayout.setText(MHLayout.find(tb, 'TextMeshPro'), MHRules.TIER_NAME[mon.tier]);
        MHLayout.setText(MHLayout.find(sw, 'multiplier'), '');
        MHBattlePopups.fitMon(MHLayout.find(sw, 'monster'), id);
        MHLayout.setText(MHLayout.find(sw, 'mcPkName'), mon.name.toUpperCase());
        mr.setVisible(false);
        var shake = cc.repeatForever(cc.sequence(this._q(cc.rotateTo(0.05, -4)), this._q(cc.rotateTo(0.1, 4)),
                                                 this._q(cc.rotateTo(0.05, 0)), cc.delayTime(1.3)));
        shake.setTag(7);
        b.runAction(shake);
    },
    /** RewardBallManager.OnClickOpen: hai nửa bóng tách ±1 m (0,3 s), khói, 0,15 s sau quái phình 0,1 -> 1, 0,3 s ẩn vỏ. */
    _openBall: function (b) {
        var up = MHLayout.find(b, 'upperHalfWrapper'), lo = MHLayout.find(b, 'lowerHalfWrapper'), mr = MHLayout.find(b, 'MonsterReward');
        b.stopActionByTag(7);
        b.setRotation(0);
        MHSound.play('sfx_openPkb');
        up.runAction(this._q(cc.moveBy(0.3, 0, 100)));
        lo.runAction(this._q(cc.moveBy(0.3, 0, -100)));
        MHFx.burst(b, 'CFXM3_T_SmokePuff', 0, 0, { d: 300, t: 0.5, s0: 0.5, s1: 1.5, z: 5 });
        b.runAction(cc.sequence(cc.delayTime(0.15), cc.callFunc(function () {
            mr.setVisible(true);
            mr.setScale(0.1);
            mr.runAction(cc.scaleTo(0.15, 1).easing(cc.easeQuadraticActionOut()));
        }), cc.delayTime(0.15), cc.callFunc(function () { up.setVisible(false); lo.setVisible(false); })));
    },

    /** OnNextBtnClicked: đang gõ thì hiện hết câu (không sang bước); không có tiếng riêng. */
    onNext: function () {
        if (!this.tt.done()) { this.tt.finish(); return; }
        var self = this;
        switch (this.state) {
        case 0:
            this.state = 1;
            this.tt.set(MHBattlePopups.loc('TUT_DANGEROUSALONE'));
            this._face(0);
            break;
        case 1:
            this.next.setVisible(false);
            this.tt.set(MHBattlePopups.loc('TUT_CHOOSEPARTNER'));
            if (this.mons && !this._rs) this.mons.setVisible(false);
            this._face(1);
            // Sequence gốc: khung thoại lên (0,3 s) RỒI hàng bóng lên (0,3 s), 1 s sau mở bóng, 0,3 s sau tay chỉ
            this.dlg.runAction(this._q(cc.moveTo(0.3, this.dlg.getPositionX(), this.upY)));
            this.runAction(cc.sequence(
                cc.delayTime(0.3),
                cc.callFunc(function () { self.all.runAction(self._q(cc.moveTo(0.3, self.all.getPositionX(), self.allY))); }),
                cc.delayTime(0.3 + 1.0),
                cc.callFunc(function () { for (var k = 0; k < 3; k++) self._openBall(self.balls[k]); }),
                cc.delayTime(0.3),
                cc.callFunc(function () { self.ptrRoot.setVisible(true); self.state = 2; })));
            break;
        case 2:
            this.state = 3;
            this.tt.set(MHBattlePopups.loc('TUT_MONSTERAPPROACH'));
            this._face(1);
            break;
        case 3:
            this.state = 4;
            // TutorialManager.OnNextBtnClicked: Spawn LoadingCover rồi mới loadPlaySceneSignal
            this.scene.startBattle(0, { cover: true });
            break;
        }
    },

    /** PickMonster: bóng chọn về giữa phóng 1,5, bóng trước nó sang trái, bóng sau sang phải (0,5 s). */
    pick: function (k) {
        MHSound.play('sfx_click_positive');
        if (this.chosen === k || this.state !== 2) return;
        this.chosen = k;
        if (!this._rs) this._demo(this.STARTERS[k]);
        var i;
        if (!this.isInside) {
            this.isInside = true;
            this.box.runAction(this._q(cc.moveTo(0.3, this.box.getPositionX(), this.boxY)));
            var pr = this.ptrRoot.getPosition();
            for (i = 0; i < 3; i++) {
                var pt = this.ptrs[i];
                pt.stopActionByTag(91);
                if (this._rs) {
                    // reskin: chỉ còn tay ở thẻ giữa (thẻ đang xem), góc phải dưới thẻ x1,1
                    pt.setVisible(i === 1);
                    pt.setPosition(this.picked[i].x + 162 - pr.x, this.picked[i].y - 202 - pr.y);
                } else pt.setPosition(this.picked[i].x - pr.x, this.picked[i].y - (i === 1 ? 100 : 80) - pr.y);
                pt._fy0 = undefined;
                MHTutorial.floatUD(pt, -40, 0, 0.6);
            }
            if (!this._rs) this.wood.runAction(this._q(cc.moveTo(0.5, this.wood.getPositionX(), this.woodY)));
        }
        var prev = k - 1 < 0 ? 2 : k - 1, nxt = k + 1 < 3 ? k + 1 : 0;
        var go = [[k, 1, this._rs ? 1.13 : 1.5], [prev, 0, 1], [nxt, 2, 1]];
        for (i = 0; i < 3; i++) {
            var b = this.balls[go[i][0]], to = this.picked[go[i][1]];
            b.runAction(this._q(cc.moveTo(0.5, to)));
            b.runAction(this._q(cc.scaleTo(0.5, go[i][2])));
            b.setLocalZOrder(i === 0 ? 2000 : 1000);
        }
    },
    /**
     * SetupSkillDemo: Sequence DOTween lặp mãi (ease mặc định OutQuad): nghỉ picked_changePosDur + 0,1 = 0,6 s, chiêu
     * của partner đang xem lên khúc gỗ bằng effects của skill gốc, nghỉ 0,5 s. Hiệu ứng ở chỗ partner (pickedPos[1] +
     * 0,3 m z: sau bóng đã chọn z -2, trước hai bóng kia z -1) vẽ trong AllMonster giữa hai tầng bóng; ở khúc gỗ thì
     * woodDummyPos - (0, 0, 1) (trước khúc gỗ). Khúc gỗ không rung (gốc không đụng tới nó).
     *  Budlemon: tree_tuluc ở partner + KnotEffectWrapper ở khúc gỗ - 1 m (skill_tie); 2 s sau Recycle trói,
     *   UntideEffect1_2_3 ở khúc gỗ (skill_melee1).
     *  Lilfire: FireBall_tuluc + cầu FireBall (con skillWrapper) ở partner (skill_hit_burned); 0,1 s sau cầu bay tới khúc gỗ
     *   0,6 s; tới nơi Recycle cầu, FireBallBehit ở khúc gỗ (SFX_FireHit_01).
     *  Bubblin: BackgroundBubbles ở partner, bong bóng (tk2d bubble x1,5) ở pickedPos[1] - (0; 0,5; 2) - trước bóng đã chọn
     *   (skill_bubble), trôi tới khúc gỗ 1,8 s (skill_bubble_hit), phình (3, 3) 0,5 s, 1,5 s sau Recycle,
     *   bubbleBreakEffect ở khúc gỗ (skill_bubble).
     */
    _demo: function (id) {
        var self = this, back = this.demoBack, front = this.demoFront, seq;
        var from = this.picked[1], to = cc.p(this.wood.getPositionX(), this.woodY);
        this._clearDemo();
        function fx(name, x, y, zw) { return MHParticle.play(name, back, x, y, { zw: zw, bg: 0 }); }
        if (id === 1) {
            seq = [cc.callFunc(function () {
                fx('tree_tuluc', from.x, from.y, -1.7);
                self.demoObj = fx('KnotEffectWrapper', to.x, to.y - 100, -1.2);
                MHSound.play('skill_tie');
            }), cc.delayTime(2.0), cc.callFunc(function () {
                self._dropDemoObj();
                fx('UntideEffect1_2_3', to.x, to.y, -1.2);
                MHSound.play('skill_melee1');
            })];
        } else if (id === 4) {
            seq = [cc.callFunc(function () {
                fx('FireBall_tuluc', from.x, from.y, -1.7);
                self.demoObj = fx('FireBall', from.x, from.y, -1.7);
                MHSound.play('skill_hit_burned');
            }), cc.delayTime(0.1), cc.callFunc(function () {
                if (self.demoObj) self.demoObj.moveTo(0.6, to.x, to.y);
            }), cc.delayTime(0.6), cc.callFunc(function () {
                self._dropDemoObj();
                fx('FireBallBehit', to.x, to.y, -1.2);
                MHSound.play('SFX_FireHit_01');
            })];
        } else {
            seq = [cc.callFunc(function () {
                fx('BackgroundBubbles', from.x, from.y, -1.7);
                var w = new cc.Node();
                w.setPosition(from.x, from.y - 50);
                w.addChild(MHArt.sprite('OfficialSpriteCollection2/bubble', [1.5, 1.5]));
                front.addChild(w);
                self.demoObj = w;
                MHSound.play('skill_bubble');
                w.runAction(cc.moveTo(1.8, to).easing(cc.easeQuadraticActionOut()));
            }), cc.delayTime(1.8), cc.callFunc(function () {
                MHSound.play('skill_bubble_hit');
                if (self.demoObj) self.demoObj.runAction(cc.scaleTo(0.5, 3, 3).easing(cc.easeQuadraticActionOut()));
            }), cc.delayTime(0.5 + 1.5), cc.callFunc(function () {
                self._dropDemoObj();
                fx('bubbleBreakEffect', to.x, to.y, -1.2);
                MHSound.play('skill_bubble');
            })];
        }
        seq.unshift(cc.delayTime(0.6));
        seq.push(cc.delayTime(0.5));
        var a = cc.repeatForever(cc.sequence(seq));
        a.setTag(3);
        back.runAction(a);
    },
    /** DeleteSkillDemo: Kill vòng lặp, Recycle skillObj (trói / cầu lửa / bong bóng); hiệu ứng tự huỷ khác tàn nốt. */
    _clearDemo: function () {
        this.demoBack.stopActionByTag(3);
        this._dropDemoObj();
    },
    _dropDemoObj: function () {
        var o = this.demoObj;
        this.demoObj = null;
        if (!o) return;
        if (o.c && o.stop) o.stop();
        else o.removeFromParent(true);
    },
    /** OnChooseBtnClicked: nhận partner, ẩn hai bóng kia, hộp CHOOSE + khúc gỗ ra khỏi màn, lấp lánh quanh partner. */
    choose: function () {
        MHSound.play('sfx_click_positive');
        if (this.state !== 2 || this.chosen < 0 || this.choseDone) return;
        var id = this.STARTERS[this.chosen], mon = MHData.monsters[id];
        // tên partner tô màu hệ chính (eleBg: Cỏ #8cde53, Lửa #ff8400, Nước #3d85c6) — anh yêu cầu 09/10
        this.tt.set(MHBattlePopups.loc('TUT_CHOSEN', '<size=120%><color=' + MHData.eleBg[mon.ele[0]] + '>' +
                                       mon.name.toUpperCase() + '</color></size>'));
        this._face(0);
        this.next.setVisible(true);
        this.ptrRoot.setVisible(false);
        this._sparkles();
        this._clearDemo();
        if (!this._rs) this.wood.runAction(this._q(cc.moveTo(0.2, this.wood.getPositionX(), this.woodY + this.H)));
        this.box.runAction(this._q(cc.moveTo(0.3, this.box.getPositionX(), this.boxY - this.H)));
        for (var i = 0; i < 3; i++) if (i !== this.chosen) this.balls[i].setVisible(false);
        MHProfile.chooseStarter(id);
        this.choseDone = true;
    },
    /** Sparkles (ParticleSystem gốc, không có số liệu): sao lấp lánh quanh partner, lặp mãi. */
    _sparkles: function () {
        var p = this.sparkles ? this.sparkles.getPosition() : cc.p(0, -465), host = this.stage;
        var n = new cc.Node();
        host.addChild(n, 2400);
        n.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
            var s = MHArt.fx('CFXM3_T_GlowStar');
            if (s.setBlendFunc) s.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            s.setColor(cc.color(255, 255, Math.floor(Math.random() * 256)));   // startColor gốc: vàng..trắng
            s.setPosition(p.x + (Math.random() - 0.5) * 440, p.y + (Math.random() - 0.5) * 320);
            var k = (50 + Math.random() * 40) / (MHArt.size('fx/CFXM3_T_GlowStar').w || 64);
            s.setScale(0);
            n.addChild(s);
            s.runAction(cc.sequence(cc.scaleTo(0.3, k), cc.spawn(cc.scaleTo(0.3, 0), cc.fadeOut(0.3)), cc.removeSelf()));
        }), cc.delayTime(0.1))));
    }
});

/**
 * TeleTypeDialog gốc: chữ hiện dần cps ký tự/giây (TMP maxVisibleCharacters: bố cục tính cho CẢ câu, chữ không
 * nhảy dòng khi đang gõ). Ngắt dòng + tự co cỡ (auto 33..40, bước 0,5 px) theo khung box2, đo bề ngang kiểu TMP
 * (MHArt.tmpWidth, bảng xAdvance gốc — khớp chỗ xuống dòng ảnh gốc); hiểu <size=N%>, <uppercase>, <b>, <color=#..>.
 * Mỗi đoạn cùng cỡ + kiểu trên một dòng là một nhãn neo trái ở đúng chỗ của nó trong dòng đầy đủ.
 * node = node bố cục có tx + box2 (contentText). o.boldCaps (thoại tutorial, anh yêu cầu 09/10): từ IN HOA (>= 2 chữ
 * cái, không chữ thường) tự in đậm như <b>. Anh 09/11 (BRIEF_0911 mục 5: "text nói trong box chat dày nên khi viết hoa khó
 * đọc, ví dụ the best hunter monster"): TeleType.SOFT bật thì từ IN HOA đó viết THƯỜNG theo câu (đầu câu hoa chữ đầu) và
 * nhấn bằng màu hổ phách SOFT_C thay in đậm; chữ thoại reskin NotoSans-Bold cỡ vừa (tools/mh_reskin.py DLG_*), viền tối mảnh
 * spec.ol cho mọi đoạn (đoạn màu viền tối thay viền kem).
 * Đậm kiểu TMP <b> trên NotoSans-Bold SDF: boldSpacing 7 -> mỗi ký tự rộng x1,07 (nhãn kéo ngang x1,07), boldStyle 0,75
 * nở nét ~1,2 px ở cỡ 40 (MHArt.text ol cùng màu, 1 px). Đoạn có màu riêng viền thêm màu chữ thoại cho đọc được trên nền
 * kem (xanh lá hệ Cỏ #8cde53 trên nền kem gần như mất).
 */
MHTutorial.TeleType = function (node, cps, o) {
    var self = this, d = node && node._def;
    this.cps = cps;
    this.boldCaps = !!(o && o.boldCaps);
    this.spec = (d && d.tx) || { f: 'NotoSans', fs: 40, c: '#7e390dff', al: 1 };
    this.box = (d && d.box2) || [420, 270, 4];
    if (node && node._txt) node._txt.setVisible(false);
    // nhân vật dẫn đường cùng hộp thoại (dialogBg/picFrame/face): mấp máy miệng lúc đang gõ (MHLayout.guideTalk)
    this.face = node && node.getParent() ? MHLayout.find(node.getParent(), 'picFrame/face') : null;
    this.holder = new cc.Node();
    if (node) node.addChild(this.holder, 2);
    this.parts = [];
    this.total = 0;
    this.n = 0;
    this.acc = 0;
    this.holder.schedule(function (dt) { self._tick(dt); }, 0);
};
MHTutorial.TeleType.BOLD_X = 1.07;      // TMP_FontAsset NotoSans-Bold SDF boldSpacing 7: xAdvance x (1 + 7 / 100)
MHTutorial.TeleType.BOLD_OL = 0.1;      // MHArt.text ol: max(1, round(0,1 x cỡ x 0,25)) = 1 px ở cỡ 33..48
MHTutorial.TeleType.COLOR_OL = 0.15;    // viền màu chữ thoại quanh đoạn có màu riêng: 2 px ở cỡ 48 (<size=120%>)
MHTutorial.TeleType.SOFT = true;        // anh 09/11: từ IN HOA của thoại -> chữ thường theo câu + màu nhấn (không in đậm)
MHTutorial.TeleType.SOFT_C = '#ffd36aff';
MHTutorial.TeleType.prototype = {
    /** Chuỗi TMP -> từ [{t, k (tỉ lệ cỡ), b (đậm), c (màu | null), br (xuống dòng)} | {sp: số sprite <sprite=N>, k}]. */
    _words: function (s) {
        var out = [], re = /<([^>]+)>/g, last = 0, k = 1, up = false, b = 0, c = null, cs = [], m, caps = this.boldCaps;
        var soft = caps && MHTutorial.TeleType.SOFT, start = true;
        function push(txt) {
            var lines = txt.split('\n');
            for (var i = 0; i < lines.length; i++) {
                if (i > 0) out.push({ br: true });
                var ws = lines[i].split(' ');
                for (var j = 0; j < ws.length; j++) {
                    if (!ws[j]) continue;
                    var t = up ? ws[j].toUpperCase() : ws[j], L = t.replace(/[^A-Za-z]/g, '');
                    var loud = caps && L.length >= 2 && L === L.toUpperCase();
                    if (loud && soft) {
                        t = t.toLowerCase();
                        if (start) t = t.replace(/[a-z]/, function (ch) { return ch.toUpperCase(); });
                        out.push({ t: t, k: k, b: b > 0, c: c || MHTutorial.TeleType.SOFT_C });
                    } else out.push({ t: t, k: k, b: b > 0 || loud, c: c });
                    start = /[.!?]["')]*$/.test(t);
                }
            }
        }
        s = String(s);
        while ((m = re.exec(s))) {
            push(s.substring(last, m.index));
            last = re.lastIndex;
            var tag = m[1].toLowerCase(), v;
            if ((v = /^size=(\d+(?:\.\d+)?)%$/.exec(tag))) k = parseFloat(v[1]) / 100;
            else if (tag === '/size') k = 1;
            else if ((v = /^sprite=(\d+)$/.exec(tag))) out.push({ sp: +v[1], k: k, t: '' });
            else if (tag === 'uppercase') up = true;
            else if (tag === '/uppercase') up = false;
            else if (tag === 'b') b++;
            else if (tag === '/b') b = Math.max(0, b - 1);
            else if ((v = /^color=(#[0-9a-f]{6,8})$/.exec(tag))) { cs.push(c); c = v[1]; }
            else if (tag === '/color') c = cs.length ? cs.pop() : null;
        }
        push(s.substring(last));
        return out;
    },
    /** Sprite trong chữ (<sprite=N>, icon_gemText_N) ở cỡ f2: cao 1,1 f2 như MHArt, bề ngang + khe 0,08 f2. */
    _spSize: function (f2) {
        var z = MHArt.size('tsp/icon_gemText_0'), h = f2 * 1.1;
        return { h: h, w: z.h > 0 ? z.w * h / z.h : h, sc: z.h > 0 ? h / z.h : 1 };
    },
    _spW: function (f2) { return this._spSize(f2).w + f2 * 0.08; },
    /** Viền (px) của đoạn: đậm 1 px cùng màu, đoạn có màu riêng viền màu chữ thoại (MHArt.text: max(1, round(ol x cỡ / 4))). */
    _olW: function (q, fs) {
        var T = MHTutorial.TeleType, w = q.c ? T.COLOR_OL : (q.b ? T.BOLD_OL : 0);
        return w ? Math.max(1, Math.round(w * fs * 0.25)) : 0;
    },
    /** Bề ngang nhãn thật (để đặt vị trí vẽ); đoạn đậm kéo ngang x1,07, viền cộng hai bên. */
    _w: function (t, fs, q) {
        var w = MHArt.text({ t: t, f: this.spec.f, fs: fs, c: this.spec.c }, null)._w;
        if (!q) return w;
        return w * (q.b ? MHTutorial.TeleType.BOLD_X : 1) + 2 * this._olW(q, fs);
    },
    /** Bề ngang kiểu TMP (bảng xAdvance gốc): CHỈ để quyết định xuống dòng. Đậm: xAdvance x1,07 như TMP. */
    _tw: function (t, fs, b) { return MHArt.tmpWidth(t, this.spec.f, fs) * (b ? MHTutorial.TeleType.BOLD_X : 1); },
    /** Cao dòng ở cỡ fs: đo một lần ở cỡ 40 rồi nhân (dựng nhãn thử ở từng cỡ là mỗi cỡ một atlas font). */
    _h: function (fs) {
        if (!this._h1) this._h1 = MHArt.text({ t: 'A', f: this.spec.f, fs: 40, c: this.spec.c }, null)._h / 40;
        return this._h1 * fs;
    },
    /** Xếp từ vào dòng với cỡ gốc fs, đo kiểu TMP: [{h, parts: [{t, k, b, c}]}]; vị trí vẽ tính sau theo nhãn thật. */
    _layout: function (words, fs, bw) {
        var lines = [], line = null, i;
        function newLine() { line = { tw: 0, parts: [] }; lines.push(line); }
        function same(a, w) { return a.sp === undefined && a.k === w.k && !!a.b === !!w.b && (a.c || null) === (w.c || null); }
        var self = this;
        /**
         * Đợt 16 (số + icon không tách dòng, như MHArt.wrapRich): bề ngang các icon NGAY SAU từ i ("5 <sprite=3>", "+35
         * <sprite=0>"); từ i chỉ đặt vào dòng đang dở khi cả icon dính sau nó cũng vừa, icon thì luôn theo dòng của từ trước.
         */
        function tail(i) {
            var w = 0;
            for (var j = i + 1; j < words.length && !words[j].br && words[j].sp !== undefined; j++) {
                w += self._tw(' ', fs * words[j].k, false) + self._spW(fs * words[j].k);
            }
            return w;
        }
        newLine();
        for (i = 0; i < words.length; i++) {
            var wd = words[i];
            if (wd.br) { newLine(); continue; }
            var last = line.parts[line.parts.length - 1], f2 = fs * wd.k;
            if (last) {
                // dấu cách trước từ đậm thuộc từ đó (đoạn mới bắt đầu bằng ' ') nên cũng rộng x1,07
                var add = this._tw(' ', f2, wd.b) + (wd.sp !== undefined ? this._spW(f2) : this._tw(wd.t, f2, wd.b));
                if (wd.sp !== undefined || line.tw + add + tail(i) <= bw + 0.0001) {
                    if (wd.sp !== undefined) line.parts.push({ sp: wd.sp, t: '', k: wd.k, pre: true });
                    else if (same(last, wd)) last.t += ' ' + wd.t;
                    else line.parts.push({ t: ' ' + wd.t, k: wd.k, b: wd.b, c: wd.c });
                    line.tw += add;
                    continue;
                }
                newLine();
            }
            line.parts.push(wd.sp !== undefined ? { sp: wd.sp, t: '', k: wd.k } : { t: wd.t, k: wd.k, b: wd.b, c: wd.c });
            line.tw = wd.sp !== undefined ? this._spW(f2) : this._tw(wd.t, f2, wd.b);
        }
        for (i = 0; i < lines.length; i++) {
            var h = this._h(fs);
            for (var j = 0; j < lines[i].parts.length; j++) h = Math.max(h, this._h(fs * lines[i].parts[j].k));
            lines[i].h = h;
        }
        return lines;
    },
    /** Đặt câu mới, gõ lại từ đầu; cb() một lần khi gõ xong (hoặc finish). */
    set: function (s, cb) {
        var sp = this.spec, bw = this.box[0], bh = this.box[1], fs = sp.fs || 40;
        var min = sp.auto ? sp.auto[0] : fs, words = this._words(s), lines, tot, i, j, lsPx;
        for (;;) {
            lines = this._layout(words, fs, bw);
            // giãn dòng TMP như MHArt.text (spec.ls, PointSize 50: px = ls x cỡ / 50) — reskin: thoại Lilita dòng sát
            lsPx = (sp.ls || 0) * fs / 50;
            tot = lsPx * Math.max(0, lines.length - 1);
            for (i = 0; i < lines.length; i++) tot += lines[i].h;
            if (tot <= bh + 0.01 || fs <= min) break;
            fs = Math.max(min, fs - 0.5);     // TMP tự co theo bước 0,05 đơn vị cỡ = 0,5 px
        }
        this.holder.removeAllChildren(true);
        this.parts = [];
        this.total = 0;
        // canh dọc như MHArt.text: al / 4 = 0 trên, 1 giữa (khối dòng giữa box2), 2 dưới
        var ha = (sp.al || 0) % 4, va = Math.floor((sp.al || 0) / 4);
        var y = va === 0 ? bh / 2 : (va === 2 ? -bh / 2 + tot : tot / 2);
        for (i = 0; i < lines.length; i++) {
            var ln = lines[i], lx = 0;
            for (j = 0; j < ln.parts.length; j++) {
                var q = ln.parts[j], fq = fs * q.k;
                if (q.sp !== undefined) {
                    if (q.pre) lx += this._w(' ', fq);
                    q.x = lx;
                    q.w = this._spW(fq);
                } else {
                    q.x = lx;
                    q.w = this._w(q.t, fq, q);
                }
                lx += q.w;
            }
            ln.w = lx;
            var x0 = ha === 1 ? -ln.w / 2 : (ha === 2 ? bw / 2 - ln.w : -bw / 2);
            var cy = y - ln.h / 2;
            y -= ln.h + lsPx;
            for (j = 0; j < ln.parts.length; j++) {
                var pt = ln.parts[j], f2 = fs * pt.k, ph = this._h(f2);
                if (pt.sp !== undefined) {
                    var ss = this._spSize(f2), ic = MHArt.sprite('tsp/icon_gemText_' + pt.sp);
                    ic.setScale(ss.sc);
                    ic.setAnchorPoint(0, 0.5);
                    ic.setPosition(x0 + pt.x, cy + f2 * 0.05);
                    ic.setVisible(false);
                    this.holder.addChild(ic, 0);
                    this.parts.push({ sp: ic, at: this.total });
                    this.total += 1;
                    continue;
                }
                var col = pt.c || sp.c, ow = this._olW(pt, f2), lb;
                // reskin: spec có viền (thoại nền tối) -> mọi đoạn viền tối đó; đoạn màu / đậm viền tối thay viền kem
                lb = MHArt.text({ t: '', f: sp.f, fs: f2, c: col, al: 0,
                                  ol: ow ? [pt.c ? MHTutorial.TeleType.COLOR_OL : MHTutorial.TeleType.BOLD_OL, sp.ol ? sp.ol[1] : sp.c]
                                         : sp.ol },
                                [pt.w + 8, ph, 3]);
                if (pt.b) lb.setScaleX(MHTutorial.TeleType.BOLD_X);
                lb.setPosition(x0 + pt.x + ow, cy);
                this.holder.addChild(lb, 0);
                this.parts.push({ t: pt.t, at: this.total, lb: lb, k: 0 });
                this.total += pt.t.length;
            }
        }
        this.n = 0;
        this.acc = 0;
        this.onDone = cb || null;
    },
    done: function () { return this.n >= this.total; },
    /** Hiện hết ngay (chạm khi đang gõ: TeleTypeDialog.IsTeleTypeDone(true)), gọi callback của câu nếu chưa gọi. */
    finish: function () { this.n = this.total; this._draw(); this._fire(); },
    _fire: function () { var f = this.onDone; this.onDone = null; if (f) f(); },
    _tick: function (dt) {
        MHLayout.guideTalk(this.face, this.n < this.total);
        if (this.n >= this.total) return;
        this.acc += dt * this.cps;
        var k = Math.floor(this.acc);
        if (k < 1) return;
        this.acc -= k;
        this.n = Math.min(this.total, this.n + k);
        this._draw();
        if (this.n >= this.total) this._fire();
    },
    _draw: function () {
        for (var i = 0; i < this.parts.length; i++) {
            var r = this.parts[i];
            if (r.sp) { r.sp.setVisible(this.n > r.at); continue; }
            var k = Math.max(0, Math.min(r.t.length, this.n - r.at));
            if (k === r.k) continue;
            r.k = k;
            r.lb.setText(r.t.substring(0, k));
        }
    }
};

/** FloatingUpDownEffect gốc: y chạy tuyến tính qua lại giữa gốc + min và gốc + max (px), mỗi chiều dur giây. */
MHTutorial.floatUD = function (n, min, max, dur) {
    if (!n) return;
    if (n._fy0 === undefined) n._fy0 = n.getPositionY();
    var x = n.getPositionX(), y0 = n._fy0;
    n.stopActionByTag(91);
    n.setPositionY(y0 + min);
    var a = cc.repeatForever(cc.sequence(cc.moveTo(dur, x, y0 + max), cc.moveTo(dur, x, y0 + min)));
    a.setTag(91);
    n.runAction(a);
};

/** Tuỳ chọn trận cho tutorial trong trận (cờ 'safariTut' = GameEventFlag RunSafariTutorial 10). Đã học thì {}. */
MHTutorial.battleOpts = function () {
    if (MHProfile.tip('safariTut')) return {};
    var d = null;
    return {
        tutorial: true,
        onStart: function (L) { d = new MHTutorial.Director(L); },
        onTick: function (dt) { if (d) d.tick(dt); },
        onEvent: function (e) { if (d) d.event(e); }
    };
};

/**
 * Đạo diễn = BossSkill10Tutorial gốc. GameLogicSystem.CreateTutorialMonster: bật cờ ngay (thoát giữa chừng là không
 * học lại), chặn wave (chờ 1000 s), 1 s sau sinh "boss" Greepellar (SubBossHigh, 4 ký hiệu, tốc 2,1, vị trí 0,3..0,7,
 * role 2) đứng yên NGOÀI mép trên màn; boss khoá nút skill cả đội, dựng lớp TutorialIngame, TUT_DRAWLINE, sinh quái
 * bài học đầu. Quái bài học (CreateMonsterForDrawTutorial): hàng ký hiệu cố định, đi thẳng xuống (x, targetY) rồi
 * đứng yên mãi, không bao giờ tấn công; bài vẽ thì tới nơi mới hiện tay mẫu.
 *   4 ngang 0,75 -> 5 dọc 0,25 -> 6 ngang 0,4 (tốc 2,5, y 0) -> 7 bài skill (không ai có skill chủ động thì 8)
 *   7: TUT_USESKILL, tay chỉ ô skill, hồi chiêu 0,1, mở nút, tắt vẽ; 2 quái lao (ngang 0,33 tốc 9 y -4,5; dọc 0,66
 *      tốc 10 y -5); skill chạy -> TUT_USESKILL_SUCCESS, bật vẽ; màn chỉ còn boss -> TUT_END (6 s sau khung thoại
 *      trượt lên 0,5 s rồi gỡ lớp), dừng skill chủ động đang chạy, sang 8
 *   8: 2 quái (dọc 0,25 tốc 2,5; ngang 0,65 tốc 2,8; y ngẫu nhiên -3..-5), bắt hết đợt thì ra đợt kế:
 *      13 [h,h,h] 0,2 | 13 [h,h,v] 0,2 + 10 [v,h] 0,8 tốc 2,7 | 10 [v,h,h,^,^] 0,8 tốc 1 | EndTutorial
 *   EndTutorial: ô còn khoá nhận hồi chiêu đầu trận (cd x initcooldown%), boss đi xuống y -3/-4 rồi đứng yên (một
 *   lần bắt boss dễ), wave khu 1 bắt đầu sau 6 s (TurnFromTutorialToStartLevel).
 * Gốc chỉ đếm monsterOnScreenCount lúc bắt nên hai con chết cùng một nét là kẹt; bản này đếm quái còn sống.
 */
MHTutorial.Director = (function () {
    var V = 1, H = 2, U = 3;

    function D(L) {
        this.L = L;
        this.b = L.b;
        this.state = 0;         // 0 = 1 s chờ trước khi sinh boss
        this.t = 1.0;
        this.tc = 0;
        this.skillK = -1;
        this.boss = null;
        this.bossTo = null;
        this.ov = null;
        MHProfile.setTip('safariTut');
        this.b.wait = 1000;
    }
    D.prototype = {
        tick: function (dt) {
            if (this.state !== 0) return;
            this.t -= dt;
            if (this.t <= 0) this._begin();
        },
        _begin: function () {
            var b = this.b, i;
            this.state = 4;
            var boss = b.spawn({ id: 10, mt: 12, hp: 4, g: 0, f: 0, p: 0.3 + 0.4 * b.rng(), sp: 2.1, big: true, gem: false });
            if (boss) { this.boss = boss; boss.script = this._bossScript(boss); }
            for (i = 0; i < 4; i++) { var mb = b.member(i); if (mb) mb.block = 1e6; }   // IsButtonBlocked
            this._overlay();
            this.say('TUT_DRAWLINE');
            this._lesson([H], 0.75, 2.5, 0, true);
        },
        /** Boss tutorial: đứng yên; EndTutorial thì đi tới bossTo rồi tắt behavior (đứng yên mãi). */
        _bossScript: function (m) {
            var self = this;
            return {
                update: function () {
                    var to = self.bossTo;
                    if (to && (Math.abs(m.x - to.x) > 0.01 || Math.abs(m.y - to.y) > 0.01)) { m.req = { tx: to.x, ty: to.y }; return; }
                    self.bossTo = null;
                    m.req = { tx: m.x, ty: m.y };
                }
            };
        },
        /** Lớp TutorialIngame (z trên HUD, dưới nét vẽ và popup). */
        _overlay: function () {
            var L = this.L, ov = MHLayout.build('tutorialingame', { hy: L.hy, hx: L.hx });
            var root = ov.getName() === 'TutorialIngame' ? ov : (MHLayout.find(ov, 'TutorialIngame') || ov);
            ov.setVisible(true);
            L.stage.addChild(ov, 30);
            this.ov = ov;
            this.dlg = MHLayout.find(root, 'dialogBg (3)');
            this.tt = new MHTutorial.TeleType(MHLayout.find(this.dlg, 'contentText'), 30, { boldCaps: true });
            this.handH = MHLayout.find(root, 'gestureHorizonTutorial');
            this.handV = MHLayout.find(root, 'gestureVerticalTutorial');
            this.ptrs = [];
            for (var k = 0; k < 4; k++) {
                var pt = MHLayout.find(root, k ? 'skillpointer (' + k + ')' : 'skillpointer');
                // tay chỉ ô skill theo dock neo đáy màn (gốc đặt cứng cho màn 16:9)
                if (pt) pt.setPositionY(pt.getPositionY() - (L.hy - 960.7));
                this.ptrs.push(pt);
            }
        },
        say: function (key, a) { if (this.tt && this.ov) this.tt.set(MHBattlePopups.loc(key, a)); },
        /** DrawLineTutorial: tay đi start -> end tuyến tính 1,0 s, đứng ở end 1,0 s, về start lặp lại. */
        _guide: function (g, on) {
            var n = g === V ? this.handV : (g === H ? this.handH : null);
            if (!n || !this.ov) return;
            n.setVisible(on);
            var p = MHLayout.find(n, 'pointer'), e = MHLayout.find(n, 'end');
            if (!p || !e) return;
            p.stopAllActions();
            if (!p._home) p._home = p.getPosition();
            p.setPosition(p._home);
            if (on) p.runAction(cc.repeatForever(cc.sequence(cc.moveTo(1.0, e.getPosition()), cc.delayTime(1.0), cc.place(p._home))));
        },
        /** EnablePointer: tay chỉ ô skill k nhấp nhô (-0,75 m..0, 0,3 s); k < 0 tắt hết. */
        _pointer: function (k) {
            if (!this.ov) return;
            for (var i = 0; i < this.ptrs.length; i++) {
                var pt = this.ptrs[i];
                if (!pt) continue;
                pt.setVisible(i === k);
                if (i === k) MHTutorial.floatUD(pt, -75, 0, 0.3);
                else pt.stopActionByTag(91);
            }
        },
        _lesson: function (syms, p, sp, ty, guide, id) {
            var self = this, b = this.b;
            var m = b.spawn({ id: id || 10, hp: syms.length, g: 1, f: 0, p: p, sp: sp, mt: -1, gem: false });
            if (!m) return null;
            m.syms = syms.slice();
            m.hp = syms.length;
            m.air = true;
            var x0 = m.x, arrived = false;
            m.script = {
                update: function () {
                    if (!arrived && Math.abs(m.x - x0) < 0.01 && Math.abs(m.y - ty) < 0.01) {
                        arrived = true;
                        if (guide) self._guide(syms[0], true);
                    }
                    m.req = arrived ? { tx: m.x, ty: m.y } : { tx: x0, ty: ty };
                }
            };
            return m;
        },
        _ty: function () { return -3 - 2 * this.b.rng(); },
        /** Quái (không phải boss) còn nhận đòn, trừ except. */
        _alive: function (except) {
            var n = 0, ms = this.b.monsters();
            for (var i = 0; i < ms.length; i++) {
                var m = ms[i];
                if (m !== except && m !== this.boss && m.st !== 'gone' && m.hit) n++;
            }
            return n;
        },
        /** Quái (không phải boss) còn trên màn, kể cả đang vào bóng. */
        _left: function () {
            var n = 0, ms = this.b.monsters();
            for (var i = 0; i < ms.length; i++) if (ms[i] !== this.boss && ms[i].st !== 'gone') n++;
            return n;
        },
        event: function (e) {
            if (this.state === 0 || this.state === 9) return;
            if (e.t === 'caught') this._defeated(e.m);
            else if (e.t === 'remove') this._removed(e.m);
            else if (e.t === 'skillUse' && this.checkUse) {
                // OnUpdate: một skill chủ động đã chạy
                this.checkUse = false;
                this._pointer(-1);
                this.say('TUT_USESKILL_SUCCESS');
                this.L.noDraw = false;
            }
        },
        /** OnMonsterDefeated. */
        _defeated: function (m) {
            if (m === this.boss) { this._abort(); return; }
            switch (this.state) {
            case 4: this._guide(H, false); this._lesson([V], 0.25, 2.5, 0, true); this.state = 5; break;
            case 5: this._guide(V, false); this._lesson([H], 0.4, 2.5, 0, true); this.state = 6; break;
            case 6: this._guide(H, false); this._skillLesson(); break;
            case 8: if (!this._alive(m)) this._training(); break;
            }
        },
        _skillLesson: function () {
            var k = this._skillMember();
            this.skillK = k;
            if (k < 0) { this._setupTraining(); return; }
            this.say('TUT_USESKILL');
            this._pointer(k);
            var mb = this.b.member(k);
            mb.cd = 0.1; mb.ready = false; mb.block = 0;
            this.checkUse = true;
            this.L.noDraw = true;
            this._lesson([H], 0.33, 9.0, -4.5, false);
            this._lesson([V], 0.66, 10.0, -5.0, false);
            this.state = 7;
        },
        /** GetMemIndexToPlaySkillTutorial: ô đầu có id < 10 (dòng khởi đầu), không thì ô đầu có skill chủ động. */
        _skillMember: function () {
            var i, mb;
            for (i = 0; i < 4; i++) { mb = this.b.member(i); if (mb && mb.alive && mb.on && mb.id < 10) return i; }
            for (i = 0; i < 4; i++) { mb = this.b.member(i); if (mb && mb.alive && mb.on && !mb.passive) return i; }
            return -1;
        },
        /** OnRemoveMonster (bài skill): màn chỉ còn boss -> TUT_END, gỡ lớp sau 6 s, dừng skill chủ động, sang luyện tập. */
        _removed: function (m) {
            if (m === this.boss) { this._abort(); return; }
            if (this.state !== 7 || this._left() > 0) return;
            var self = this, dlg = this.dlg, ov = this.ov;
            this.say('TUT_END');
            // bài skill bị bỏ ngang (item hạ hết quái trước khi dùng skill): mở lại vẽ, khỏi kẹt
            if (this.checkUse) { this.checkUse = false; this._pointer(-1); this.L.noDraw = false; }
            if (ov && dlg) {
                ov.runAction(cc.sequence(cc.delayTime(6), cc.callFunc(function () {
                    dlg.runAction(cc.sequence(cc.moveBy(0.5, 0, self.L.hy * 2), cc.callFunc(function () {
                        if (self.ov === ov) self.ov = null;
                        ov.removeFromParent(true);
                    })));
                })));
            }
            for (var i = 0; i < 4; i++) this.b._stopRoutines(i, true);    // RemoveAllSkill
            this._setupTraining();
        },
        _setupTraining: function () {
            this.state = 8;
            this.tc = 0;
            this._lesson([V], 0.25, 2.5, this._ty(), false);
            this._lesson([H], 0.65, 2.8, this._ty(), false);
        },
        _training: function () {
            var tc = this.tc++;
            if (tc === 0) this._lesson([H, H, H], 0.2, 2.5, this._ty(), false, 13);
            else if (tc === 1) {
                this._lesson([H, H, V], 0.2, 2.5, this._ty(), false, 13);
                this._lesson([V, H], 0.8, 2.7, this._ty(), false, 10);
            } else if (tc === 2) this._lesson([V, H, H, U, U], 0.8, 1.0, this._ty(), false, 10);
            else this._end();
        },
        /** EndTutorial + TurnFromTutorialToStartLevel. */
        _end: function () {
            var b = this.b;
            this.state = 9;
            this.L.noDraw = false;
            this.checkUse = false;
            if (this.boss && this.boss.st !== 'gone') this.bossTo = { x: this.boss.x, y: b.rng() < 0.5 ? -3 : -4 };
            for (var i = 0; i < 4; i++) {
                var mb = b.member(i);
                if (!mb || !(mb.block > 0)) continue;
                mb.block = 0;
                if (!mb.passive && mb.cdMax > 0) { mb.cd = Math.max(0.01, Math.round(mb.cdMax * mb.icd / 100)); mb.ready = false; }
            }
            b.wait = 6;
            // hết tutorial: giờ mới hiện banner (anh chốt 09/10 — đang tutorial thì không có banner)
            if (this.L.tutorialDone) this.L.tutorialDone();
        },
        /** Boss bị bắt / mất giữa chừng (vd. item Meteor): bỏ dở bài, gỡ lớp, vào wave luôn. */
        _abort: function () {
            this.boss = null;
            this._pointer(-1);
            if (this.ov) { this.ov.removeFromParent(true); this.ov = null; }
            this._end();
        }
    };
    return D;
})();
