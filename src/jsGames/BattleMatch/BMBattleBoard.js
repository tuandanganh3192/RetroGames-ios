// FILE: src/jsGames/BattleMatch/BMBattleBoard.js
/**
 * BMBattleBoard — phần bàn cờ của màn trận: MatchTableManager / MatchBlockManager / BlockCC* (phần hình) của Battle Match 3
 * (decompiled/_global/*.c), vẽ theo sự kiện của BMMatch (logic ở BMBoard). Dựng trong node lowerPanel/MatchTable của MatchScene.
 *
 * Bàn (MatchTableManager.Init RVA 0x38375C): blockSample là block (0, 0), 34 block còn lại nhân bản dưới cùng cha
 * (TableObject); blockPos[r][c] = mẫu + (c, r) x blockDis 1,5 m, mẫu đặt lại x = -blockDis x (maxCol - 1) / 2 = -450 px
 * (y giữ -878,3 thế giới) -> trong TableObject (gốc ở lowerPanel (0, -787,3)): (-450 + 150 c, -91 + 150 r). Hàng 0 dưới.
 * Block theo id của BMBoard (35 block, id 0 = mẫu), giữ trạng thái hình riêng: màu đang vẽ, bomb, CC.
 *
 * Hình một block (MatchBlockManager):
 *   SetElement (0x376508) -> blockDeco = "blockDeco" + hệ (tk2d SetSprite: tên không có trong bộ — hệ Normal 0 — thì GIỮ
 *     hình cũ, như gốc), ResetBlockColor (0x376660): nền block + que nối = blockColor[hệ], highlight = blockColor alpha x 0,4,
 *     deco trắng nếu hệ còn dùng được (eleAvailability) không thì alpha 0,3. OnStartTurn (0x376C9C) chỉ đặt lại alpha deco.
 *   SetSpecialBlock (0x376FB8): deco "bomb" + hệ, bombRangeText hiện số range, sfx_catch.
 *   TriggerSpecialBlock (0x3771B4, state 1 không Heal -> 2): specialBlockFlashEffect con của sprite nền ở (0, 0, -0,3),
 *     sfx_catch. ExplodeSpecialBlock (0x3773D8): deco về "blockDeco" + hệ, tắt số, skill_bubble_hit,
 *     SkillBtnRecoverEffect ở sprite nền - (0, 0, 0,3), thu hiệu ứng nháy.
 *   SendPowerToTeamMemberEffect (0x377760): tắt sáng + que nối; ô thường -> DOScale(0, 0, 1) 0,25 s (bomb mới / bomb giữ
 *     lại thì không); matchBlockFlashEffect ở sprite - (0, 0, 0,3); Heal: matchBlockProjEffect DOMove 0,6 s tới chữ HP
 *     của đội; hệ khác: mỗi member cùng hệ, stunCount < 1 một matchBlockProjEffect DOMove 0,6 s tới sprite quái của nó.
 *   SummonBlock (0x377FE0): sprite nền scale 1, Init, sprite nền alpha 0 (chỉ NỀN — deco là sprite con riêng, vẫn hiện),
 *     đặt ở ô + (0, 2 x blockDis), DOMoveY 0,25 s, DOFade(1) 0,15 s.
 * CC lên block (BlockCC*): hình là prefab con của block (ObjectPool.Spawn(prefab, block, cục bộ)):
 *   Blackout BlockBlackout (0, 0, -1); hết lượt / bị match: behitEffect hệ của địch đã gắn (unblackEffectSample =
 *     projectileSampleData.behitEffect) ở block - (0, 0, 2). Freeze BlockIce (0, 0, -1,1); bị match: iceBreak ở block -
 *     (0, 0, 2). Stone BlockStone (0, 0, -1); vỡ (ô kề bị phá): groundBehit + SFX_EarthMagic_02 (elementProjectileDatas[7])
 *     ở block - (0, 0, 2). Stun StunEffect (0, 0, -1,2); nhảy ô: PlaySFX(stunSoundFX = behitSound hệ địch, volume 0,5).
 *     Init (block mới sinh) chỉ OnExit: thu hình, không hiệu ứng.
 * Bàn (MatchTableManager): Swap (Iterator0 0x38E3F0) DOMove 0,1 s hai block, xét match, trả ô thì skill_tie + DOMove về,
 *   còn lại sfx_rightGes; SummonNewBlocks (0x387F2C) DOMoveY 0,3 s; ActivateConnectedBlocks skill_bubble_hit mỗi nhóm;
 *   ExplodeInOneDirection (0x38D218) mỗi ô sơn matchBlockFlashEffect + SetElement, gặp bomb thì Trigger; UnderAttackEffect
 *   (0x37B5E8) redCover bật + TableObject DOPunchPosition((0,5, 0,5) m, 0,6 s, 10, 1) -> xong tắt redCover, trả vị trí;
 *   SufferTable(false) (0x38A1AC): mọi block DOMove tới chữ sufferText 0,3 s, 0,7 s sau DOMove về ô mới 0,3 s; hết nước
 *   (CheckTableHasPossibleMove 0x385AA8) bật blackCover + sufferText (+ inviCover), 1,0 s sau tắt (m__1).
 *   Mũi tên gợi ý (SetupSuggestion 0x38C354): đặt ở blockPos ô kéo, transform.up = (cột đích - cột, hàng đích - hàng);
 *   SlideArrowBehavior (Update 0x3C4F08): mỗi 0,3 s đảo màu hai mũi tên colors[flag] / colors[1 - flag] (alpha 0,953 /
 *   0,4588). MatchState2..5: blackCover tắt đầu lượt nếu có nước, bật khi sang State6/7; mũi tên bật khi hết suggestCountdown.
 * Chạm (MatchBlockManager.OnTouchStart 0x378334 / OnTouchEnd 0x378548): nhấn ghi điểm đầu; nhả: bình phương quãng >=
 *   uiItemClickThreshold (0,02 x cao màn)² là vuốt — trục trội (|dx| <= |dy| -> hàng ± 1, dy > 0 = lên), ô đích ngoài bàn
 *   thì thôi; không thì chạm: chạm lại block đang chọn = bỏ chọn; chưa chọn hoặc block chọn không kề = chọn block này
 *   (highlight); kề = Swap(block này, block đang chọn). Swap bỏ chọn + tắt highlight hai block.
 *
 * Lỗi gốc đã sửa: đá vỡ (BlockCCStone.OnExit) trả element = originalEle mà không vẽ lại — ô đá bị bom sơn màu khác trước
 * khi vỡ thì hình mang màu sơn, logic mang màu cũ. Ở đây vỡ đá là vẽ lại theo màu thật của block.
 */
