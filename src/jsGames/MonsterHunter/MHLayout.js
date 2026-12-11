// FILE: src/jsGames/MonsterHunter/MHLayout.js
/**
 * MHLayout — dựng node cocos từ bố cục scene/prefab gốc (MHLayoutData, sinh bởi tools/mh_layout.py) và bắt chạm.
 *
 * Mỗi node gốc thành một cc.Node rỗng (contentSize 0, nên toạ độ con tính từ chính node, như Transform Unity):
 *   p (px) -> setPosition, s -> scale, r -> setRotation(-r) (Unity quay ngược chiều kim), off -> ẩn,
 *   roff (MeshRenderer tắt) -> dựng hình nhưng ẩn, con vẫn hiện,
 *   z (Unity: z nhỏ hơn = gần camera = vẽ sau) -> localZOrder = -z x 1000, bằng nhau thì theo thứ tự cây;
 *   o -> localZOrder do tools/mh_zorder.py tính lại (con của anh em phải đan nhau theo z THẾ GIỚI như Unity);
 *   grp -> cc.NodeGrid (render queue riêng) + globalZOrder = -z thế giới x 1000 cho mọi hình trong cây con, vì
 *          xếp lại anh em không đủ (khung tên đảo: viền sau < icon đảo < mặt trước). Node thêm lúc chạy vào cây
 *          trong nhóm phải gọi MHLayout.restamp(node) (setSprite đã gọi), chữ MHArt.text tự giữ khi đổi chữ.
 * Thành phần hình gắn làm con z 0: sp (sprite), sl (9-slice), rd (tô vòng), tx (chữ TMP), tm (chữ tk2d).
 * Neo camera (tk2dCameraAnchor, ca) đặt lại vị trí theo mép màn THẬT: x ±hx, y ±hy (nửa ngang / nửa cao stage px;
 * hx = 540 trừ khi camera gốc của scene FitHeight — xem stage()).
 * Node có ._def (định nghĩa gốc), ._vis (hình), ._txt (chữ), ._btn (tên hàm onClick gốc), ._hit (BoxCollider).
 * Hiệu ứng gốc theo thành phần: bnc (BouncingEffect) / flt (FloatingUpDownEffect) tự chạy lúc dựng, trừ nút
 * code gốc bật/tắt (BOUNCE_BY_CODE: gọi MHLayout.bounce(node, bật)) và tay chỉ tutorial.
 *
 * Chạm: Input gắn MỘT listener cho cả màn. Nút đăng ký theo "tầng" (scope): popup mở là đẩy tầng mới lên và
 * chỉ tầng trên cùng nhận chạm (popup chặn chạm phía dưới như tk2dUI gốc). Chạm không trúng nút nào thì
 * chuyển cho drag handler của tầng (nét vẽ trong trận, cuộn danh sách).
 */
/**
 * MH_FX — MỘT bảng hằng (giây / tỉ lệ / px gốc) cho hoạt cảnh "wow" của sảnh + popup (anh 05/11/2026: "khi vào sảnh,
 * hoặc mở popup đều chưa có hiệu ứng, action khiến user wow và thích thú"). Chỉ THÊM chuyển động:
 *  - hoạt cảnh vào kết thúc ĐÚNG toạ độ / tỉ lệ / độ mờ cũ (hàm đọc trị gốc TRƯỚC khi dời);
 *  - không bao giờ ẩn node bằng setVisible (node chứa tween gốc ẩn là kêu sfx_click — OnDisable): món chưa tới lượt nằm ở
 *    tỉ lệ ~0; món bấm được không trễ quá tapMax (cho chạm gần như ngay);
 *  - nhấn nút đang bung / thở: tween nhấn gốc thắng (dừng bung / thở, đặt tỉ lệ gốc), nhả xong thì thở lại;
 *  - repeatForever luôn là action NGOÀI CÙNG; trễ rồi lặp = sequence(delayTime, callFunc(runAction(repeatForever)));
 *  - mảnh sáng lấy trong atlas có sẵn (fx/star sao 4 cánh, fx/CFXM2_T_GlowSoft quầng mềm, OfficialSpriteCollection2/
 *    mc_hrays quầng tia Codex của màn nở trứng), cộng sáng; không vẽ bằng code.
 */
