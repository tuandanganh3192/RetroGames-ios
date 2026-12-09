// FILE: src/jsGames/MonsterHunter/MHFx.js
/**
 * MHFx — hình hiệu ứng dựng tay bằng sprite + action cho chỗ bản gốc không có prefab hạt riêng: khói / sao một phát ở
 * popup Pick and keep, tutorial, nâng cấp. Skill đội và boss đã theo prefab gốc (MHSkillFx + MHParticle).
 *
 * Vẽ sẵn node, mỗi khung chỉ setPosition/setScale/setRotation (bài học DrawNode: không vẽ lại mỗi khung).
 * Toạ độ: px stage (1 m = 100 px, gốc giữa màn, y lên). cc.RepeatForever luôn là action ngoài cùng.
 */
var MHFx = (function () {
    var PX = 100;

    function spr(name, o) {
        o = o || {};
        var s = name.indexOf('/') >= 0 ? MHArt.sprite(name) : MHArt.fx(name);
        if (o.add && s.setBlendFunc) s.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        if (o.col) MHArt.tint(s, o.col);
        return s;
    }
    /** Cỡ px của texture fx (ảnh fx 1 điểm ảnh = 1 px). */
    function fxSize(name) { var z = MHArt.size(name.indexOf('/') >= 0 ? name : 'fx/' + name); return z.w || 64; }
    /** Đặt sprite cho rộng đúng d px (giữ tỉ lệ). */
    function fit(s, name, d) { var w = fxSize(name); s.setScale(d / w); return s; }

    /** Một phát rồi tự gỡ: phình s0 -> s1 (tỉ lệ so với cỡ d px), mờ dần trong t giây. */
    function burst(parent, name, x, y, o) {
        o = o || {};
        var s = spr(name, o), d = o.d || fxSize(name), base = d / fxSize(name), t = o.t || 0.5;
        s.setPosition(x, y);
        s.setScale(base * (o.s0 === undefined ? 0.4 : o.s0));
        if (o.rot !== undefined) s.setRotation(o.rot);
        if (o.op !== undefined) s.setOpacity(o.op);
        parent.addChild(s, o.z || 0);
        var acts = [cc.scaleTo(t, base * (o.s1 === undefined ? 1.2 : o.s1)), cc.fadeOut(t)];
        if (o.spin) acts.push(cc.rotateBy(t, o.spin));
        if (o.dy) acts.push(cc.moveBy(t, o.dx || 0, o.dy));
        s.runAction(cc.sequence(o.delay ? cc.delayTime(o.delay) : cc.delayTime(0), cc.spawn(acts), cc.removeSelf()));
        return s;
    }
    return { PX: PX, spr: spr, fit: fit, burst: burst };
})();