var BMBattleBoard = (function () {
    var ROWS = 5, COLS = 7, DIS = 150, X0 = -450, Y0 = -91;
    // reskin bắt thú (mockup bm_m_battle, đo trên 900 ngang neo đáy màn): lưới sít hơn - bước cột 147, bước hàng 140, hàng
    // đáy tâm y -855 (gốc -878), cột tâm -441..441; ô to x1,12 (tools/bm_rs.py BIGGER_S). Chạm theo hộp từng block nên
    // không phụ thuộc bước lưới.
    var DIS_X = 147, DIS_Y = 140;
    X0 = -441; Y0 = -67.7;
    var HEAL = 9, NONE = 10;
    var BLOCK_Z = -7.1;                 // z thế giới sprite nền block: lowerPanel -6,9 + blockSample -0,2
    var DOCK_Z = -6.8;
    // thứ tự vẽ block theo ô logic khi hiện que nối (_zByCell): 160 + hàng x 7 + cột, dưới mũi tên gợi ý (z -0,3 -> 300)
    var LINK_Z0 = 160;                  // lowerPanelBg (dock) che vùng bàn: emitter xếp sau nó thì không thấy
    var ARROW_COL = ['#06f5fff3', '#06f5ff75'];   // SlideArrowBehavior.colors (MatchScene): alpha 0,953 / 0,4588
    var ARROW_DUR = 0.3;
    var NUDGE = 16, NUDGE_T = 0.38;     // fb0911: mũi tên vàng nhún 16 px về ô đích, 0,38 s mỗi chiều
    var CC_FX = { blackout: ['BlockBlackout', 1000], freeze: ['BlockIce', 1100], stone: ['BlockStone', 1000],
                  stun: ['StunEffect', 1200] };

    function hex(c) { return BMArt.hex(c); }
    // reskin: ô màu vẽ sẵn theo hệ (P._bgSprite); màu que nối / highlight đo trên mặt ô mockup (lửa / nước / cỏ / tim)
    var TILE_BG = 'OfficialBackgroundCollection2/blockBg', BASE_BG = 'OfficialBackgroundCollection2/block_blackground';
    var RESKIN_COLOR = { 1: '#fc4522ff', 2: '#00b8fbff', 4: '#58cc28ff', 9: '#fd7dbfff' };
    // đợt 2 (anh 06/11 "quả cầu trên bàn quá to", PLAN B2): ô bomb (khung bomb1..9 = quả cầu kín khung) cạnh lớn BOMB_PX
    // (~0,92 ô 128,6) thay ss 1,4 của deco (cầu 171 px thò 21 px mỗi phía, đè / bị đè bởi ô cạnh theo _zByCell)
    var BOMB_PX = 118, BOMB_RE = /\/bomb\d+$/;
    function blockColor(e) { return RESKIN_COLOR[e] || BMData.design.blockColor[e]; }
    function tintRGBA(n, c) {
        var v = typeof c === 'string' ? hex(c) : c;
        if (!n || !v) return;
        n.setColor(cc.color(v[0], v[1], v[2]));
        n.setOpacity(v[3]);
    }

    function Board(host, table) {
        this.host = host;
        this.tw = host.tw;
        this.table = table;
        this.obj = BMLayout.find(table, 'TableObject');
        this.black = BMLayout.find(table, 'blackCover');
        this.suffer = BMLayout.find(table, 'sufferText');
        this.red = BMLayout.find(table, 'redCover');
        this.invi = BMLayout.find(table, 'invisibleCover');
        this.arrow = BMLayout.find(this.obj, 'suggestArrow');
        var sa = BMLayout.find(this.arrow, 'SlideArrowRight');
        this.arrows = [BMLayout.find(sa, 'Sprite0'), BMLayout.find(sa, 'Sprite0 (1)')];
        // fb0911 (anh 09/11 "gợi ý swap 2 mũi tên xanh xấu"): bản reskin tắt chevron thứ hai (layout off) -> MỘT mũi tên
        // vàng nhún về phía ô đích + khung sáng ô kéo thở, không đổi màu chevron
        this._nudge = !!(this.arrows[1] && this.arrows[1]._def && this.arrows[1]._def.off);
        if (this._nudge) this._nudgeStart(sa, BMLayout.find(this.arrow, 'Sprite9'));
        this._ac = ARROW_DUR;           // SlideArrowBehavior.Start: countdown = duration
        this._af = 0;
        this.focus = null;              // curForcusBlock (id)
        this.press = null;
        this.objPos = [this.obj.getPositionX(), this.obj.getPositionY()];   // originalTablePos
        this.views = [];
        this._build();
    }
    var P = Board.prototype;

    /** blockPos[r][c] trong TableObject. */
    P.cellPos = function (r, c) { return { x: X0 + DIS_X * c, y: Y0 + DIS_Y * r }; };

    P._build = function () {
        var m = this.host.match, blocks = m.board.blocks, sample = BMLayout.find(this.obj, 'blockSample');
        var def = BMLayout.def('MatchScene', 'lowerPanel/MatchTable/TableObject/blockSample');
        // BoxCollider của blockSample (136 x 130 quanh gốc)
        this.box = (def && def.box) || [0, 0, 136, 130];
        for (var i = 0; i < blocks.length; i++) {
            var b = blocks[i], node = i === 0 && sample ? sample : BMLayout.build(def);
            if (node !== sample) this.obj.addChild(node, BMLayout.zOrder(def));
            node.setVisible(true);
            var blk = BMLayout.find(node, 'block');
            var v = {
                id: b.id, node: node, blk: blk, bg: blk ? blk._vis : null, deco: BMLayout.find(blk, 'blockDeco'),
                range: BMLayout.find(blk, 'bombRangeText'), hl: BMLayout.find(node, 'highlight'),
                rc: BMLayout.find(node, 'rightConnect'), uc: BMLayout.find(node, 'upConnect'),
                ele: -1, decoName: null, bgName: BASE_BG, state: 0, flash: null, cc: {}, blackEle: null, blackPend: null
            };
            v.decoName = v.deco && v.deco._def ? v.deco._def.sp : null;
            this.views.push(v);
            // MatchBlockManager.Init lúc dựng bàn
            this._init(v, b.ele === NONE ? this._visEle(b) : b.ele);
            var p = this.cellPos(b.r, b.c);
            node.setPosition(p.x, p.y);
        }
        this.arrow.setVisible(false);
    };
    /** Màu đang vẽ của block (đá giữ màu gốc, ô đã xoá giữ hình cũ). */
    P._visEle = function (b) {
        if (b.ele >= 0 && b.ele !== NONE) return b.ele;
        for (var i = 0; i < b.ccList.length; i++) if (b.ccList[i].active && b.ccList[i].kind === 'stone') return b.ccList[i].orig;
        var v = this.views[b.id];
        return v ? v.ele : 0;
    };
    P.view = function (id) { return this.views[id] || null; };
    P.viewAt = function (r, c) { return this.views[this.host.match.board.cells[r][c].id]; };

    // ------------------------------------------------------------------ hình một block
    /** SetElement + ResetBlockColor. */
    P._setEle = function (v, ele) {
        v.ele = ele;
        this._decoSprite(v, 'blockDeco' + ele);
        this._color(v);
    };
    P._decoSprite = function (v, short) {
        var name = 'OfficialBackgroundCollection2/' + short;
        if (!v.deco || !BMArt.has(name) || v.decoName === name) return;       // tk2d SetSprite tên lạ: giữ hình cũ
        var ss = v.deco._def && v.deco._def.ss, op = v.deco._vis ? v.deco._vis.getOpacity() : 255;
        if (BOMB_RE.test(name)) {
            var z = BMArt.size(name), m = Math.max(z.w, z.h);
            if (m > 0) ss = [BOMB_PX / m, BOMB_PX / m];
        }
        if (v.deco._vis) v.deco._vis.removeFromParent(true);
        var s = BMArt.sprite(name, ss);
        s.setOpacity(op);
        v.deco.addChild(s, 0);
        v.deco._vis = s;
        v.decoName = name;
    };
    P._color = function (v) {
        var c = blockColor(v.ele), rgba = c ? hex(c) : null;
        this._decoAlpha(v);
        if (!rgba) return;
        if (v.bg && this._bgSprite(v)) tintRGBA(v.bg, [255, 255, 255, rgba[3]]);
        else if (v.bg) tintRGBA(v.bg, rgba);
        if (v.rc && v.rc._vis) tintRGBA(v.rc._vis, rgba);
        if (v.uc && v.uc._vis) tintRGBA(v.uc._vis, rgba);
        if (v.hl && v.hl._vis) tintRGBA(v.hl._vis, [rgba[0], rgba[1], rgba[2], Math.round(rgba[3] * 0.4)]);
    };
    /**
     * reskin (mockup bm_m_battle): ô kiểu đá quý vát cạnh, mặt vát sáng hơn màu nền — nhân màu lên một đế xám không ra được,
     * nên mỗi hệ có ô vẽ sẵn màu (Codex, khung blockBg<hệ> của tools/bm_rs.py EXTRA), nhuộm trắng. Hệ không có khung
     * riêng thì vẫn nhuộm blockColor lên đế xám như gốc. Thay sprite (không setSpriteFrame: JSB mất blend), giữ opacity.
     */
    P._bgSprite = function (v) {
        var name = TILE_BG + v.ele;
        if (!v.blk || !BMArt.has(name)) {
            if (v.bgName && v.bgName !== BASE_BG) this._swapBg(v, BASE_BG);
            return false;
        }
        if (v.bgName !== name) this._swapBg(v, name);
        return true;
    };
    P._swapBg = function (v, name) {
        var old = v.bg, op = old ? old.getOpacity() : 255, d = v.blk._def || {};
        if (old) { this.tw.kill(old, 'fade'); old.removeFromParent(true); }
        var s = BMArt.sprite(name, d.ss);
        s.setOpacity(op);
        v.blk.addChild(s, 0);
        BMLayout.restamp(s);
        v.blk._vis = s;
        v.bg = s;
        v.bgName = name;
    };
    /** deco trắng nếu hệ còn dùng được (eleAvailability: Heal / None luôn được), không thì alpha 0,3. */
    P._decoAlpha = function (v) {
        if (!v.deco || !v.deco._vis) return;
        var bd = this.host.match.board, b = bd.blocks[v.id], e = b.ele >= 0 ? b.ele : v.ele;
        v.deco._vis.setOpacity(bd.isAvailable(e) ? 255 : 77);
    };
    P._hl = function (v, on) { if (v.hl) v.hl.setVisible(!!on); };
    P._links = function (v, up, right) { if (v.uc) v.uc.setVisible(!!up); if (v.rc) v.rc.setVisible(!!right); };
    /** MatchBlockManager.Init: SetElement, tắt sáng / que nối / số bomb, state 0, thu hiệu ứng nháy bomb. */
    P._init = function (v, ele) {
        this._setEle(v, ele);
        this._hl(v, false);
        this._links(v, false, false);
        if (v.range) v.range.setVisible(false);
        v.state = 0;
        if (v.flash) { v.flash.stop(); v.flash = null; }
    };
    /** Sprite nền block -> toạ độ stage (hiệu ứng đặt ở thế giới). */
    P.stagePos = function (v) { return BMBattleFx.toStage(v.blk || v.node, 0, 0); };
    P._fx = function (name, v, dz) {
        var p = this.stagePos(v), zw = BLOCK_Z + dz;
        return BMBattleFx.play(name, this.host.fxLayer(zw), p.x, p.y, { zw: zw, bg: DOCK_Z });
    };
    P._special = function (v, range, ele) {
        v.state = 1;
        this._decoSprite(v, 'bomb' + ele);
        if (v.range) { v.range.setVisible(true); BMLayout.setText(v.range, String(range)); }
        BMBattleFx.sound('sfx_catch');
    };
    P._trigger = function (v, ele) {
        if (v.state !== 1 || ele === HEAL) return;
        v.state = 2;
        if (v.flash) v.flash.stop();
        v.flash = BMBattleFx.play(BMFxRef.ldd.specialBlockFlashEffect, v.blk, 0, 0, { z: 300, zw: BLOCK_Z - 0.3, bg: DOCK_Z });
        BMBattleFx.sound('sfx_catch');
    };

    // ------------------------------------------------------------------ sự kiện
    P.onEvent = function (e) {
        var f = this['_on_' + e.t];
        if (f) f.call(this, e);
    };
    P._on_state = function (e) {
        if (e.state === 1 || e.state === 3) this._show(this.invi, true);
        // MatchState5 -> State6 / State7: blackCover bật (che bàn lúc đánh)
        if (e.prev === 5 && (e.state === 6 || e.state === 7)) this._show(this.black, true);
    };
    P._show = function (n, on) { if (n) n.setVisible(!!on); };
    /** Cover chặn chạm của bàn đang bật (blackCover / invisibleCover có BoxCollider). */
    P.covered = function () {
        return !!((this.black && this.black.isVisible()) || (this.invi && this.invi.isVisible()));
    };
    /** blackCover bật / tắt (MatchInGameGiftManager: chờ video rương). */
    P.showBlack = function (on) { this._show(this.black, on); };
    P._on_turn = function (e) {
        // MatchTableManager.OnStartTurn: alpha deco theo hệ còn dùng được
        for (var i = 0; i < this.views.length; i++) this._decoAlpha(this.views[i]);
        // CheckTableHasPossibleMove(false) đúng -> tắt blackCover + inviCover; sai thì suffer() lo
        if (!e.suffer) { this._show(this.black, false); this._show(this.invi, false); }
        this.arrow.setVisible(false);
    };
    P._on_suffer = function (e) {
        var i, self = this, bd = this.host.match.board;
        this._show(this.black, true); this._show(this.suffer, true); this._show(this.invi, true);
        // SufferTable: nhánh dự phòng SetElement đổi màu tức thì
        for (i = 0; i < e.blocks.length; i++) {
            var s = e.blocks[i], v = this.views[s.id];
            if (s.ele !== NONE && s.ele !== v.ele) this._setEle(v, s.ele);
        }
        var sp = BMBattleFx.toStage(this.suffer, 0, 0), tgt = BMBattleFx.fromStage(this.obj, sp.x, sp.y);
        for (i = 0; i < this.views.length; i++) {
            var w = this.views[i];
            this.tw.one(w.node, BMBattleFx.move(w.node, 0.3, tgt.x, tgt.y), 'pos');
        }
        // <SufferTable>m__2 sau sufferDur x 0,7: DOMove về ô mới (sufferDur x 0,3)
        this.tw.after(0.7, function () {
            for (var k = 0; k < self.views.length; k++) {
                var x = self.views[k], b = bd.blocks[x.id], p = self.cellPos(b.r, b.c);
                self.tw.one(x.node, BMBattleFx.move(x.node, 0.3, p.x, p.y), 'pos');
            }
        });
    };
    P._on_sufferEnd = function () {
        this._show(this.black, false); this._show(this.suffer, false); this._show(this.invi, false);
    };
    /** SetupSuggestion 0x38C354 (HasPossibleMove gọi khi tìm thấy nước): mũi tên về ô kéo, hướng sang ô đích; không bật. */
    P.placeArrow = function (from, to) {
        if (!from || !to) return;
        var p = this.cellPos(from[0], from[1]);
        this.arrow.setPosition(p.x, p.y);
        // transform.up = (dx, dy): cocos quay thuận chiều kim
        this.arrow.setRotation(Math.atan2(to[1] - from[1], to[0] - from[0]) * 180 / Math.PI);
    };
    /** suggestionArrow.SetActive (tutorial: <MatchState0_Tutorial>m__0 bật mũi tên ở bước 2). */
    P.showArrow = function (on) { this.arrow.setVisible(!!on); };
    P._on_hint = function (e) {
        this.placeArrow(e.from, e.to);
        this.arrow.setVisible(true);
        this._show(this.black, false); this._show(this.invi, false);
    };
    /**
     * MatchState0_Tutorial: ctor 0x3847C0 tắt mũi tên, blackCover, inviCover (state 1 bật inviCover); mũi tên nằm ở gợi ý
     * HasPossibleMove tìm lần cuối (e.hint) — bước 2 đặt vùng sáng ở đó. OnMoveBlock (match đầu / match thứ hai còn tutCount
     * 0) tắt mũi tên.
     */
    P._on_tut = function (e) {
        if (e.phase === 'start') {
            this._show(this.black, false); this._show(this.invi, false);
            if (e.hint) this.placeArrow(e.hint[0], e.hint[1]);
            this.arrow.setVisible(false);
        } else if (e.phase === 'move' || e.phase === 'more') this.arrow.setVisible(false);
    };
    P._on_swap = function (e) {
        var a = this.views[e.ids[0]], b = this.views[e.ids[1]];
        this._hl(a, false); this._hl(b, false);
        this.focus = null;
        var pa = this.cellPos(e.to[0], e.to[1]), pb = this.cellPos(e.from[0], e.from[1]);
        this.tw.one(a.node, BMBattleFx.move(a.node, e.dur, pa.x, pa.y), 'pos');
        this.tw.one(b.node, BMBattleFx.move(b.node, e.dur, pb.x, pb.y), 'pos');
    };
    P._on_swapBack = function (e) {
        var a = this.views[e.ids[0]], b = this.views[e.ids[1]];
        var pa = this.cellPos(e.from[0], e.from[1]), pb = this.cellPos(e.to[0], e.to[1]);
        this.tw.one(a.node, BMBattleFx.move(a.node, e.dur, pa.x, pa.y), 'pos');
        this.tw.one(b.node, BMBattleFx.move(b.node, e.dur, pb.x, pb.y), 'pos');
    };
    P._on_matched = function (e) {
        BMBattleFx.sound(e.back ? 'skill_tie' : 'sfx_rightGes');
        this._linkCells(e.cells);
        if (e.first) this.arrow.setVisible(false);
    };
    P._on_cascade = function (e) { this._linkCells(e.cells); };
    /** SetUpConnection / SetRightConnection: que nối + highlight theo trạng thái nối của BMBoard. */
    P._linkCells = function (cells) {
        var bd = this.host.match.board;
        this._zByCell();
        for (var i = 0; i < cells.length; i++) {
            var b = bd.cells[cells[i][0]][cells[i][1]], v = this.views[b.id];
            this._links(v, b.linkUp, b.linkRight);
            if (b.connected) this._hl(v, true);
        }
    };
    /**
     * reskin (anh 03/11 "đoạn nối giữa các ô đè lên ô"): ô to x1,12 trên lưới sít; que nối là con của block, nằm sau ô của
     * CHÍNH nó nhưng vẫn đè lên ô hàng xóm vẽ trước. Que chỉ chạy sang phải / lên trên -> xếp block theo ô logic (hàng rồi
     * cột tăng thì vẽ sau) để ô đích luôn đè lên que: que chỉ còn lộ ở khe giữa hai ô.
     */
    P._zByCell = function () {
        var cells = this.host.match.board.cells;
        for (var r = 0; r < ROWS; r++) {
            for (var c = 0; c < COLS; c++) {
                var v = this.views[cells[r][c].id], z = LINK_Z0 + r * COLS + c;
                if (v && v.node.getLocalZOrder() !== z) v.node.setLocalZOrder(z);
            }
        }
    };
    P._on_group = function (e) {
        var bd = this.host.match.board, ms = this.host.match.team.members, i, j;
        BMBattleFx.sound('skill_bubble_hit');
        var removed = {}, kept = {};
        for (i = 0; i < e.removed.length; i++) removed[e.removed[i][0] * COLS + e.removed[i][1]] = 1;
        for (i = 0; i < e.kept.length; i++) kept[e.kept[i][0] * COLS + e.kept[i][1]] = 1;
        var hp = e.heal ? this.host.hpTextPos() : null;
        for (i = 0; i < e.cells.length; i++) {
            var r = e.cells[i][0], c = e.cells[i][1], b = bd.cells[r][c], v = this.views[b.id];
            this._hl(v, false);
            this._links(v, false, false);
            if (kept[r * COLS + c]) this._trigger(v, e.ele);
            else if (removed[r * COLS + c]) {
                this.tw.kill(v.blk, 'scale');
                this.tw.one(v.blk, BMBattleFx.scale(v.blk, 0.25, 0, 0), 'scale');
            }
            this._fx(BMFxRef.ldd.matchBlockFlashEffect, v, -0.3);
            if (hp) this._proj(v, hp);
            else {
                for (j = 0; j < ms.length; j++) {
                    if (ms[j].ele === e.ele && ms[j].stun < 1) this._proj(v, this.host.memberPos(j));
                }
            }
        }
    };
    /** matchBlockProjEffect bay 0,6 s (DOMove, OutQuad) rồi thu. */
    P._proj = function (v, to) {
        var fx = this._fx(BMFxRef.ldd.matchBlockProjEffect, v, -0.3);
        if (fx) fx.moveTo(0.6, to.x, to.y, function () { fx.stop(); });
    };
    P._on_bomb = function (e) {
        var v = this.views[e.id], b = this.host.match.board.blocks[e.id];
        this._special(v, e.range, b.ele >= 0 && b.ele !== NONE ? b.ele : v.ele);
    };
    P._on_collapse = function (e) {
        for (var i = 0; i < e.moves.length; i++) {
            var mv = e.moves[i], v = this.views[mv.id], p = this.cellPos(mv.to, mv.c);
            this.tw.one(v.node, BMBattleFx.move(v.node, e.dur, null, p.y), 'pos');
        }
    };
    P._on_spawn = function (e) {
        for (var i = 0; i < e.blocks.length; i++) {
            var s = e.blocks[i], v = this.views[s.id], p = this.cellPos(s.r, s.c);
            this.tw.kill(v.blk, 'scale');
            if (v.blk) v.blk.setScale(1);
            this._init(v, s.ele);
            if (v.bg) v.bg.setOpacity(0);
            this.tw.kill(v.node, 'pos');
            v.node.setPosition(p.x, p.y + e.rise * DIS_Y);
            this.tw.one(v.node, BMBattleFx.move(v.node, e.drop, null, p.y), 'pos');
            if (v.bg) this.tw.one(v.bg, BMBattleFx.fade(v.bg, e.fade, 255), 'fade');
        }
    };
    P._on_explode = function (e) {
        var v = this.views[e.id];
        v.state = 3;
        this._decoSprite(v, 'blockDeco' + v.ele);
        if (v.range) v.range.setVisible(false);
        BMBattleFx.sound('skill_bubble_hit');
        this._fx(BMFxRef.ldd.SkillButtonRecoverEffect, v, -0.3);
        if (v.flash) { v.flash.stop(); v.flash = null; }
    };
    P._on_paint = function (e) {
        var bd = this.host.match.board, i;
        for (i = 0; i < e.painted.length; i++) {
            var v = this.views[bd.cells[e.painted[i][0]][e.painted[i][1]].id];
            this._fx(BMFxRef.ldd.matchBlockFlashEffect, v, -0.3);
            this._setEle(v, e.ele);
        }
        for (i = 0; i < e.chained.length; i++) {
            var w = this.views[bd.cells[e.chained[i][0]][e.chained[i][1]].id];
            this._trigger(w, w.ele);
        }
    };
    /** Kỹ năng địch lên block: nhớ hệ địch (unblackEffectSample của Blackout = behitEffect hệ đó). */
    P._on_skill = function (e) {
        if (e.target && e.target.id !== undefined && e.kind === 'blackout') {
            var v = this.views[e.target.id];
            if (!v.cc.blackout) v.blackPend = e.ele;
        }
    };
    P._on_cc = function (e) {
        if (e.target !== 'block') return;
        var v = this.views[e.id], k = e.kind, info = CC_FX[k];
        if (!v || !info) return;
        if (e.on) {
            if (v.cc[k]) v.cc[k].stop();
            v.cc[k] = BMBattleFx.play(info[0], v.node, 0, 0, { z: info[1], zw: BLOCK_Z - info[1] / 1000, bg: DOCK_Z });
            if (k === 'blackout') { v.blackEle = v.blackPend !== undefined && v.blackPend !== null ? v.blackPend : v.blackEle; v.blackPend = null; }
            return;
        }
        if (v.cc[k]) { v.cc[k].stop(); v.cc[k] = null; }
        var P2 = BMBattleFx.epd;
        if (k === 'blackout' && (e.why === 'turn' || e.why === 'match')) {
            this._fx(P2(v.blackEle === null ? 0 : v.blackEle).behitEffect, v, -2);
        } else if (k === 'freeze' && e.why === 'match') {
            this._fx(BMFxRef.ldd.iceBreakEffect, v, -2);
        } else if (k === 'stone' && e.why === 'break') {
            this._fx(P2(7).behitEffect, v, -2);
            BMBattleFx.sound(P2(7).behitSound);
            // lỗi gốc: không vẽ lại -> vẽ theo màu thật sau khi vỡ
            var b = this.host.match.board.blocks[v.id];
            if (b.ele >= 0 && b.ele !== NONE && b.ele !== v.ele) this._setEle(v, b.ele);
        } else if (k === 'stun' && e.why === 'jump') {
            BMBattleFx.sound(P2(3).behitSound, true, 0.5);
        }
    };
    /** UnderAttackEffect: redCover + rung TableObject. */
    P._on_teamHit = function () {
        var self = this, o = this.obj;
        this._show(this.red, true);
        var steps = BMBattleFx.punchPos(o, 50, 50, 0.6, 10, 1);
        steps.push({ call: function () {
            self._show(self.red, false);
            o.setPosition(self.objPos[0], self.objPos[1]);
        } });
        this.tw.seq(o, steps, 'punch');
    };

    /**
     * Gợi ý reskin: mũi tên (SlideArrowRight, toạ độ cha +y = hướng ô đích) nhún NUDGE px về ô đích rồi lùi, khung sáng thở
     * độ mờ; repeatForever ngoài cùng, chạy cả lúc ẩn (node ẩn không vẽ).
     */
    P._nudgeStart = function (sa, ring) {
        var y0 = sa.getPositionY();
        sa.runAction(cc.repeatForever(cc.sequence(
            cc.moveTo(NUDGE_T, sa.getPositionX(), y0 + NUDGE).easing(cc.easeSineInOut()),
            cc.moveTo(NUDGE_T, sa.getPositionX(), y0).easing(cc.easeSineInOut()))));
        var rv = ring && ring._vis;
        if (rv && rv.runAction) {
            rv.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(NUDGE_T, 150), cc.fadeTo(NUDGE_T, 255))));
        }
    };
    /** Mỗi khung: SlideArrowBehavior.Update (chỉ khi mũi tên đang bật). */
    P.update = function (dt) {
        if (this._nudge || !this.arrow.isVisible() || !BMLayout.shown(this.arrow)) return;
        this._ac -= dt;
        if (this._ac > 0) return;
        this._ac += ARROW_DUR;
        this._af = 1 - this._af;
        if (this.arrows[0] && this.arrows[0]._vis) tintRGBA(this.arrows[0]._vis, ARROW_COL[this._af]);
        if (this.arrows[1] && this.arrows[1]._vis) tintRGBA(this.arrows[1]._vis, ARROW_COL[1 - this._af]);
    };

    // ------------------------------------------------------------------ chạm
    /** Block (view) dưới điểm stage (BoxCollider của blockSample: 136 x 130 quanh gốc). */
    P.hitBlock = function (sx, sy) {
        var box = this.box;
        for (var i = 0; i < this.views.length; i++) {
            var v = this.views[i];
            if (!v.node.isVisible()) continue;
            var lp = BMBattleFx.fromStage(v.node, sx, sy);
            if (Math.abs(lp.x - box[0]) <= box[2] / 2 && Math.abs(lp.y - box[1]) <= box[3] / 2) return v;
        }
        return null;
    };
    /**
     * OnDown -> OnTouchStart: chỉ khi bàn nhận chạm — blackCover / invisibleCover (BoxCollider 1600 x 1114 trước bàn) đang
     * bật thì chạm rơi vào cover, không tới block (cả lúc chờ video rương: chỉ blackCover bật, BMMatch không biết).
     * (sx, sy) = điểm stage, (px, py) = điểm màn.
     */
    P.began = function (sx, sy, px, py) {
        this.press = null;
        if (!this.host.match.canInput() || this.covered()) return;
        var v = this.hitBlock(sx, sy);
        if (v) this.press = { id: v.id, x: px, y: py };
    };
    /** OnRelease -> OnTouchEnd. (px, py) điểm màn (điểm cocos), th = ngưỡng (điểm). */
    P.ended = function (px, py, th, cancel) {
        var p = this.press;
        this.press = null;
        if (!p || cancel) return;
        var m = this.host.match, b = m.board.blocks[p.id], dx = px - p.x, dy = py - p.y;
        if (dx * dx + dy * dy >= th * th) {
            var r = b.r, c = b.c;
            if (Math.abs(dx) <= Math.abs(dy)) r += dy > 0 ? 1 : -1;
            else c += dx > 0 ? 1 : -1;
            if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
            m.input(b.r, b.c, r, c);
            return;
        }
        var cur = this.focus === null ? null : m.board.blocks[this.focus];
        if (this.focus === p.id) {
            this.focus = null;
            this._hl(this.views[p.id], false);
            return;
        }
        if (cur && Math.abs(cur.r - b.r) + Math.abs(cur.c - b.c) === 1) {
            m.input(b.r, b.c, cur.r, cur.c);
            return;
        }
        if (cur) this._hl(this.views[cur.id], false);
        this._hl(this.views[p.id], true);
        this.focus = p.id;
    };

    Board.ROWS = ROWS; Board.COLS = COLS; Board.DIS = DIS; Board.X0 = X0; Board.Y0 = Y0;
    Board.DIS_X = DIS_X; Board.DIS_Y = DIS_Y; Board.blockColor = blockColor;
    return Board;
})();