var MH_FX = {
    // POPUP mở: lớp tối mờ dần vào; KHỐI (contentObject gốc, popup không có thì 'frame' / 'frame (1)') = khung + tiêu đề +
    // nội dung + nút, bung x boxFrom -> x boxOver (boxT1, OutQuad) -> gốc (boxT2, SineOut)
    dimT: 0.15, boxFrom: 0.55, boxOver: 1.04, boxT1: 0.13, boxT2: 0.10,
    // nội dung chính hiện so le sau khối: từ body0, bước step; món bấm được không trễ quá tapMax
    body0: 0.12, step: 0.06, tapMax: 0.28,
    // POPUP đóng: khối rút về x outTo + mờ trong outT rồi gỡ (tầng chạm của popup gỡ ngay lúc bấm đóng)
    outT: 0.12, outTo: 0.85,
    // bung một món: x popFrom -> x popOver (popT1) -> gốc (popT2)
    popFrom: 0.6, popOver: 1.08, popT1: 0.13, popT2: 0.10,
    // nút chính thở gốc <-> x breathe, chu kỳ breatheT (bắt đầu sau khi bung xong); món to (bảng tên khu, nút Boost) thở
    // nhẹ hơn breatheSoft, chu kỳ breatheSoftT
    breathe: 1.05, breatheT: 1.4, breatheSoft: 1.03, breatheSoftT: 1.6,
    // số đếm lên (easeOut bậc hai) trong countT; chữ MHArt.text dựng lại nhãn mỗi lần đổi nên chỉ ghi mỗi countHz giây
    countT: 0.6, countHz: 0.05,
    // lấp lánh: sao 4 cánh cộng sáng, nở 0,2 -> 1 + hiện (twIn) rồi tắt (twOut), nghỉ twRest (mỗi hạt lệch nhịp)
    twSp: 'fx/star', twCol: '#ffe7a8ff', twIn: 0.35, twOut: 0.45, twRest: 0.9,
    glowSp: 'fx/CFXM2_T_GlowSoft', raysSp: 'OfficialSpriteCollection2/mc_hrays',
    // chùm hạt bung một lần: hạt bay ra bán kính r trong burstT rồi tan
    burstT: 0.32, burstFade: 0.4,
    // SẢNH vào (mỗi lần dựng sảnh; popup che lúc vào thì chạy khi popup cuối đóng): thanh tab trồi từ -navRise (navT), nút tab
    // bung so le navStep từ navIcon; thanh gem / tim trượt từ phải walletDx (walletT) lúc walletIn, gem đếm 0 -> số;
    // nút về menu bung lúc backIn
    navRise: 260, navT: 0.34, navIcon: 0.10, navStep: 0.05,
    walletIn: 0.06, walletDx: 420, walletT: 0.36, backIn: 0.04,
    // tab BATTLE: cụm đảo khu rơi từ +islandDrop (islandT, BackOut) + bung; bảng tên khu bung lúc titleIn + loé + lấp lánh;
    // đảo phụ bung so le isleStep từ isle0 (đều < tapMax); đảo lơ lửng ±bobDy chu kỳ bobT lệch pha
    islandDrop: 260, islandT: 0.5, titleIn: 0.3, isle0: 0.08, isleStep: 0.05, bobDy: 7, bobT: 3.2,
    // hạt sáng trôi chậm trên trời tab BATTLE: [x, y (px tab), cỡ, trễ]; trôi lên driftRise trong driftT rồi nghỉ driftRest
    drift: [[-380, 640, 34, 0.8], [400, 520, 28, 1.9], [-160, 260, 24, 2.7], [300, 120, 30, 3.6], [-420, -80, 26, 4.4],
            [120, 760, 22, 5.2]],
    driftRise: 70, driftT: 3.6, driftRest: 1.4,
    // đổi tab: món của tab bung so le (tabStep) từ tab0 trong lúc trang trượt tới
    tab0: 0.06, tabStep: 0.05,
    // thanh tiến độ (tab BREED, 06/11): ruột chạy 0 -> số hiện tại trong barT lúc vào tab
    barT: 0.75
};
var MHLayout = (function () {
    /**
     * tk2dCamera gốc từng scene: resolutionOverride theo tỉ lệ [tử, mẫu] (tk2dCameraResolutionOverride.Match:
     * |cao / rộng x tử - mẫu| < 0,05) -> FitHeight (đủ 1920 px gốc chiều cao, ngang dư ra hai bên), còn lại Wildcard
     * FitWidth (ngang 1080). Điện thoại (cao / rộng >= 1,7) không khớp tỉ lệ nào nên luôn FitWidth; máy 16:10, 3:4...
     * mới FitHeight. Thứ tự giữ như mảng gốc (khớp cái đầu tiên).
     */
    var FIT_H = {
        LoadingScene: [[3, 4], [10, 16], [10, 17], [2, 3], [1, 1]],
        StartScene: [[3, 4], [1, 1], [10, 16], [10, 17]],
        PlayScene: [[3, 4], [10, 16], [10, 17], [2, 3]],
        TutorialScene: [[3, 4], [10, 16]],
        TournamentScene: [[3, 4], [10, 16], [10, 17], [2, 3]],
        MiningScene: [[3, 4], [10, 16], [10, 17], [2, 3]],
        SurvivalScene: [[3, 4], [10, 16], [10, 17], [2, 3]]
    };
    // stage dựng gần nhất: scene, nửa ngang (neo camera / cover mặc định theo nó khi người gọi không truyền hx)
    var curScene = 'LoadingScene', HX = 540;
    // vùng an toàn mép trên (tai thỏ / Dynamic Island, px gốc của stage): chỉ iOS dọc > 0 (GameUtils.safeTopDesign của portal,
    // đơn vị cc.winSize, chia K); Android / portal cũ chưa có hàm = 0 -> neo trên (ca 6-8) + item layout neo T y như cũ
    var ST = 0;
    function safeTopOf(K) {
        var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        return st > 0 && K > 0 ? st / K : 0;
    }
    function fitHeight(scene) {
        var fs = cc.view.getFrameSize(), list = FIT_H[scene] || [];
        if (!fs || !(fs.width > 0)) return false;
        for (var i = 0; i < list.length; i++) if (Math.abs(fs.height / fs.width * list[i][0] - list[i][1]) < 0.05) return true;
        return false;
    }

    function zOrder(def) { return def.o !== undefined ? def.o : Math.round(-(def.z || 0) * 1000); }

    // ------------------------------------------------------------------ nhóm globalZ (def.grp)
    function stampVis(v, gz) {
        v.setGlobalZOrder(gz);
        if (v._spec) v._gz = gz;
        var ch = v.getChildren();
        for (var i = 0; i < ch.length; i++) if (!ch[i]._def) stampVis(ch[i], gz);
    }
    /** wz = z thế giới của node n tính từ gốc nhóm. */
    function stamp(n, wz) {
        n._gzw = wz;
        var ch = n.getChildren(), gz = -wz * 1000;
        for (var i = 0; i < ch.length; i++) {
            if (ch[i]._def) stamp(ch[i], wz + (ch[i]._def.z || 0));
            else stampVis(ch[i], gz);
        }
    }
    /**
     * Node vừa thêm lúc chạy (hình, cây dựng từ def, hiệu ứng): cha nằm trong nhóm globalZ thì đặt theo cha.
     * dz = lệch z thêm (vd -2 khi đang kéo icon lên trước như OnBeginDrag gốc), bỏ trống = về đúng chỗ.
     */
    function restamp(node, dz) {
        var p = node && node.getParent();
        if (!p || p._gzw === undefined) return;
        if (node._def) stamp(node, p._gzw + (node._def.z || 0) + (dz || 0));
        else stampVis(node, -(p._gzw + (dz || 0)) * 1000);
    }

    // ------------------------------------------------------------------ hiệu ứng gốc theo thành phần
    var FX_TAG = 7301;
    // BouncingEffect do code gốc bật/tắt (IsEnabled / enabled): nút LEVEL UP / EVOLVE (MonsterInfo.SetButtons), icon
    // skill trong trận (MemberObjectManager), nút USE của popup item (ItemInUseItemPopup: còn item mới nảy) — không tự
    // chạy, code gọi bounce(node, bật)
    var BOUNCE_BY_CODE = { skillIcon: 1, EvolveBtnWrapper: 1, LevelUpBtnWrapper: 1, useBtnActive: 1 };
    /**
     * BouncingEffect: nghỉ delay -> nén compress (y 1 -> minY, x 1 -> maxX) -> bật compress + jump (y minY -> maxY
     * tuyến tính, x về 1 trong khoảng compress đầu) -> rơi jump (y maxY -> 1) -> nghỉ lại. on false = Reset (dừng,
     * trả tỉ lệ gốc). p = [compress, jump, delay, minY, maxY, maxX], mặc định node._def.bnc.
     */
    function bounce(n, on, p) {
        if (!n) return;
        p = p || (n._def && n._def.bnc) || [0.1, 0.15, 3, 0.8, 1.2, 1.1];
        if (!n._bs) n._bs = [n.getScaleX(), n.getScaleY()];
        var sx = n._bs[0], sy = n._bs[1], c = p[0], j = p[1], y1 = p[3] + (p[4] - p[3]) * c / (c + j);
        n.stopActionByTag(FX_TAG);
        n.setScaleX(sx); n.setScaleY(sy);
        if (on === false) return;
        var a = cc.repeatForever(cc.sequence(cc.delayTime(p[2]), cc.scaleTo(c, sx * p[5], sy * p[3]),
                                             cc.scaleTo(c, sx, sy * y1), cc.scaleTo(j, sx, sy * p[4]), cc.scaleTo(j, sx, sy)));
        a.setTag(FX_TAG);
        n.runAction(a);
    }
    /** FloatingUpDownEffect: y qua lại TUYẾN TÍNH gốc + min <-> gốc + max (px), mỗi chiều duration; bắt đầu ở min. */
    function floatUD(n, on, p) {
        if (!n) return;
        p = p || (n._def && n._def.flt);
        if (!p) return;
        if (n._fy === undefined) n._fy = n.getPositionY();
        n.stopActionByTag(FX_TAG + 1);
        if (on === false) { n.setPositionY(n._fy); return; }
        n.setPositionY(n._fy + p[0]);
        var a = cc.repeatForever(cc.sequence(cc.moveBy(p[2], 0, p[1] - p[0]), cc.moveBy(p[2], 0, p[0] - p[1])));
        a.setTag(FX_TAG + 1);
        n.runAction(a);
    }

    // ------------------------------------------------------------------ nhân vật dẫn đường (reskin TWILIGHT RUINS 03/11)
    /**
     * Mặt mới vẽ liền một tấm (deco_characterboy) — gốc chỉ đổi nét mặt tĩnh (Graceful / Telling / Offer), bản mới thêm
     * sống: lớp phủ Codex dưới face (tools/mh_reskin.py GUIDE): mcBlink nhắm hai mắt 0,12 s mỗi 2,4 - 4,4 s; mcTalkMid /
     * mcTalkShut mấp máy miệng (mở - hé - khép - hé, 0,09 s mỗi nhịp) 1,2 s đầu khi hộp thoại hiện và suốt lúc TeleType
     * đang gõ (guideTalk). Mặt Offer đã khép miệng cười sẵn: không mấp máy.
     */
    var GUIDE_SP = 'OfficialSpriteCollection/deco_characterboy', TALK = [0, 1, 2, 1];
    function guideLive(face) {
        var blink = find(face, 'mcBlink'), mid = find(face, 'mcTalkMid'), shut = find(face, 'mcTalkShut');
        if (!blink || !mid || !shut) return;
        var offer = find(face, 'Offer'), g = face._guide = { t: 0, next: 1 + Math.random() * 2, talk: 1.2, on: false, ph: 0 };
        face.schedule(function (dt) {
            g.t += dt;
            if (g.t >= g.next + 0.12) { g.t = 0; g.next = 2.4 + Math.random() * 2; }
            blink.setVisible(g.t >= g.next);
            if (g.talk > 0) g.talk -= dt;
            var k = 0;
            if ((g.talk > 0 || g.on) && !(offer && offer.isVisible())) { g.ph += dt; k = TALK[Math.floor(g.ph / 0.09) % 4]; }
            else g.ph = 0;
            mid.setVisible(k === 1);
            shut.setVisible(k === 2);
        }, 0);
    }
    /** TeleType đang gõ chữ thoại thì nhân vật mấp máy miệng (face = node picFrame/face, null thì thôi). */
    function guideTalk(face, on) { if (face && face._guide) face._guide.on = !!on; }

    var PUNCH_TAG = FX_TAG + 2;
    /**
     * DOTween DOPunchScale(punch (dx, dy), dur, vibrato, elasticity): floor(vibrato x dur) đoạn (tối thiểu 2), đoạn i
     * dài tỉ lệ (i + 1), mỗi đoạn OutQuad (SetPunch ép); đích lần lượt +punch, -punch x độ mạnh còn lại, +punch..., về 0
     * — cộng vào tỉ lệ lúc bắt đầu. Punch mới lên node đang punch thì về tỉ lệ gốc trước (DOKill + set 1 như gốc).
     */
    function punchScale(n, dx, dy, dur, vib, el, cb) {
        if (!n) return;
        if (n._pb) { n.stopActionByTag(PUNCH_TAG); n.setScaleX(n._pb[0]); n.setScaleY(n._pb[1]); }
        var sx = n.getScaleX(), sy = n.getScaleY(), it = Math.max(2, Math.floor(vib * dur + 1e-4));
        var mag = Math.sqrt(dx * dx + dy * dy), dec = mag / it, st = mag, sum = it * (it + 1) / 2, acts = [], i;
        n._pb = [sx, sy];
        el = el === undefined ? 1 : el;
        for (i = 0; i < it; i++) {
            var k = 0;
            if (i < it - 1) {
                k = i === 0 ? 1 : Math.min(1, (i % 2 ? st * el : st) / mag) * (i % 2 ? -1 : 1);
                st -= dec;
            }
            acts.push(cc.scaleTo(dur * (i + 1) / sum, sx + dx * k, sy + dy * k).easing(cc.easeQuadraticActionOut()));
        }
        acts.push(cc.callFunc(function () { n._pb = null; if (cb) cb(); }));
        var a = cc.sequence(acts);
        a.setTag(PUNCH_TAG);
        n.runAction(a);
    }

    // ------------------------------------------------------------------ tk2dUITweenItem
    /**
     * tk2dUITweenItem (bản game đã sửa), def.tw = [onDownScale x, y, tweenDuration, canButtonBeHeldDown, mã uiItem?]:
     *   ButtonDown (uiItem.OnDown): về onUpScale (tỉ lệ lúc dựng = Awake) rồi Lerp tuyến tính tới onDownScale (giá trị
     *   TUYỆT ĐỐI) trong tweenDuration; ButtonUp (uiItem.OnUp lúc nhả): Lerp về onUpScale. canButtonBeHeldDown 0: không
     *   nghe OnUp, co xong tự về. uiItem nằm ở node khác (MyBasicBtn co khi chạm con buttonBg...): node đó giữ ._tws.
     *   OnDisable: noSfx = 0 ở cả 318 tween gốc -> SoundManager.PlaySFX("sfx_click"). Nút bị tắt (SetActive false của
     *   chính nó hay cha, popup Recycle, cả scene bị huỷ khi LoadScene) là kêu, mỗi nút một tiếng chồng nhau; bấm nút
     *   bình thường KHÔNG kêu (chỉ thanh tab LowerBarButtonInfos.OnClicked tự phát sfx_click). Đo 08/10 trên máy gốc:
     *   mũi tên đảo về khu đã mở (nút UNLOCK tắt) kêu, sang khu khoá không kêu; đóng ZoneInfo kêu chồng ~0,45 s sau
     *   chạm (Recycle cuối hiệu ứng đóng); START kêu chồng lúc scene sảnh bị huỷ.
     */
    var TW_TAG = FX_TAG + 3;
    // ------------------------------------------------------------------ hoạt cảnh wow (MH_FX, thêm 05/11)
    var POP_TAG = FX_TAG + 4, BR_TAG = FX_TAG + 5, BOX_TAG = FX_TAG + 6, SLIDE_TAG = FX_TAG + 7;
    function oq(a) { return a.easing(cc.easeQuadraticActionOut()); }
    /**
     * BUNG node lên đúng tỉ lệ gốc: gốc x from -> x over -> gốc (đọc scale X / Y riêng; cc.scaleTo nhận số tuyệt đối).
     * delay > 0: tới lượt mới hiện — trong lúc chờ nằm ở tỉ lệ ~0 (không setVisible: node chứa tween gốc ẩn là kêu click).
     * o = {from, over, then}. Bung lại khi đang bung: lấy tỉ lệ gốc đã ghi.
     */
    function popIn(n, delay, o) {
        if (!n) return;
        o = o || {};
        var F = MH_FX, b = n._fx0 || (n._br ? [n._br.sx, n._br.sy] : [n.getScaleX(), n.getScaleY()]);
        var f = o.from || F.popFrom, ov = o.over || F.popOver;
        n._fx0 = b;
        n.stopActionByTag(POP_TAG);
        n.stopActionByTag(BR_TAG);
        var acts = [];
        if (delay > 0) {
            n.setScale(b[0] * 0.001, b[1] * 0.001);
            acts.push(cc.delayTime(delay));
            acts.push(cc.callFunc(function () { n.setScale(b[0] * f, b[1] * f); }));
        } else n.setScale(b[0] * f, b[1] * f);
        acts.push(oq(cc.scaleTo(F.popT1, b[0] * ov, b[1] * ov)));
        acts.push(cc.scaleTo(F.popT2, b[0], b[1]).easing(cc.easeSineOut()));
        acts.push(cc.callFunc(function () { n._fx0 = null; if (o.then) o.then(); else fxResume(n); }));
        var a = cc.sequence(acts);
        a.setTag(POP_TAG);
        n.runAction(a);
    }
    /** Bung lần lượt: list[i] lúc t0 + i x step. */
    function stagger(list, t0, step, o) {
        var k = 0;
        for (var i = 0; i < list.length; i++) if (list[i]) popIn(list[i], t0 + (k++) * step, o);
    }
    /**
     * TRƯỢT node từ (gốc + dx, dy) về ĐÚNG chỗ gốc trong t s (BackOut nhẹ cuối đường, ease thay được); delay > 0 thì đứng ở
     * chỗ xuất phát tới lượt. Một action dời chỗ duy nhất trên node (moveTo trên JSB cộng dồn khi chạy chồng).
     */
    function slideIn(n, delay, dx, dy, t, o) {
        if (!n) return;
        o = o || {};
        var p = n._fxP || [n.getPositionX(), n.getPositionY()];
        n._fxP = p;
        n.stopActionByTag(SLIDE_TAG);
        n.setPosition(p[0] + dx, p[1] + dy);
        var acts = [];
        if (delay > 0) acts.push(cc.delayTime(delay));
        acts.push(cc.moveTo(t, p[0], p[1]).easing(o.ease || cc.easeBackOut()));
        acts.push(cc.callFunc(function () { n._fxP = null; if (o.then) o.then(); }));
        var a = cc.sequence(acts);
        a.setTag(SLIDE_TAG);
        n.runAction(a);
    }
    /** THỞ: tỉ lệ gốc <-> x amp, chu kỳ T (gốc đọc lúc gọi — gọi khi bung đã xong). on false = dừng, về gốc. */
    function brRun(n) {
        var b = n._br;
        if (!b) return;
        n.stopActionByTag(BR_TAG);
        n.setScale(b.sx, b.sy);
        var h = b.T / 2, a = cc.repeatForever(cc.sequence(cc.scaleTo(h, b.sx * b.a, b.sy * b.a).easing(cc.easeSineInOut()),
                                                          cc.scaleTo(h, b.sx, b.sy).easing(cc.easeSineInOut())));
        a.setTag(BR_TAG);
        n.runAction(a);
    }
    function breathe(n, on, amp, T) {
        if (!n) return;
        if (on === false) {
            if (n._br) { n.stopActionByTag(BR_TAG); n.setScale(n._br.sx, n._br.sy); }
            n._br = null;
            return;
        }
        var b0 = n._br ? [n._br.sx, n._br.sy] : (n._fx0 || [n.getScaleX(), n.getScaleY()]);
        n._br = { sx: b0[0], sy: b0[1], a: amp || MH_FX.breathe, T: T || MH_FX.breatheT };
        brRun(n);
    }
    /** Bung (trễ delay) rồi thở. */
    function popBreathe(n, delay, amp) {
        if (!n) return;
        popIn(n, delay, { then: function () { breathe(n, true, amp); } });
    }
    /** Nhấn: dừng bung / thở của node (tween nhấn gốc đặt tỉ lệ tuyệt đối) — trả tỉ lệ gốc của hoạt cảnh nếu có. */
    function fxHold(n) {
        var b = n._br ? [n._br.sx, n._br.sy] : n._fx0;
        n.stopActionByTag(POP_TAG);
        n.stopActionByTag(BR_TAG);
        n._fx0 = null;
        return b || null;
    }
    function fxResume(n) { if (n && n._br) brRun(n); }
    /** Bật lan độ mờ cho cả cây con (chỉ lúc rút popup — lúc mở không đụng độ mờ). */
    function cascade(n) {
        if (!n) return;
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
        var ch = n.getChildren();
        for (var i = 0; i < ch.length; i++) cascade(ch[i]);
    }
    /** Sprite sáng cộng màu (texture nhân sẵn alpha thì ONE, ONE — như MHBattleLayer rương quà), tô col, rộng d px. */
    function glowSprite(name, col, d) {
        var s = MHArt.sprite(name), tx = s.getTexture && s.getTexture();
        if (s.setBlendFunc) s.setBlendFunc(tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha() ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
        if (col) MHArt.tint(s, col);
        var w = MHArt.size(name).w || 64;
        s._k = (d || w) / w * s.getScaleX();
        return s;
    }
    /** Gắn hình hiệu ứng; trong nhóm globalZ (grp) thì theo z cha, dz < 0 = đưa lên trước (như kéo icon OnBeginDrag). */
    function addFx(parent, s, z, dz) { parent.addChild(s, z || 0); restamp(s, dz); return s; }
    /**
     * LẤP LÁNH tại (x, y) của parent: sao nở 0,2 -> 1 + hiện, rồi co + tắt, nghỉ (rest) rồi lặp; khởi sau delay. o = {d (px),
     * col, z, dz (nhóm globalZ), rest, sp}. Trả sprite (gỡ theo cha).
     */
    function twinkle(parent, x, y, delay, o) {
        if (!parent) return null;
        o = o || {};
        var F = MH_FX, s = glowSprite(o.sp || F.twSp, o.col || F.twCol, o.d || 40), k = s._k;
        var rest = o.rest === undefined ? F.twRest : o.rest;
        s.setPosition(x, y);
        s.setScale(k * 0.2);
        s.setOpacity(0);
        addFx(parent, s, o.z, o.dz);
        s.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            s.runAction(cc.repeatForever(cc.sequence(
                cc.spawn(cc.scaleTo(F.twIn, k), cc.fadeTo(F.twIn, 255), cc.rotateBy(F.twIn, 40)),
                cc.spawn(cc.scaleTo(F.twOut, k * 0.2), cc.fadeTo(F.twOut, 0), cc.rotateBy(F.twOut, 40)),
                cc.delayTime(rest))));
        })));
        return s;
    }
    /** Lấp lánh quanh khung chữ nhật tâm (cx, cy) cỡ w x h: n hạt ở các góc / cạnh, lệch nhịp. */
    function twinkleBox(parent, cx, cy, w, h, n, o) {
        var spots = [[-0.5, 0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0, 0.55], [-0.55, 0], [0.55, 0.1], [0.1, -0.55]];
        for (var i = 0; i < Math.min(n, spots.length); i++) {
            twinkle(parent, cx + spots[i][0] * w, cy + spots[i][1] * h, 0.15 + i * 0.37, o);
        }
    }
    /** CHÙM HẠT bung một lần quanh (x, y): n sao bay ra bán kính r lúc delay rồi tan, tự gỡ. o = {d, col, z}. */
    function sparkBurst(parent, x, y, n, r, delay, o) {
        if (!parent) return;
        o = o || {};
        var F = MH_FX;
        for (var i = 0; i < n; i++) (function (i) {
            var s = glowSprite(F.twSp, o.col || F.twCol, (o.d || 34) * (i % 2 ? 0.7 : 1)), k = s._k, a = i / n * Math.PI * 2 + 0.3;
            s.setPosition(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3);
            s.setScale(k * 0.3);
            s.setOpacity(0);
            addFx(parent, s, o.z, o.dz);
            s.runAction(cc.sequence(cc.delayTime((delay || 0) + i * 0.025),
                cc.spawn(cc.fadeTo(0.1, 255), oq(cc.scaleTo(0.12, k * 1.2)),
                         oq(cc.moveTo(F.burstT, x + Math.cos(a) * r, y + Math.sin(a) * r))),
                cc.spawn(cc.fadeTo(F.burstFade, 0), cc.scaleTo(F.burstFade, k * 0.3), cc.rotateBy(F.burstFade, 60)),
                cc.removeSelf()));
        })(i);
    }
    /** LOÉ một lần: quầng (o.sp, mặc định quầng mềm) nở 0,5 -> 1,3 cỡ d quanh (x, y) rồi tan, tự gỡ. o = {sp, col, z, op}. */
    function glowFlash(parent, x, y, d, delay, o) {
        if (!parent) return;
        o = o || {};
        var s = glowSprite(o.sp || MH_FX.glowSp, o.col || '#fff2c8ff', d), k = s._k;
        s.setPosition(x, y);
        s.setScale(k * 0.5);
        s.setOpacity(0);
        addFx(parent, s, o.z, o.dz);
        s.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeTo(0.08, o.op || 230), oq(cc.scaleTo(0.55, k * 1.3)), cc.sequence(cc.delayTime(0.18), cc.fadeTo(0.4, 0))),
            cc.removeSelf()));
    }
    /** HẠT TRÔI: sao nhỏ hiện dần ở (x, y), trôi lên MH_FX.driftRise, tan, nghỉ rồi lặp (khởi sau delay). */
    function drift(parent, x, y, d, delay, o) {
        if (!parent) return null;
        o = o || {};
        var F = MH_FX, T = F.driftT, s = glowSprite(F.twSp, o.col || F.twCol, d), k = s._k;
        s.setPosition(x, y);
        s.setOpacity(0);
        addFx(parent, s, o.z, o.dz);
        s.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            s.runAction(cc.repeatForever(cc.sequence(
                cc.callFunc(function () { s.setPosition(x, y); s.setOpacity(0); s.setScale(k * 0.5); }),
                cc.spawn(cc.moveBy(T, 0, F.driftRise), cc.scaleTo(T * 0.5, k), cc.rotateBy(T, 90),
                         cc.sequence(cc.fadeTo(T * 0.3, 210), cc.delayTime(T * 0.35), cc.fadeTo(T * 0.35, 0))),
                cc.delayTime(F.driftRest))));
        })));
        return s;
    }
    /**
     * SỐ ĐẾM LÊN trên node chữ (MHLayout.setText): from -> to (easeOut bậc hai) trong t s sau delay, ghi mỗi MH_FX.countHz
     * (MHArt.text dựng lại nhãn mỗi lần đổi chữ). fmt(v) -> chữ; lần ghi cuối luôn đúng fmt(to). Chạy bằng action trên host
     * (gỡ host là dừng). Trả tag action để dừng sớm.
     */
    var _cnt = 0;
    function count(host, node, to, o) {
        if (!host || !node) return 0;
        o = o || {};
        var F = MH_FX, from = o.from || 0, T = o.t || F.countT, fmt = o.fmt || String, hz = F.countHz;
        var n = Math.max(1, Math.round(T / hz)), last = null, acts = [], tag = 9100 + (++_cnt % 500);
        function put(v) { if (v !== last) { last = v; setText(node, fmt(v)); } }
        put(from);
        if (o.delay > 0) acts.push(cc.delayTime(o.delay));
        for (var i = 1; i <= n; i++) (function (i) {
            acts.push(cc.delayTime(hz));
            acts.push(cc.callFunc(function () {
                var k = i / n, e = 1 - (1 - k) * (1 - k);
                put(i === n ? to : Math.round(from + (to - from) * e));
            }));
        })(i);
        var a = cc.sequence(acts);
        a.setTag(tag);
        host.runAction(a);
        return tag;
    }
    /** setVisible gốc của cc.Node (bỏ qua móc OnDisable). */
    function nodeSetVisible(n, v) { cc.Node.prototype.setVisible.call(n, v); }
    function twTo(t, sx, sy, dur, then) {
        t.stopActionByTag(TW_TAG);
        var a = dur > 0 ? cc.scaleTo(dur, sx, sy) : null;
        if (!a) { t.setScale(sx, sy); if (then) then(); return; }
        if (then) a = cc.sequence(a, cc.callFunc(then));
        a.setTag(TW_TAG);
        t.runAction(a);
    }
    function twUpScale(t) { var s = t._def.s; return s ? s : [1, 1]; }
    /** ButtonDown của từng tween uiItem này lái. */
    function twDown(list) {
        for (var i = 0; i < list.length; i++) {
            var t = list[i], tw = t._def.tw, up = twUpScale(t);
            // hoạt cảnh wow (bung / thở) đang chạy trên chính node tween: dừng, tween gốc lái tỉ lệ
            fxHold(t);
            if (tw[2] <= 0) { t.setScale(tw[0], tw[1]); continue; }
            t.setScale(up[0], up[1]);
            twTo(t, tw[0], tw[1], tw[2], tw[3] ? null : (function (t, up, d) {
                return function () { twTo(t, up[0], up[1], d, function () { fxResume(t); }); };
            })(t, up, tw[2]));
        }
    }
    function twUp(list) {
        for (var i = 0; i < list.length; i++) {
            var t = list[i], tw = t._def.tw, up = twUpScale(t);
            if (tw[3]) twTo(t, up[0], up[1], tw[2], t._br ? (function (t) { return function () { fxResume(t); }; })(t) : null);
        }
    }
    /** Số tween đang bật trong cây con n (n đang hiện): đếm n và mọi con đang hiện. */
    function activeTweens(n) {
        var c = n._def && n._def.tw ? 1 : 0, ch = n.getChildren();
        for (var i = 0; i < ch.length; i++) {
            var k = ch[i];
            if (k !== n._vis && k !== n._txt && k.isVisible()) c += activeTweens(k);
        }
        return c;
    }
    var _quiet = 0, _collect = null;
    /** Chạy fn không phát tiếng OnDisable (khởi tạo mà bản gốc làm lúc nạp scene, clone làm muộn). */
    function quiet(fn) {
        _quiet++;
        try { fn(); } finally { _quiet--; }
    }
    /**
     * Dựng màn mới như Unity nạp scene: vật bật sẵn trong scene OnEnable trước, Start/Init của script mới tắt bớt -> mỗi
     * tk2dUITweenItem bị tắt kêu sfx_click cùng lúc scene hiện (đo 08/10: về sảnh từ trận, cụm thứ hai lúc StartScene
     * hiện). Clone dựng node lúc chưa gắn vào màn: trong collect(fn, box) các lần tắt cây con có tween (và CreatePool
     * của popup mở lúc khởi tạo) cộng vào box.k thay vì kêu ngay, để màn gắn vào thì kêu một lượt. Trả kết quả fn().
     */
    function collect(fn, box) {
        var prev = _collect;
        _collect = box;
        try { return fn(); } finally { _collect = prev; }
    }
    /** Số tween đang bật của cây con n đang hiện trên màn (0 nếu đang quiet / chưa gắn / bị ẩn). */
    function tweensOn(n) {
        return _quiet || !n || !n.isRunning() || !shown(n) ? 0 : activeTweens(n);
    }
    /** Cây con n sắp tắt / bị gỡ khỏi màn: mỗi tk2dUITweenItem đang bật trong đó phát sfx_click (OnDisable). */
    function disabling(n) {
        if (_quiet || !n) return;
        if (_collect && !n.isRunning()) {
            if (shown(n)) _collect.k += activeTweens(n);
            return;
        }
        var k = tweensOn(n);
        if (k && typeof MHSound !== 'undefined') MHSound.clicks(k);
    }
    function hookedSetVisible(v) {
        if (!v && this.isVisible()) disabling(this);
        nodeSetVisible(this, v);
    }

    /**
     * Popup gốc lấy từ ObjectPool: đóng = Recycle, mở lại = dùng lại đúng instance đó nên các SetActive lần trước vẫn
     * còn (thoại 1 nút mở lại lần hai không kêu). Clone dựng mới mỗi lần nên nhớ trạng thái hiện/ẩn của node chứa tween
     * theo khoá prefab, mỗi màn (host) một kho như pool theo scene.
     * Lần ĐẦU một prefab trong màn: Spawn gọi CreatePool(prefab, 1) = Instantiate rồi SetActive(false) (rồi mới lấy ra,
     * SetActive(true)) -> mọi tween item đang bật THEO PREFAB kêu chồng ngay lúc mở (`firstSpawn`; đo 08/10: lần mở
     * ZoneInfo đầu tiên sau trận kêu, lần hai im), cộng thêm tiếng của các SetActive(false) trong Init như mọi lần.
     */
    function defTweens(def, root) {
        if (!def || (!root && def.off)) return 0;
        var k = def.tw ? 1 : 0, c = def.c || [];
        for (var i = 0; i < c.length; i++) k += defTweens(c[i], false);
        return k;
    }
    function firstSpawn(host, key, def) {
        var made = host._made || (host._made = {});
        if (!key || made[key]) return;
        made[key] = true;
        var k = defTweens(def, true);
        if (!k || _quiet) return;
        if (_collect) _collect.k += k;
        else if (typeof MHSound !== 'undefined') MHSound.clicks(k);
    }
    function poolSnap(root) {
        var m = {};
        (function walk(n) {
            if (n._twIn && n._k !== undefined) m[n._k] = n.isVisible();
            var ch = n.getChildren();
            for (var i = 0; i < ch.length; i++) if (ch[i]._twIn) walk(ch[i]);
        })(root);
        return m;
    }
    function poolApply(root, m) {
        (function walk(n) {
            if (n._twIn && m[n._k] !== undefined) nodeSetVisible(n, m[n._k]);
            var ch = n.getChildren();
            for (var i = 0; i < ch.length; i++) if (ch[i]._twIn) walk(ch[i]);
        })(root);
    }

    function make(def, o, ctx) {
        var n = def.grp ? new cc.NodeGrid() : new cc.Node();
        n._def = def;
        n._k = ctx.k++;
        n.setName(def.n);
        var p = def.p || [0, 0];
        if (def.ca !== undefined && o.hy) {
            var hx = o.hx || HX;
            p = [[-hx, 0, hx][def.ca % 3], [-o.hy, 0, ST > 0 ? o.hy - ST : o.hy][Math.floor(def.ca / 3)]];
        }
        n.setPosition(p[0], p[1]);
        if (def.s) { n.setScaleX(def.s[0]); n.setScaleY(def.s[1]); }
        if (def.r) n.setRotation(-def.r);
        if ((def.off && !(o.show && o.show[def.n])) || (o.hide && o.hide[def.n])) n.setVisible(false);
        var vis = null;
        if (def.sp) vis = MHArt.sprite(def.sp, def.ss);
        else if (def.sl) vis = MHArt.sliced(def.sl, def.dim, def.bd, def.an, def.ss);
        else if (def.rd) vis = MHArt.radial(def.rd, def.rad[1], def.rad[0], def.ss);
        if (vis) {
            // tk2d nhân màu đỉnh cho cả sprite 9-slice: buttonBg là ảnh TRẮNG chờ tô, hộp chi tiết hệ #222222ee,
            // nút hồi sinh #ffaaf4, thanh item trong trận #ffffffdd
            if (def.col) MHArt.tint(vis, def.col);
            if (def.roff) vis.setVisible(false);
            n.addChild(vis, 0);
            n._vis = vis;
        }
        if (def.tx && !def.tx.off && !def.roff) {
            n._txt = MHArt.text(def.tx, def.box2 || null);
            n.addChild(n._txt, 1);
        } else if (def.tm) {
            var tm = def.tm, an = tm.an === undefined ? 4 : tm.an;
            n._txt = MHArt.text({ t: tm.t, f: 'NotoSans', fs: 10 * (tm.sc ? tm.sc[1] : 1), c: tm.c || '#ffffffff',
                                  al: Math.floor(an / 3) * 4 + an % 3, ol: [0.25, '#000000ff'] }, [0, 0, an]);
            n.addChild(n._txt, 1);
        }
        if (def.btn) { n._btn = def.btn; n._hit = def.box || null; }
        if (def.twi !== undefined) ctx.twi[def.twi] = n;
        var twIn = !!def.tw;
        if (def.tw) ctx.tws.push(n);
        var kids = def.c || [];
        for (var i = 0; i < kids.length; i++) {
            var kn = make(kids[i], o, ctx);
            if (kn._twIn) twIn = true;
            n.addChild(kn, zOrder(kids[i]));
        }
        // SetActive(false) lên node chứa tween (chính nó hoặc cha) = OnDisable của tween: setVisible(false) gọi disabling
        if (twIn) { n._twIn = true; n.setVisible = hookedSetVisible; }
        if (def.grp) stamp(n, 0);
        // hiệu ứng gốc chạy vô điều kiện; tay chỉ ô skill (skillpointer: MHTutorial.floatUD bật/tắt) và
        // BOUNCE_BY_CODE để code lo
        if (def.bnc && !BOUNCE_BY_CODE[def.n]) bounce(n, true);
        if (def.flt && !/^skillpointer/.test(def.n)) floatUD(n, true);
        if (def.sp === GUIDE_SP) guideLive(n);
        return n;
    }

    /** Dựng từ khoá MHLayoutData ('pausepopup', 'StartScene'...) hoặc từ định nghĩa; gốc kiểu mảng gói vào một node. */
    function build(src, o) {
        o = o || {};
        var def = typeof src === 'string' ? MHLayoutData[src] : src;
        if (!def) { cc.log('MHLayout: khong co ' + src); return new cc.Node(); }
        var ctx = { twi: {}, tws: [], k: 0 }, root;
        if (def instanceof Array || (def.length !== undefined && !def.n)) {
            root = new cc.Node();
            for (var i = 0; i < def.length; i++) root.addChild(make(def[i], o, ctx), zOrder(def[i]));
        } else root = make(def, o, ctx);
        // uiItem lái tween: chính node tween, hoặc node mã tw[4] (dựng một phần cây mà đích nằm ngoài thì không co)
        for (var k = 0; k < ctx.tws.length; k++) {
            var t = ctx.tws[k], tw = t._def.tw, ui = tw.length > 4 ? ctx.twi[tw[4]] : t;
            if (ui) (ui._tws || (ui._tws = [])).push(t);
        }
        return root;
    }
    /** Định nghĩa gốc theo đường dẫn tên ('StartScene', 'tk2dCamera/Anchor (UpperRight)'). */
    function def(rootKey, path) {
        var d = MHLayoutData[rootKey], parts = path ? path.split('/') : [];
        var list = d instanceof Array ? d : [d];
        for (var i = 0; i < parts.length; i++) {
            var hit = null;
            for (var k = 0; k < list.length; k++) if (list[k].n === parts[i]) { hit = list[k]; break; }
            if (!hit) return null;
            if (i === parts.length - 1) return hit;
            list = hit.c || [];
        }
        return d;
    }
    /** Tìm node con theo đường dẫn tên. */
    function find(node, path) {
        if (!node) return null;
        var parts = path.split('/');
        for (var i = 0; i < parts.length && node; i++) node = node.getChildByName(parts[i]);
        return node || null;
    }
    /** Mọi node con (đệ quy) có tên hàm onClick = method. */
    function buttons(node, method, out) {
        out = out || [];
        if (node._btn && (method === undefined || node._btn === method)) out.push(node);
        var ch = node.getChildren();
        for (var i = 0; i < ch.length; i++) buttons(ch[i], method, out);
        return out;
    }
    function setText(node, s) { if (node && node._txt) node._txt.setText(s); }
    /** tk2dSlicedSprite.dimensions = (w, h) texel lúc chạy: dựng lại hình 9-slice của node; w hay h <= 0 thì không vẽ. */
    function sliceSize(n, w, h) {
        var d = n && n._def;
        if (!d || !d.sl) return;
        if (h === undefined) h = d.dim[1];
        if (n._slW === w && n._slH === h) return;
        n._slW = w; n._slH = h;
        if (n._vis) n._vis.removeFromParent(true);
        n._vis = null;
        if (w <= 0 || h <= 0) return;
        var v = MHArt.sliced(d.sl, [w, h], d.bd, d.an, d.ss);
        if (d.col) MHArt.tint(v, d.col);
        n.addChild(v, 0);
        n._vis = v;
        restamp(v);
    }
    function shown(node) {
        while (node) {
            if (!node.isVisible()) return false;
            node = node.getParent();
        }
        return true;
    }

    // ------------------------------------------------------------------ chạm
    /**
     * Tầng chạm. drag = {began, moved, ended, scrollOver} nhận chạm không trúng nút; watch = {began, moved, ended} nhận MỌI
     * chạm của tầng (trúng nút hay không, như script gốc đọc thẳng Input mỗi khung: bộ vuốt đổi tab SceneTabScrollWrapper).
     */
    function Scope(name) { this.name = name || ''; this.btns = []; this.drag = null; this.watch = null; this.modal = true; }
    /**
     * Gắn handler cho node (có ._hit gốc, hoặc o.rect = [cx, cy, w, h] px cục bộ). Co khi nhấn: các tk2dUITweenItem gốc
     * mà uiItem là node này (hoặc o.ui = node uiItem khi handler gắn lên node khác) — nút gốc không có tween thì không co;
     * o.press false = không co; node tự dựng (không từ prefab) muốn co thì o.down = tỉ lệ. o.within(pt màn) = false thì
     * bỏ qua (nút trong khung cuộn bị cắt). o.top: xét TRƯỚC mọi nút khác của tầng (nút nằm trên popup, như "+" thanh
     * gem sảnh trên popup tầng 0-1). o.fixed: nút nằm ngoài vùng cuộn của tầng (thanh tab, thanh gem sảnh) — kéo
     * không chuyển thành cuộn. Bấm nút không phát tiếng (tiếng click gốc nằm ở OnDisable của tween). Trả bản ghi để gỡ.
     */
    Scope.prototype.on = function (node, fn, o) {
        if (!node) return null;
        o = o || {};
        var tws = o.press === false ? [] : ((o.ui || node)._tws || []);
        var r = { n: node, fn: fn, rect: o.rect || node._hit || null, tws: tws,
                  down: o.press === false || tws.length ? 0 : (o.down || 0),
                  within: o.within || null, top: !!o.top, fixed: !!o.fixed };
        this.btns.push(r);
        return r;
    };
    /** Gắn cả loạt theo tên hàm onClick gốc: map = {OnPauseBtnClicked: fn, ...}. */
    Scope.prototype.bind = function (root, map) {
        var list = buttons(root);
        for (var i = 0; i < list.length; i++) {
            var f = map[list[i]._btn];
            if (f) this.on(list[i], f);
        }
    };
    Scope.prototype.off = function (node) {
        for (var i = this.btns.length - 1; i >= 0; i--) if (this.btns[i].n === node) this.btns.splice(i, 1);
    };
    function hitBtn(b, pt) {
        var n = b.n;
        if (!n.getParent() || !shown(n) || (b.within && !b.within(pt))) return false;
        var lp = n.convertToNodeSpace(pt), r = b.rect;
        if (!r) {
            var vs = n._vis ? n._vis.getBoundingBox() : null;
            return !!vs && cc.rectContainsPoint(vs, lp);
        }
        return Math.abs(lp.x - r[0]) <= r[2] / 2 && Math.abs(lp.y - r[1]) <= r[3] / 2;
    }
    Scope.prototype.hit = function (pt) {
        var i;
        for (i = this.btns.length - 1; i >= 0; i--) if (this.btns[i].top && hitBtn(this.btns[i], pt)) return this.btns[i];
        for (i = this.btns.length - 1; i >= 0; i--) if (!this.btns[i].top && hitBtn(this.btns[i], pt)) return this.btns[i];
        return null;
    };

    /** Bộ bắt chạm của một màn: input = new MHLayout.Input(layer); input.push(scope)... */
    function Input(target) {
        var self = this;
        this.stack = [];
        this.cur = null;
        this.enabled = true;
        this.listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._began(t.getLocation()); },
            onTouchMoved: function (t) { self._moved(t.getLocation()); },
            onTouchEnded: function (t) { self._ended(t.getLocation(), false); },
            onTouchCancelled: function (t) { self._ended(t.getLocation(), true); }
        });
        cc.eventManager.addListener(this.listener, target);
    }
    var IP = Input.prototype;
    /** Đẩy tầng chạm; z = z vẽ của popup (tầng nền màn không có z = dưới cùng). Tầng xếp theo z, cùng z thì tầng đẩy
     *  sau ở trên: popup tầng thấp mở sau (MonsterInfo dưới tutorial lên cấp) không cướp chạm của popup nằm trên. */
    IP.push = function (scope, z) {
        scope.z = z === undefined ? -1 : z;
        var i = this.stack.length;
        while (i > 0 && this.stack[i - 1].z > scope.z) i--;
        this.stack.splice(i, 0, scope);
        this._cancel();
        return scope;
    };
    IP.pop = function (scope) {
        var k = this.stack.indexOf(scope);
        if (k >= 0) this.stack.splice(k, 1);
        this._cancel();
    };
    IP.top = function () { return this.stack[this.stack.length - 1] || null; };
    /** Nút đang nhấn: ButtonDown của tween gốc (hoặc co tức thì o.down cho node tự dựng). */
    function pressDown(c) {
        var b = c.b;
        if (b.tws.length) twDown(b.tws);
        else if (b.down) {
            // node tự dựng đang bung / thở: co từ tỉ lệ gốc của hoạt cảnh, không từ tỉ lệ đang dở
            var f = fxHold(b.n);
            if (f) { c.s0x = f[0]; c.s0y = f[1]; }
            b.n.setScale(c.s0x * b.down, c.s0y * b.down);
        }
    }
    /** Nhả / huỷ / chuyển thành cuộn: ButtonUp (uiItem.OnUp) — tween giữ được thì về onUpScale. */
    function pressUp(c) {
        var b = c.b;
        if (b.tws.length) twUp(b.tws);
        else if (b.down) { b.n.setScale(c.s0x, c.s0y); fxResume(b.n); }
    }
    IP._cancel = function () {
        var c = this.cur;
        this.cur = null;
        if (!c) return;
        if (c.b) pressUp(c);
        if (c.drag && c.drag.ended) c.drag.ended(c.last, true);
        if (c.w && c.w.ended) c.w.ended(c.last, true);
    };
    /**
     * tk2dUIItem.Release (bản tk2d game đã sửa): nút nhấn lúc chạm xuống thì bấm khi nhả nếu điểm nhả cách điểm nhấn dưới
     * GameTools.uiItemClickThreshold = (0,02 x chiều cao màn)² (DatabaseCenter, px màn). CurrentOverUIItem của game đã bỏ
     * Exit: ngón tay đi đâu giữa chừng cũng không mất nhấn, nên OverrideClearAllChildrenPresses lúc vùng cuộn bắt đầu trượt
     * cũng không bỏ nhấn gì. Vuốt (>= 50 px) không bấm nút dưới ngón tay chỉ vì nhả quá xa (đo 08/10: gốc vuốt rời tab
     * Breed không tính chạm trứng, chạm thường cùng chỗ thì tính).
     */
    function clickSlop() { return 0.02 * cc.winSize.height; }
    IP._began = function (pt) {
        if (!this.enabled) return false;
        var sc = this.top();
        if (!sc) return false;
        var w = sc.watch || null;
        if (w && w.began) w.began(pt);
        var b = sc.hit(pt);
        if (b) {
            this.cur = { b: b, s0x: b.n.getScaleX(), s0y: b.n.getScaleY(), last: pt, start: pt, drag: null, w: w };
            pressDown(this.cur);
            // nút nằm trong vùng cuộn: kéo đủ xa thì chuyển thành cuộn
            this.cur.alt = !b.fixed && sc.drag && sc.drag.scrollOver ? sc.drag : null;
            return true;
        }
        if (sc.drag && sc.drag.began && sc.drag.began(pt) !== false) {
            this.cur = { b: null, drag: sc.drag, last: pt, start: pt, w: w };
            return true;
        }
        if (w) { this.cur = { b: null, drag: null, last: pt, start: pt, w: w }; return true; }
        return sc.modal;
    };
    IP._moved = function (pt) {
        var c = this.cur;
        if (!c) return;
        c.last = pt;
        if (c.b && c.alt && cc.pDistance(pt, c.start) > 18 && c.alt.began && c.alt.began(c.start) !== false) {
            pressUp(c);
            c.b = null; c.drag = c.alt;
        }
        if (c.drag && c.drag.moved) c.drag.moved(pt);
        if (c.w && c.w.moved && this.cur === c) c.w.moved(pt);
    };
    IP._ended = function (pt, cancel) {
        var c = this.cur;
        this.cur = null;
        if (!c) return;
        var b = c.b;
        if (c.drag) { if (c.drag.ended) c.drag.ended(pt, cancel); }
        else if (b) {
            pressUp(c);
            var sc = this.top();
            if (!cancel && sc && sc.btns.indexOf(b) >= 0 && b.n.getParent() && shown(b.n) &&
                cc.pDistance(pt, c.start) < clickSlop()) b.fn(b.n);
        }
        if (c.w && c.w.ended) c.w.ended(pt, cancel);
    };
    IP.release = function () {
        if (this.listener) cc.eventManager.removeListener(this.listener);
        this.listener = null;
    };

    // ------------------------------------------------------------------ stage + popup
    /**
     * Node "stage" = camera gốc của scene (FIT_H): giữa màn, scale K = winW / 1080 (FitWidth) hoặc winH / 1920
     * (FitHeight); bên trong là px gốc. n.hx / n.hy = nửa ngang / nửa cao màn tính bằng px gốc (FitWidth: hx = 540).
     * Không truyền scene = scene của stage dựng gần nhất (LoadingCover phủ lên màn đang có).
     */
    function stage(parent, z, scene) {
        scene = scene || curScene;
        var ws = cc.winSize, fh = fitHeight(scene), K = fh ? ws.height / 1920 : ws.width / 1080, n = new cc.Node();
        n.setPosition(ws.width / 2, ws.height / 2);
        n.setScale(K);
        parent.addChild(n, z || 0);
        n.K = K; n.hx = fh ? ws.width / 2 / K : 540; n.hy = ws.height / 2 / K;
        n.st = ST = safeTopOf(K);
        curScene = scene; HX = n.hx;
        return n;
    }

    var LAYER_Z = [500, 550, 600, 650, 700, 750];
    /** z gốc của tầng popup 0..5; tầng >= 2 nằm trên thanh gem sảnh (host.topZ). */
    function layerZ(host, layer) {
        layer = Math.max(0, Math.min(5, layer || 0));
        if (layer >= 2 && host.topZ) return host.topZ + 10 + (layer - 2) * 50;
        return LAYER_Z[layer];
    }
    /** Node con đầu tiên (đệ quy, theo chiều sâu) tên name. */
    function deep(node, name) {
        var ch = node.getChildren(), i, r;
        for (i = 0; i < ch.length; i++) if (ch[i].getName() === name) return ch[i];
        for (i = 0; i < ch.length; i++) if ((r = deep(ch[i], name))) return r;
        return null;
    }

    /**
     * Popup dựng từ prefab gốc: gắn vào host.stage ở z cao, đẩy một tầng chạm (chặn chạm phía dưới như tk2dUI).
     * host = {stage, input, hy, topZ?}; o = {show, hide, z, layer, effect}. layer = popupUILayer gốc (z -7/-12/-17...):
     * từ 2 trở lên lớp tối phủ cả thanh gem sảnh (gem bar gốc ở z -12), nên đặt trên host.topZ; dưới 2 thì thanh gem
     * vẫn sáng trên popup.
     * Mở/đóng: def.pb = [transparentBg, contentObject] của prefab; effect = closePopupEffect (mặc định true; SwitchMember,
     * BundleAndAdReward, bản đồ Challenge / Mining, BlackCover truyền false = hiện/tắt tức thì).
     * Gốc (PopupBase.EssentialInit / ClosePopup): nội dung rơi từ trên một màn 0,15 s rồi punch (0,2, -0,2) 0,3 s; đóng =
     * punch rồi bay lên. Từ 05/11 (anh: "mở popup chưa có hiệu ứng, action khiến user wow", MH_FX) thay bằng:
     *   mở:  lớp tối transparentBg mờ dần vào (dimT); KHỐI = contentObject (không có thì o.box hoặc con 'frame' /
     *        'frame (1)') bung boxFrom -> boxOver -> gốc. Popup không có khối (lên cấp, tiến hoá, nở trứng... có hoạt cảnh
     *        riêng) mở như cũ.
     *   đóng: tầng chạm gỡ NGAY (đang rút không nhận chạm); khối rút về outTo + mờ, lớp tối tan, trong outT rồi Recycle.
     *        Không có khối: cả popup rút nhẹ + mờ.
     * o.spawn = PopupBase.SpawnPopupEffect (BuyMonsterPopup gốc gọi thêm): CẢ popup (kể cả lớp tối) từ trên 1,1 màn trượt
     * về chỗ trong 0,2 s (DOLocalMoveY, OutQuad), chạy cùng lúc với khối bung.
     */
    function Popup(host, key, o) {
        o = o || {};
        this.host = host;
        this.node = build(key, { hy: host.hy, hx: host.hx || (host.stage && host.stage.hx), show: o.show, hide: o.hide });
        this.node.setVisible(true);
        this.key = typeof key === 'string' ? key : null;
        firstSpawn(host, this.key, this.node._def);
        if (this.key && host._pool && host._pool[this.key]) poolApply(this.node, host._pool[this.key]);
        var pb = (this.node._def && this.node._def.pb) || [null, null];
        this.fx = o.effect !== false;
        this.dim = pb[0] ? deep(this.node, pb[0]) : null;
        this.content = pb[1] ? deep(this.node, pb[1]) : null;
        // EssentialInit: transparentBg.SetActive(true) (instance lấy lại từ pool đã tắt nó lúc đóng)
        if (this.dim) this.dim.setVisible(true);
        // z theo tầng gốc (popupUILayerZ), cùng tầng thì popup mở sau nằm trên; tầng thấp mở sau vẫn nằm DƯỚI tầng cao
        // (tutorial lên cấp tầng 2 mở MonsterInfo tầng 0 phía sau nó)
        var pops = host._pops || (host._pops = []), z = o.z || 0, i;
        if (!z) {
            var base = layerZ(host, o.layer);
            z = base + 1;
            for (i = 0; i < pops.length; i++) if (pops[i].z >= base && pops[i].z < base + 40) z = Math.max(z, pops[i].z + 1);
        }
        this.z = z;
        pops.push(this);
        host.stage.addChild(this.node, z);
        this.scope = host.input.push(new Scope(typeof key === 'string' ? key : 'popup'), z);
        this.closed = false;
        var c = this.content;
        if (!c && o.box !== false) {
            c = o.box ? find(this.node, o.box) : (this.node.getChildByName('frame') || this.node.getChildByName('frame (1)'));
        }
        this.box = c || null;
        if (this.fx) {
            var F = MH_FX, dv = this.dim && this.dim._vis;
            if (dv) {
                var dop = dv.getOpacity();
                dv.setOpacity(0);
                dv.runAction(cc.fadeTo(F.dimT, dop));
            }
            if (c) {
                var bs = [c.getScaleX(), c.getScaleY()];
                this._bs = bs;
                c.setScale(bs[0] * F.boxFrom, bs[1] * F.boxFrom);
                var ba = cc.sequence(oq(cc.scaleTo(F.boxT1, bs[0] * F.boxOver, bs[1] * F.boxOver)),
                                     cc.scaleTo(F.boxT2, bs[0], bs[1]).easing(cc.easeSineOut()));
                ba.setTag(BOX_TAG);
                c.runAction(ba);
            }
        }
        if (o.spawn) {
            var nx = this.node.getPositionX(), ny = this.node.getPositionY();
            this.node.setPositionY(ny + 2 * host.hy * 1.1);
            this.node.runAction(cc.moveTo(0.2, nx, ny).easing(cc.easeQuadraticActionOut()));
        }
    }
    var PP = Popup.prototype;
    PP.find = function (path) { return find(this.node, path); };
    PP.text = function (path, s) { setText(find(this.node, path), s); };
    PP.on = function (path, fn, opt) {
        var n = typeof path === 'string' ? find(this.node, path) : path;
        if (!n) cc.log('MHLayout.Popup: khong co nut ' + path);
        return this.scope.on(n, fn, opt);
    };
    PP.bind = function (map) { this.scope.bind(this.node, map); };
    PP.show = function (path, on) { var n = find(this.node, path); if (n) n.setVisible(on !== false); return n; };
    /** Đóng (hiệu ứng như PopupBase.ClosePopup gốc); now = gỡ ngay không hiệu ứng (đổi màn, dọn sạch). */
    PP.close = function (now) {
        if (this.closed) return;
        this.closed = true;
        var pops = this.host._pops, k = pops ? pops.indexOf(this) : -1;
        if (k >= 0) pops.splice(k, 1);
        this.host.input.pop(this.scope);
        var node = this.node, host = this.host, key = this.key;
        // Recycle cuối hiệu ứng đóng (ngay nếu không có hiệu ứng): tween của popup OnDisable -> sfx_click chồng nhau;
        // instance về pool giữ nguyên trạng thái cho lần mở sau
        function gone() {
            if (!node.getParent()) return;
            if (key) (host._pool || (host._pool = {}))[key] = poolSnap(node);
            disabling(node);
            node.removeFromParent(true);
        }
        if (now === true || !this.fx || !node.getParent()) gone();
        else {
            // rút nhanh (MH_FX.outT): cả popup mờ dần (lớp tối tan theo), khối co về outTo; không có khối thì cả popup
            // co nhẹ. Độ mờ lan xuống cả cây con bật lúc này (lúc mở không đụng độ mờ)
            var F = MH_FX, box = this.box || node, k = this.box ? F.outTo : 0.94;
            var bs = this.box && this._bs ? this._bs : [box.getScaleX(), box.getScaleY()];
            box.stopActionByTag(BOX_TAG);
            cascade(node);
            box.runAction(cc.scaleTo(F.outT, bs[0] * k, bs[1] * k).easing(cc.easeSineIn()));
            node.runAction(cc.sequence(cc.fadeTo(F.outT, 0), cc.callFunc(gone)));
        }
        if (this.onClose) this.onClose();
    };

    /**
     * Cuộn dọc có quán tính (danh sách shop, bộ sưu tập): độ cuộn s = content.y - y ban đầu, trong [0, max()]
     * (kéo lên = s tăng). began/moved/ended nhận toạ độ màn (drag của tầng chạm), update(dt) gọi mỗi khung.
     * K = scale của stage (đổi điểm màn -> px gốc).
     */
    function VScroll(content, max, K) {
        this.c = content; this.max = max; this.K = K || 1;
        this.v = 0; this.held = false; this.y0 = content.getPositionY(); this.last = 0; this.t = 0;
    }
    VScroll.prototype = {
        pos: function () { return this.c.getPositionY() - this.y0; },
        set: function (s) { this.c.setPositionY(this.y0 + s); },
        began: function (pt) { this.held = true; this.last = pt.y; this.t = Date.now(); this.v = 0; this.c.stopAllActions(); return true; },
        moved: function (pt) {
            var dy = (pt.y - this.last) / this.K, s = this.pos(), m = Math.max(0, this.max());
            this.set(s + ((s < 0 && dy < 0) || (s > m && dy > 0) ? dy * 0.4 : dy));
            var now = Date.now(), dt = Math.max(1, now - this.t) / 1000;
            this.v = 0.6 * this.v + 0.4 * (dy / dt);
            this.last = pt.y; this.t = now;
        },
        ended: function () { this.held = false; if (Date.now() - this.t > 120) this.v = 0; },
        update: function (dt) {
            if (this.held) return;
            var s = this.pos(), m = Math.max(0, this.max());
            if (s < 0 || s > m) {
                var tgt = s < 0 ? 0 : m;
                s += (tgt - s) * Math.min(1, dt * 12);
                if (Math.abs(tgt - s) < 1) s = tgt;
                this.v = 0;
                this.set(s);
                return;
            }
            if (Math.abs(this.v) < 8) { this.v = 0; return; }
            this.set(Math.max(-80, Math.min(m + 80, s + this.v * dt)));
            this.v *= Math.pow(0.04, dt);
        },
        /** Cuộn tới s trong t giây (mặc định 0,3). */
        to: function (s, t) {
            this.v = 0;
            this.c.stopAllActions();
            this.c.runAction(cc.moveTo(t || 0.3, this.c.getPositionX(), this.y0 + Math.max(0, Math.min(this.max(), s))).easing(cc.easeSineOut()));
        },
        reset: function () { this.v = 0; this.c.stopAllActions(); this.set(0); }
    };

    /**
     * FullLayoutScaler gốc: mọi sprite nền đánh dấu FullLayoutScaler phủ kín chiều cao máy (2 x hy) và rộng tối
     * thiểu minW px (mặc định bề ngang stage gần nhất, 2 x hx) — máy dài hơn 16:9 hay camera FitHeight không lộ mép đen.
     */
    function cover(root, hy, minW) {
        (function walk(n) {
            var d = n._def;
            if (d && d.mb && d.mb.indexOf('FullLayoutScaler') >= 0 && n._vis && d.sp) {
                if (COVER_KEEP[d.sp]) coverKeep(n._vis, d.sp, hy, minW);
                else {
                    // tỉ lệ theo từng trục (MHArt.axes): nền reskin thay ảnh khác cỡ có m[7] (tools/mh_rs.py)
                    var a = MHArt.axes(d.sp), sz = MHArt.size(d.sp), ss = d.ss || [1, 1];
                    if (a && sz.w > 0 && sz.h > 0) {
                        n._vis.setScaleX(Math.max(ss[0], (minW || 2 * HX) / sz.w) * a[0]);
                        n._vis.setScaleY(Math.max(ss[1], (hy * 2 + 8) / sz.h) * a[1]);
                    }
                }
            }
            var ch = n.getChildren();
            for (var i = 0; i < ch.length; i++) walk(ch[i]);
        })(root);
    }
    /**
     * Tranh nền Codex vẽ nới cao 9:20 (anh 06/11: "background nhìn rõ ảnh kéo nên mặt trăng méo", màn tải "còn trắng trên
     * và dưới"): GIỮ tỉ lệ ảnh — rộng đúng minW, cao theo ảnh (máy 16:9 cắt bớt trên / dưới, máy 20:9 vừa khít). Máy dài
     * hơn tranh (21:9...) mới kéo dọc phần thiếu (méo <= 5 %), không nở ngang: các tab sảnh nằm sát nhau, nền rộng hơn W là
     * đè tab bên cạnh. Bỏ qua ss gốc (nền gốc 720 x 1280 kéo x1,5 / x1,44).
     */
    var COVER_KEEP = {
        'OfficialBackgroundCollection2/bg_lobby': 1, 'OfficialBackgroundCollection/BG_home': 1,
        'OfficialBackgroundCollection2/artwork_loading': 1
    };
    function coverKeep(vis, sp, hy, minW) {
        var a = MHArt.axes(sp), sz = MHArt.size(sp);
        if (!a || !(sz.w > 0 && sz.h > 0)) return;
        var kx = (minW || 2 * HX) / sz.w, ky = Math.max(kx, (hy * 2 + 8) / sz.h);
        vis.setScaleX(kx * a[0]);
        vis.setScaleY(ky * a[1]);
    }

    /**
     * TabManager.SetScreenFit / ScreenfitBehavior.SetLayoutFullScreen gốc: tk2dUILayout kéo theo mép màn THẬT
     * (SetBounds = ScreenExtents), item neo một mép (T / B / L / R) dời theo mép đó; neo cả hai mép một trục (nền) đã có
     * cover(). root đặt ở tâm stage; hx mặc định = nửa ngang stage gần nhất.
     */
    function fitLayouts(root, hy, hx) {
        hx = hx || HX;
        (function walk(n, x, y) {
            var d = n._def;
            if (d && d.lay && d.li) {
                var dTop = (ST > 0 ? hy - ST : hy) - (y + d.lay[3]), dBot = -hy - (y + d.lay[1]);
                var dL = -hx - (x + d.lay[0]), dR = hx - (x + d.lay[2]);
                for (var k in d.li) {
                    var f = d.li[k], c = n.getChildByName(k);
                    if (!c) continue;
                    var t = f.indexOf('T') >= 0, b = f.indexOf('B') >= 0, l = f.indexOf('L') >= 0, r = f.indexOf('R') >= 0;
                    if (t !== b) c.setPositionY(c.getPositionY() + (t ? dTop : dBot));
                    if (l !== r) c.setPositionX(c.getPositionX() + (l ? dL : dR));
                }
            }
            var ch = n.getChildren();
            for (var i = 0; i < ch.length; i++) if (ch[i]._def) walk(ch[i], x + ch[i].getPositionX(), y + ch[i].getPositionY());
        })(root, 0, 0);
    }

    /** Khung cắt chữ nhật (ClippingNode + stencil DrawNode vẽ một lần): x, y, w, h là góc dưới trái + cỡ, toạ độ của parent. */
    function clip(parent, x, y, w, h, z) {
        var st = new cc.DrawNode();
        st.drawPoly([cc.p(x, y), cc.p(x + w, y), cc.p(x + w, y + h), cc.p(x, y + h)], cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
        var cn = new cc.ClippingNode(st);
        parent.addChild(cn, z || 0);
        return cn;
    }

    return {
        build: build, def: def, find: find, buttons: buttons, setText: setText, shown: shown, zOrder: zOrder,
        restamp: restamp, bounce: bounce, floatUD: floatUD, punchScale: punchScale, deep: deep, layerZ: layerZ,
        guideTalk: guideTalk,
        Scope: Scope, Input: Input, stage: stage, Popup: Popup, VScroll: VScroll, clip: clip, cover: cover, coverKeep: coverKeep,
        fitLayouts: fitLayouts, sliceSize: sliceSize,
        /** Hoạt cảnh wow sảnh + popup (MH_FX, 05/11). */
        popIn: popIn, stagger: stagger, slideIn: slideIn, breathe: breathe, popBreathe: popBreathe, cascade: cascade,
        twinkle: twinkle, twinkleBox: twinkleBox, sparkBurst: sparkBurst, glowFlash: glowFlash, drift: drift, count: count,
        glowSprite: glowSprite,
        /** Cây con sắp bị gỡ (cả màn khi đổi scene): tween đang bật phát sfx_click như OnDisable gốc. */
        disabling: disabling, quiet: quiet, collect: collect, tweensOn: tweensOn,
        collecting: function () { return !!_collect; },
        /** Neo camera tk2d -> vị trí px trên stage (0 LowerLeft .. 8 UpperRight). */
        anchor: function (ca, hy, hx) { hx = hx || HX; return cc.p([-hx, 0, hx][ca % 3], [-hy, 0, hy][Math.floor(ca / 3)]); },
        /** Nửa ngang (px gốc) của stage dựng gần nhất = GameTools.extendedScreenWidth / 2. */
        hx: function () { return HX; },
        /** Vùng an toàn mép trên (px gốc) của stage dựng gần nhất: iOS dọc > 0, còn lại 0 (HUD neo trên đã hạ chừng này). */
        safeTop: function () { return ST; }
    };
})();
