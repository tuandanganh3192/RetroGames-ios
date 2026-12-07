// FILE: src/jsGames/DragonCastle/DCView.js
/**
 * DCView — ve the gioi cua DCSim (World) bang sprite 2D. Toa do trong node: 1 o = 80 don vi (DCArt.TILE), goc tren-trai
 * cua san = (0, 0), truc y huong len nen hang z nam o y = -(z * 80). Node scale T / 80 (T = co o tren man).
 *
 * Lop: floor (san + tuong vien, khong che ai), fire (vet lua no: duoi < than < tam, cac manh goi len nhau cho lien
 * mach; nam duoi objs nen cot / khoi dang chay che phan lua tran sang o ben), objs (cot, khoi pha, bom, nhan vat, quai,
 * boss - xep theo hang de ai dung sau cot thi bi cot che: z = hang * 10 + lop), top (diem bay, khoi no).
 * Nhan vat / bom / boss to hon khung atlas (DCView.SC) cho de nhin tren man dien thoai; neo chan giu nguyen.
 * Hieu ung theo su kien (bang eventFx.ts cua ban 3D, ve bang chinh art da duyet): gach vo bay manh (debris), sao toe khi
 * nhat do / mo cong / qua man (sparkle), loe cong sang khi no / trung don (impact), bom nay khi dat, ten vat pham bay len.
 * Sprite hieu ung lay tu kho (_pool) theo ten khung: tao lan dau, xong viec thi an di cho lan sau, khong tao moi khung.
 * Moi thuc the giu mot sprite theo id, chi setSpriteFrame khi doi ten khung (khong tra cache moi khung). Bong ngoai bong
 * khien ve bang DrawNode MOT lan luc tao roi chi setPosition / setScale (ve lai DrawNode moi khung lam sap JSB).
 */
var DCView = cc.Node.extend({
    ctor: function (T) {
        this._super();
        this.U = DCArt.TILE;
        this.setScale(T / this.U);
        this.floor = new cc.Node();
        this.fire = new cc.Node();
        this.objs = new cc.Node();
        this.top = new cc.Node();
        this.addChild(this.floor, -10);
        this.addChild(this.fire, -5);
        this.addChild(this.objs, 0);
        this.addChild(this.top, 10);
        this._reset();
    },

    _reset: function () {
        this._ents = {};
        this._soft = {};
        this._burning = [];
        this._fx = [];
        this._seen = 0;
        this._exit = null;
        this._bonus = {};
        this._bombPose = {};
        this._warp = {};
        this._pool = {};
        this.win = false;
        this.warpAt = null;
        // vong ve moi khung khong tao rac: danh sach thuc the song song voi _ents (khong for-in moi khung), khoi gach
        // nhay sang, khung hiep si / tam lua trum dung lai; bang ten ghep xoa theo man (DCView.nm)
        this._list = [];
        this._glows = [];
        this._kf = { f: null, flip: false };
        this._far = { left: 0, right: 0, up: 0, down: 0 };
        DCView._nm = [{}, {}, {}];
    },

    /** Dung lai toan bo o canh cho man moi. round = 1..8. */
    build: function (world, round) {
        this.floor.removeAllChildren(true);
        this.fire.removeAllChildren(true);
        this.objs.removeAllChildren(true);
        this.top.removeAllChildren(true);
        this._reset();
        var th = 't_' + DCArt.THEMES[round - 1] + '_';
        this._th = th;
        var g = world.grid, W = g.width, H = g.height, U = this.U;
        this.gw = W; this.gh = H;
        for (var z = 0; z < H; z++) {
            for (var x = 0; x < W; x++) {
                var t = g.tiles[z * W + x];
                var border = x === 0 || z === 0 || x === W - 1 || z === H - 1;
                if (border) {
                    this._wall(x, z, W, H, th);
                    continue;
                }
                var h = ((x * 73856093) ^ (z * 19349663)) >>> 0;
                var fl = DCArt.sprite(th + ((h % 100) < 18 ? 'floorB' : 'floorA'));
                fl.setAnchorPoint(0, 1);
                fl.setPosition(x * U, -z * U);
                this.floor.addChild(fl);
                if (t === 1) {
                    var p = DCArt.sprite(th + 'pillar');
                    p.setAnchorPoint(0.5, 0);
                    p.setPosition(x * U + U / 2, -(z + 1) * U);
                    this.objs.addChild(p, z * 10 + 5);
                } else if (t === 2) {
                    this._softAt(x, z);
                }
            }
        }
    },

    _wall: function (x, z, W, H, th) {
        var U = this.U, sp;
        var corner = (x === 0 || x === W - 1) && (z === 0 || z === H - 1);
        if (corner) sp = DCArt.sprite(th + 'wall_corner');
        else if (z === 0 || z === H - 1) sp = DCArt.sprite(th + 'wall_top');
        else sp = DCArt.sprite(th + 'wall_side');
        sp.setAnchorPoint(0.5, 0.5);
        sp.setPosition(x * U + U / 2, -z * U - U / 2);
        if (corner) {
            sp.setFlippedX(x === W - 1);
            sp.setFlippedY(z === H - 1);
        } else if (z === H - 1) sp.setFlippedY(true);
        else if (x === W - 1) sp.setFlippedX(true);
        this.floor.addChild(sp);
    },

    _softAt: function (x, z) {
        var U = this.U;
        var s = DCArt.sprite(this._th + 'soft');
        s.setAnchorPoint(0.5, 0);
        s.setPosition(x * U + U / 2, -(z + 1) * U);
        this.objs.addChild(s, z * 10 + 5);
        this._soft[z * this.gw + x] = s;
    },

    cx: function (x) { return x * this.U + this.U / 2; },
    /**
     * Thanh mau boss (HUD, hang tuong tren cung) bi che: hinh dung chan o (x, y) toa do view, cao h o, dinh chui qua day vung
     * thanh (_covY) va nam trong khoang ngang (_covX0.._covX1, da cong nua be ngang hinh) -> this.cover. DCPlay dat vung truoc
     * moi lan sync; chi so sanh so, khong tao object moi khung.
     */
    _cov: function (x, y, h) {
        if (this._covOn && y + h * this.U > this._covY && x > this._covX0 && x < this._covX1) this.cover = true;
    },
    cy: function (z) { return -(z * this.U + this.U / 2); },
    /** chan nhan vat: giua o lech xuong 0,32 o */
    fy: function (z) { return -(z * this.U + this.U / 2) - this.U * 0.32; },

    _setF: function (sp, name) {
        if (sp._f === name) return;
        var f = DCArt.frame(name);
        if (!f) return;
        sp._f = name;
        sp.setSpriteFrame(f);
    },

    _ent: function (key, first, z, layer, sc) {
        var e = this._ents[key];
        if (!e) {
            var sp = DCArt.sprite(first);
            sp._f = first;
            sp.setAnchorPoint(0.5, 0);
            sp._sc = sc || 1;
            if (sc) sp.setScale(sc);
            (layer || this.objs).addChild(sp, z || 0);
            e = { sp: sp, mark: 0, key: key };
            this._ents[key] = e;
            this._list.push(e);
        }
        e.mark = this._seen;
        return e;
    },

    _bubble: function (key, r, rgb) {
        var e = this._ents[key];
        if (!e) {
            var d = new cc.DrawNode();
            d.drawDot(cc.p(0, 0), r, cc.color(rgb[0], rgb[1], rgb[2], 64));
            d.drawDot(cc.p(0, 0), r * 0.82, cc.color(rgb[0], rgb[1], rgb[2], 40));
            d.drawDot(cc.p(-r * 0.38, r * 0.42), r * 0.16, cc.color(255, 255, 255, 120));
            this.objs.addChild(d, 0);
            e = { sp: d, mark: 0, key: key };
            this._ents[key] = e;
            this._list.push(e);
        }
        e.mark = this._seen;
        return e;
    },

    _drop: function () {
        var L = this._list;
        for (var i = L.length - 1; i >= 0; i--) {
            var e = L[i];
            if (this._ents[e.key] === e) {
                if (e.mark === this._seen) continue;
                e.sp.removeFromParent(true);
                delete this._ents[e.key];
            }
            // da go (hoac _corpse da lay di): rut khoi danh sach bang cach dua phan tu cuoi vao cho
            L[i] = L[L.length - 1];
            L.length--;
        }
    },

    _tint: function (sp, kind) {
        var key = kind === 1 ? 0xffe46e : kind === 2 ? 0xff786e : kind === 3 ? 0xffaa50 : 0xffffff;
        if (sp._tint === key) return;
        sp._tint = key;
        sp.setColor(cc.color(key >> 16, (key >> 8) & 255, key & 255));
    },

    // ------------------------------------------------------------------ events
    onEvents: function (world, events) {
        for (var i = 0; i < events.length; i++) {
            var ev = events[i], c;
            switch (ev.type) {
            case 'SoftBlockDestroyed':
                c = ev.cell;
                var s = this._soft[c.z * this.gw + c.x];
                if (s) {
                    delete this._soft[c.z * this.gw + c.x];
                    if (s._glow) { s._glow.removeFromParent(true); s._glow = null; }
                    s._blink = false;
                    this._burning.push({ sp: s, t0: world.tick });
                    this._setF(s, this._th + 'burn1');
                    s.setOpacity(255);
                }
                this._debris(c.x, c.z, world.tick);
                break;
            case 'BombExploded':
                this._impactAt('fl2_c', this.cx(ev.cell.x), this.cy(ev.cell.z), 1.5, world.tick, 11, this.top, 1);
                break;
            case 'ItemRevealed':
                this._stars(ev.cell.x, ev.cell.z, 5, world.tick, null, 0.7);
                break;
            case 'ExitOpened':
                this._stars(ev.cell.x, ev.cell.z, 12, world.tick, null, 1.1);
                break;
            case 'StageCleared':
                this._startWarp(world);
                break;
            case 'PlayerDied':
                var pe = this._ents['p_' + ev.playerId];
                if (pe) this._flash(pe.sp, world.tick, 14);
                break;
            case 'BossHit':
                var be = this._ents['b_' + ev.bossId];
                if (be) this._flash(be.sp, world.tick, 10);
                break;
            case 'HiddenItemBlinkStart':
                // het quai ma vat pham chua lo: khoi giau vat pham nhay sang (ban goc: khoi giau CUA khong nhay)
                c = ev.cell;
                var hs = this._soft[c.z * this.gw + c.x];
                if (hs && !hs._glow) {
                    hs._blink = world.tick;
                    var gl = DCArt.sprite(this._th + 'soft');
                    var hz = hs.getContentSize();
                    gl.setPosition(hz.width / 2, hz.height / 2);
                    gl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
                    gl.setOpacity(0);
                    hs.addChild(gl, 1);
                    hs._glow = gl;
                    this._glows.push(hs);
                    this._stars(c.x, c.z, 6, world.tick, [255, 240, 150], 0.6);
                }
                break;
            case 'EnemyKilled':
                var cp = this._corpse('e_' + ev.enemyId, 'e_' + ev.kind + '_5', world.tick, 54);
                if (cp) this._flash(cp, world.tick, 12);
                break;
            case 'BossKilled':
                this._bossDeath(world, ev);
                break;
            case 'ScoreAwarded':
                // points da la tong (nhan he so chuoi no); diem thuong bi mat cung di qua day nen khong ve rieng BonusAwarded
                if (ev.points > 0) this.popup(ev.cell.x, ev.cell.z, String(ev.points), world.tick, ev.reason === 'bonus' ? [255, 236, 120] : null);
                break;
            case 'BossTeleport':
                this._warp[ev.bossId] = world.tick;
                this._puff(ev.from.x, ev.from.z, world.tick);
                break;
            case 'BombPlaced':
                this._bombPose[ev.ownerId] = world.tick;
                break;
            case 'ItemCollected':
                this._stars(ev.cell.x, ev.cell.z, 9, world.tick, null, 1);
                if (DCView.ITEM_NAMES[ev.kind]) this.popup(ev.cell.x, ev.cell.z, DCView.ITEM_NAMES[ev.kind], world.tick, [255, 236, 120], 24, 18);
                break;
            default:
                break;
            }
        }
    },

    popup: function (x, z, text, tick, color, size, dy) {
        var lb = DCArt.label(text, size || 26, { color: color || [255, 255, 255] });
        var y0 = this.cy(z) + 20 + (dy || 0);
        lb.setPosition(this.cx(x), y0);
        this.top.addChild(lb, 5);
        this._fx.push({ node: lb, t0: tick, life: 60, kind: 'rise', y0: y0, s0: lb.getScale() });
    },

    /** Sprite hieu ung tu kho (cung khung, cung lop); reset ve mac dinh. */
    _take: function (frame, layer, z) {
        var key = frame + '@' + (layer === this.objs ? 'o' : 't');
        var pool = this._pool[key] || (this._pool[key] = []);
        var sp = pool.pop();
        if (!sp) {
            sp = DCArt.sprite(frame);
            sp._pk = key;
            layer.addChild(sp, z || 0);
        } else {
            sp.setVisible(true);
            sp.setLocalZOrder(z || 0);
        }
        sp.setOpacity(255);
        sp.setRotation(0);
        sp.setScale(1);
        sp.setColor(cc.color(255, 255, 255));
        return sp;
    },

    _give: function (sp) {
        if (!sp._pk) { sp.removeFromParent(true); return; }
        sp.setVisible(false);
        (this._pool[sp._pk] || (this._pool[sp._pk] = [])).push(sp);
    },

    /** Gach vo: 5 manh cua chinh o gach theme bay len roi roi, xoay. */
    _debris: function (x, z, tick) {
        var f = this._th + 'soft';
        for (var i = 0; i < 5; i++) {
            var sp = this._take(f, this.top, 2);
            if (sp.getAnchorPoint().y !== 0.5) sp.setAnchorPoint(0.5, 0.5);
            var sc = 0.2 + Math.random() * 0.12, a = (i / 5) * Math.PI * 2 + Math.random() * 0.8;
            sp.setScale(sc);
            sp.setPosition(this.cx(x) + Math.cos(a) * 14, this.cy(z) + 10 + Math.sin(a) * 10);
            this._fx.push({ node: sp, t0: tick, life: 30 + ((Math.random() * 8) | 0), kind: 'fly', pool: true,
                vx: Math.cos(a) * (2.5 + Math.random() * 3), vy: 4 + Math.random() * 4.5, g: 0.5, vr: (Math.random() - 0.5) * 26,
                x: sp.getPositionX(), y: sp.getPositionY() });
        }
    },

    /** Sao toe tu tam o (anh ui_ico_star), mau tint tuy chon. */
    _stars: function (x, z, n, tick, tint, power) {
        for (var i = 0; i < n; i++) {
            var sp = this._take('ui_ico_star', this.top, 6);
            var a = (i / n) * Math.PI * 2 + Math.random() * 0.5, v = (3 + Math.random() * 3) * (power || 1);
            sp.setScale(0.2 + Math.random() * 0.14);
            if (tint) sp.setColor(cc.color(tint[0], tint[1], tint[2]));
            sp.setPosition(this.cx(x), this.cy(z) + 6);
            this._fx.push({ node: sp, t0: tick, life: 24 + ((Math.random() * 10) | 0), kind: 'fly', pool: true,
                vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, g: 0.12, drag: 0.93, vr: (Math.random() - 0.5) * 20,
                x: sp.getPositionX(), y: sp.getPositionY() });
        }
    },

    /** Loe sang cong (blend ONE): ban sao sang de len sprite, to ra roi tat dan. */
    _flash: function (src, tick, life) {
        var name = src._f;
        if (!name || !src.getParent()) return;
        var sp = this._take(name, src.getParent() === this.objs ? this.objs : this.top, src.getLocalZOrder() + 1);
        sp.setAnchorPoint(src.getAnchorPoint());
        sp.setPosition(src.getPosition());
        sp.setFlippedX(src.isFlippedX ? src.isFlippedX() : false);
        sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        // getScale() cua cc.Node assert khi scaleX != scaleY (hiep si dang nhun): doc rieng tung truc
        var s0 = src.getScaleX();
        sp.setScale(s0);
        this._fx.push({ node: sp, t0: tick, life: life, kind: 'pop', pool: true, s0: s0, grow: 0.25, a0: 230 });
    },

    _impactAt: function (frame, x, y, s0, tick, life, layer, z) {
        var sp = this._take(frame, layer, z);
        sp.setPosition(x, y);
        sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        sp.setScale(s0);
        this._fx.push({ node: sp, t0: tick, life: life, kind: 'pop', pool: true, s0: s0, grow: -0.45, a0: 255 });
    },

    _puff: function (x, z, tick) {
        var sp = DCArt.sprite('wm_tele_2');
        sp.setAnchorPoint(0.5, 0);
        sp.setPosition(this.cx(x), this.fy(z));
        this.top.addChild(sp, 3);
        this._fx.push({ node: sp, t0: tick, life: 24, kind: 'fade' });
    },

    _corpse: function (key, frame, tick, life) {
        var e = this._ents[key];
        var x, y, z;
        var sc = 1;
        if (e) {
            x = e.sp.getPositionX(); y = e.sp.getPositionY(); z = e.sp.getLocalZOrder(); sc = e.sp._sc || 1;
            e.sp.removeFromParent(true);
            delete this._ents[key];
        } else return;
        var sp = DCArt.sprite(frame);
        sp.setAnchorPoint(0.5, 0);
        sp.setPosition(x, y);
        sp.setScale(sc);
        sp._f = frame;
        this.objs.addChild(sp, z);
        this._fx.push({ node: sp, t0: tick, life: life, kind: 'blink' });
        return sp;
    },

    _bossDeath: function (world, ev) {
        var b = null;
        for (var i = 0; i < world.bosses.length; i++) if (world.bosses[i].id === ev.bossId) b = world.bosses[i];
        var frame = { arion: 'ar_head_2', bubbles: 'ow_hit', 'bubbles-cloud': 'cl_2', warpman: 'wm_die', 'warp-child': 'wc_hit',
            spidfire: 'sp_die', 'black-bomber': 'dk_shield', 'bomber-guard': null }[ev.kind];
        if (ev.kind === 'bomber-guard') frame = 'g' + this._guardColor(world, ev.bossId) + '_die';
        if (ev.kind === 'black-bomber') frame = 'dk_down_1';
        this._corpse('b_' + ev.bossId, frame, world.tick, ev.kind === 'black-bomber' ? 150 : 72);
        if (b && b.kind === 'arion') {
            for (var s = 1; s < 8; s++) {
                var se = this._ents['b_' + ev.bossId + '_s' + s];
                if (se) { this._corpse('b_' + ev.bossId + '_s' + s, se.sp._f, world.tick, 72); }
            }
        }
        var big = ev.kind === 'black-bomber' || ev.kind === 'bubbles' || ev.kind === 'spidfire' || ev.kind === 'warpman';
        var n = big ? 5 : 2;
        for (var k = 0; k < n; k++) {
            var px = ev.cell.x + (k === 0 ? 0 : (Math.cos(k * 2.1) * 0.8));
            var pz = ev.cell.z + (k === 0 ? 0 : (Math.sin(k * 2.1) * 0.6));
            var sp = DCArt.sprite('fl2_c');
            sp.setPosition(this.cx(px), this.cy(pz));
            this.top.addChild(sp, 2);
            this._fx.push({ node: sp, t0: world.tick + k * 9, life: 26, kind: 'pop', s0: big ? 1.2 : 0.8 });
            sp.setVisible(false);
        }
    },

    /**
     * Ha boss chinh cuoi (DCPlay._bossVictory): xac boss (+ moi dot ran) loe sang, 12 qua no noi tren than (ran: chay tu
     * dau xuong duoi qua tung dot; boss to: xoan trong vong ~0,7 o quanh tam), sao vang toe. Tra ve cac diem than (o san).
     */
    bossVictory: function (world, ev) {
        var t0 = world.tick, b = null, i, k, pts = [];
        for (i = 0; i < world.bosses.length; i++) if (world.bosses[i].id === ev.bossId) b = world.bosses[i];
        if (b && b.kind === 'arion' && b.segments && b.segments.length) {
            pts.push({ x: b.pos.x, z: b.pos.z });
            for (i = 0; i < b.segments.length; i++) pts.push({ x: b.segments[i].pos.x, z: b.segments[i].pos.z });
        } else pts.push({ x: ev.cell.x, z: ev.cell.z });
        for (i = 0; i < this._fx.length; i++) {
            var f = this._fx[i];
            if (f.kind === 'blink' && f.t0 === t0 && f.node._f) this._flash(f.node, t0, 30);
        }
        this._stars(pts[0].x, pts[0].z, 26, t0, [255, 226, 90], 1.8);
        for (k = 0; k < 12; k++) {
            var p = pts[k % pts.length], x = p.x, z = p.z;
            if (pts.length === 1) { var a = k * 2.4, r = 0.15 + (k % 4) * 0.18; x += Math.cos(a) * r; z += Math.sin(a) * r * 0.8; }
            var sp = DCArt.sprite('fl2_c');
            sp.setPosition(this.cx(x), this.cy(z));
            this.top.addChild(sp, 2);
            this._fx.push({ node: sp, t0: t0 + 4 + k * 4, life: 26, kind: 'pop', s0: pts.length > 1 ? 0.9 + (k % 2) * 0.25 : 0.9 + (k % 3) * 0.3 });
            sp.setVisible(false);
        }
        return pts;
    },

    _guardColor: function (world, id) {
        var n = 0;
        for (var i = 0; i < world.bosses.length; i++) {
            var b = world.bosses[i];
            if (b.kind !== 'bomber-guard') continue;
            if (b.id === id) return n % 4;
            n++;
        }
        return 0;
    },

    // ------------------------------------------------------------------ per frame
    sync: function (world) {
        var tick = world.tick, i;
        this._seen++;
        this._syncBurning(tick);
        this._syncExit(world, tick);
        this._syncItems(world, tick);
        this._syncBombs(world, tick);
        this._syncFlames(world, tick);
        this._syncPlayers(world, tick);
        this._syncEnemies(world, tick);
        this._syncBosses(world, tick);
        this._drop();
        this._syncFx(tick);
        var gs = this._glows;
        for (i = gs.length - 1; i >= 0; i--) {
            var s = gs[i];
            if (s._glow) s._glow.setOpacity(Math.round(DCView.BLINK_GLOW * (0.5 - 0.5 * Math.cos((tick - s._blink) * DCView.BLINK_SPEED))));
            else { gs[i] = gs[gs.length - 1]; gs.length--; }
        }
    },

    _syncBurning: function (tick) {
        for (var i = this._burning.length - 1; i >= 0; i--) {
            var b = this._burning[i], d = tick - b.t0;
            if (d >= 30) {
                b.sp.removeFromParent(true);
                this._burning.splice(i, 1);
                continue;
            }
            this._setF(b.sp, DCView.nm(this._th, d < 10 ? 'burn1' : d < 20 ? 'burn2' : 'burn3'));
            if (d > 22) b.sp.setOpacity(255 - (d - 22) * 28);
        }
    },

    _syncExit: function (world, tick) {
        var ex = world.exit;
        if (!ex || !ex.revealed || !ex.cell) return;
        var e = this._ent('exit', 'gate_1', ex.cell.z * 10 + 1);
        e.sp.setPosition(this.cx(ex.cell.x), -(ex.cell.z + 1) * this.U + 4);
        this._setF(e.sp, ex.open ? DCView.nm('gate_', this.warpAt !== null ? 2 + ((tick >> 1) % 3) : 2 + ((tick >> 3) % 3)) : 'gate_1');
        if (this.warpAt !== null) {
            // cua hut: phong nhe theo nhip xoay, nhanh dan
            var wt = tick - this.warpAt;
            e.sp.setScale(1 + 0.06 * Math.sin(wt * (0.25 + wt * 0.006)) * Math.min(1, wt / 12));
        }
    },

    /** Qua man: hiep si bi cuon vao cua (xoay, nho dan, hut vao tam cua) + sao xoay tron oc vao tam cua. */
    _startWarp: function (world) {
        if (this.warpAt !== null) return;
        var ex = world.exit, pl = world.players[0];
        if (!ex || !ex.cell || !pl) return;
        this.win = true;
        this.warpAt = world.tick;
        this._warpDone = false;
        this._warp0 = { x: this.cx(pl.pos.x), y: this.fy(pl.pos.z) };
        this._warpC = { x: this.cx(ex.cell.x), y: this.cy(ex.cell.z) + DCView.WARP.lift };
        var W = DCView.WARP;
        for (var i = 0; i < W.motes; i++) {
            var sp = this._take('ui_ico_star', this.top, 6);
            var gold = i & 1;
            if (gold) sp.setColor(cc.color(255, 214, 120));            // sao vang goc + vang cam (to xanh lam len sao vang ra xanh la)
            sp.setScale(0.01);
            sp.setVisible(false);
            this._fx.push({ node: sp, t0: world.tick + i * W.stagger, life: W.ticks - 4 + (i % 3) * 3, kind: 'swirl', pool: true,
                cx: this._warpC.x, cy: this._warpC.y, a0: (i / W.motes) * Math.PI * 2, r0: W.radius * (0.8 + 0.4 * ((i * 7) % 5) / 4),
                s0: 0.2 + 0.1 * ((i * 3) % 4) / 3 });
        }
    },

    /** Khung + vi tri hiep si dang bi cuon: tra ve false khi khong o pha cuon. */
    _warpKnight: function (sp, tick) {
        if (this.warpAt === null) return false;
        var W = DCView.WARP, wt = tick - this.warpAt;
        var k = Math.min(1, wt / W.ticks), e = k * k;
        // xoay tai cho bang khung huong, nhanh dan (xuong -> phai -> len -> trai)
        if (wt === 0) this._tint(sp, 0);
        var turn = Math.floor(wt / 6 + wt * wt / 160) % 4;
        var f = ['k_down_1', 'k_right_1', 'k_up_1', 'k_right_1'][turn];
        this._setF(sp, f);
        var fl = turn === 3;
        if (sp._flip !== fl) { sp._flip = fl; sp.setFlippedX(fl); }
        sp.setPosition(this._warp0.x + (this._warpC.x - this._warp0.x) * e, this._warp0.y + (this._warpC.y - this._warp0.y) * e);
        var sc = sp._sc * Math.max(0, 1 - e);
        sp.setScaleX(sc);
        sp.setScaleY(sc);
        sp.setOpacity(k < 0.7 ? 255 : Math.round(255 * Math.max(0, 1 - (k - 0.7) / 0.3)));
        if (k >= 1 && !this._warpDone) {
            this._warpDone = true;
            sp.setVisible(false);
            var ex = this._ents.exit;
            if (ex) this._flash(ex.sp, tick, 18);
            var c = this._warpC;
            for (var i = 0; i < 16; i++) {
                var st = this._take('ui_ico_star', this.top, 6);
                var a = (i / 16) * Math.PI * 2, v = 4 + (i % 3) * 1.5;
                st.setScale(0.22 + (i % 4) * 0.04);
                if (i & 1) st.setColor(cc.color(255, 214, 120));
                st.setPosition(c.x, c.y);
                this._fx.push({ node: st, t0: tick, life: 26 + (i % 5) * 2, kind: 'fly', pool: true,
                    vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1, g: 0.1, drag: 0.92, vr: 14, x: c.x, y: c.y });
            }
        }
        return true;
    },

    _syncItems: function (world, tick) {
        var it = world.items, i;
        for (i = 0; i < it.length; i++) {
            var m = it[i];
            var e = this._ent(DCView.nm('i_', m.id), DCView.nm('it_', m.kind), m.cell.z * 10 + 1);
            if (e.sp.getAnchorPoint().y !== 0.5) e.sp.setAnchorPoint(0.5, 0.5);
            var bob = Math.sin((tick + m.id * 13) * 0.12) * 3;
            e.sp.setPosition(this.cx(m.cell.x), this.cy(m.cell.z) + bob);
            var age = tick - (m.revealedTick || 0);
            e.sp.setOpacity(age < 30 && ((age >> 2) & 1) ? 120 : 255);
        }
        var pend = world.score && world.score.bonus ? world.score.bonus.pending : null;
        if (pend) {
            for (var kind in pend) {
                var c = pend[kind];
                if (!c) continue;
                var b = this._ent('bn_' + kind, 'bn_' + kind, c.z * 10 + 1);
                if (b.sp.getAnchorPoint().y !== 0.5) b.sp.setAnchorPoint(0.5, 0.5);
                b.sp.setPosition(this.cx(c.x), this.cy(c.z) + Math.sin(tick * 0.15) * 4);
                b.sp.setScale(1 + Math.sin(tick * 0.2) * 0.05);
            }
        }
    },

    _syncBombs: function (world, tick) {
        var bs = world.bombs;
        for (var i = 0; i < bs.length; i++) {
            var b = bs[i];
            var e = this._ent(DCView.nm('bomb_', b.id), 'bomb_1', b.cell.z * 10 + 2, null, DCView.SC.bomb);
            e.sp.setPosition(this.cx(b.cell.x), -(b.cell.z + 1) * this.U + 6);
            if (b.remote) {
                this._setF(e.sp, 'bomb_remote');
                e.sp.setScale(e.sp._sc * (1 + Math.sin(tick * DCView.BOMB_REMOTE_W) * 0.05));
            } else {
                var R = DCView.BOMB_RATE, rate = b.fuseTicks < 50 ? R[2] : b.fuseTicks < 100 ? R[1] : R[0];
                var n = Math.floor((tick - b.placedTick) / rate) % 4;
                this._setF(e.sp, DCView.nm('bomb_', n === 3 ? 2 : n + 1));
                e.sp.setScale(e.sp._sc * (1 + (n === 1 ? 0.06 : n === 2 ? -0.04 : 0)) * DCView.popScale(tick - b.placedTick));
                // sap no: chop do
                this._tint(e.sp, b.fuseTicks < 40 && ((tick >> 2) & 1) ? 2 : 0);
            }
        }
    },

    _stageOf: function (age, total) {
        var p = total > 0 ? age / total : 1;
        return p < 0.18 ? 1 : p < 0.55 ? 2 : p < 0.82 ? 3 : 4;
    },

    /**
     * Mot manh lua (c tam / b than / t duoi) o lop fire, dat sat nhau ti le 1: khung da lam lien mach o tools/dc/flames.py
     * (than lap vong 80 px, tam va duoi bat dau / ket thuc dung mat cat than). Than doc xoay 90 do; duoi trai lat ngang,
     * duoi xuong xoay 90, duoi len xoay 90 + lat ngang (guong cua duoi xuong) de gap than dung mat cat.
     */
    _flamePiece: function (key, pre, s, part, dir, cell) {
        var e = this._ents[key], F = DCView.FLAME;
        var name = DCView.nm(pre, s, '_', part);
        if (!e) {
            e = this._ent(key, name, 0, this.fire);
            e.sp.setAnchorPoint(0.5, 0.5);
        } else e.mark = this._seen;
        this._setF(e.sp, name);
        var x = this.cx(cell.x), y = this.cy(cell.z);
        if (part === 't') {
            if (dir === 'right') x -= F.back; else if (dir === 'left') x += F.back;
            else if (dir === 'up') y -= F.back; else if (dir === 'down') y += F.back;
        }
        e.sp.setPosition(x, y);
        if (e.sp._part !== part) {
            e.sp._part = part;
            e.sp.setLocalZOrder(part === 'c' ? 3 : part === 'b' ? 2 : 1);
            e.sp.setScaleX(part === 'c' ? F.c : part === 'b' ? F.b : F.t);
            e.sp.setScaleY(part === 'c' ? F.c : F.thick);
        }
        var rot = 0, fx = false;
        if (part === 'b') rot = (dir === 'up' || dir === 'down') ? 90 : 0;
        else if (part === 't') {
            // duoi len = duoi xuong lat guong (xoay 90 + lat ngang), KHONG xoay -90: xoay -90 dao mat cat dai lua nen
            // gap than (xoay 90) bi lech mep tren / duoi
            if (dir === 'left') fx = true;
            else if (dir === 'up') { rot = 90; fx = true; }
            else if (dir === 'down') rot = 90;
        }
        if (e.sp._rot !== rot) { e.sp._rot = rot; e.sp.setRotation(rot); }
        if (e.sp._fx !== fx) { e.sp._fx = fx; e.sp.setFlippedX(fx); }
        return e;
    },

    _syncFlames: function (world, tick) {
        var fl = world.flames;
        for (var i = 0; i < fl.length; i++) {
            var f = fl[i];
            var age = tick - f.spawnedTick, total = age + f.ticksLeft;
            var s = this._stageOf(age, total);
            var part = f.dir === null ? 'c' : (f.tip ? 't' : 'b');
            this._flamePiece(DCView.nm('f_', f.id), 'fl', s, part, f.dir, f.cell);
        }
    },

    /** Khung hiep si: ghi vao this._kf (mot object dung lai, khong tao moi moi khung) roi tra ve no. */
    _knightFrame: function (p, tick) {
        var kf = this._kf;
        kf.flip = false;
        if (!p.alive) {
            var d = p.diedAtTick === null ? 999 : tick - p.diedAtTick;
            kf.f = d < 14 ? 'k_die_1' : d < 42 ? 'k_die_2' : d < 74 ? 'k_die_3' : 'k_die_4';
            return kf;
        }
        if (this.win) { kf.f = 'k_win'; return kf; }
        var dir = p.facing, base = dir === 'left' ? 'right' : dir;
        if (p.moving) { kf.flip = dir === 'left'; kf.f = DCView.nm('k_', base, '_', ((tick / 7) | 0) % 4 + 1); return kf; }
        // KHONG dung khung k_bomb (hiep si cam bom): bom that hien cung luc nen nhin ra 2 qua bom (anh che 29/10);
        // dat bom chi con nhip lun nguoi (_syncPlayers) + bom nay ra (DCView.popScale)
        if (dir === 'down') { kf.f = (((tick / 34) | 0) % 2) ? 'k_idle_2' : 'k_idle_1'; return kf; }
        kf.flip = dir === 'left';
        kf.f = DCView.nm('k_', base, '_1');
        return kf;
    },

    _syncPlayers: function (world, tick) {
        var ps = world.players;
        for (var i = 0; i < ps.length; i++) {
            var p = ps[i];
            var e = this._ent(DCView.nm('p_', p.id), 'k_idle_1', 0, null, DCView.SC.knight);
            if (p.alive && this._warpKnight(e.sp, tick)) { e.sp.setLocalZOrder(Math.round(p.pos.z * 10) + 6); continue; }
            var kf = this._knightFrame(p, tick);
            this._setF(e.sp, kf.f);
            if (e.sp._flip !== kf.flip) { e.sp._flip = kf.flip; e.sp.setFlippedX(kf.flip); }
            e.sp.setPosition(this.cx(p.pos.x), this.fy(p.pos.z) + (this.win ? Math.abs(Math.sin(tick * 0.2)) * 10 : 0));
            if (p.alive) this._cov(this.cx(p.pos.x), this.fy(p.pos.z), DCView.COVER_H.knight);
            // buoc di nhun nhay nhe (gian doc / ep ngang) cho co hon; dat bom thi lun xuong mot nhip
            var bob = p.alive && p.moving ? Math.sin(tick * 0.45) * 0.035 : 0;
            var bp0 = this._bombPose[p.id], squash = bp0 !== undefined && tick - bp0 < 8 ? Math.sin((tick - bp0) / 8 * Math.PI) * 0.08 : 0;
            e.sp.setScaleX(e.sp._sc * (1 - bob * 0.5 + squash));
            e.sp.setScaleY(e.sp._sc * (1 + bob - squash));
            e.sp.setLocalZOrder(Math.round(p.pos.z * 10) + 6);
            if (p.alive && p.fireSuitTicks > 0) this._tint(e.sp, (tick >> 2) & 1 ? 3 : 0);
            else this._tint(e.sp, 0);
            if (!p.alive && p.diedAtTick !== null && tick - p.diedAtTick > 120) e.sp.setOpacity(Math.max(0, 255 - (tick - p.diedAtTick - 120) * 8));
            else e.sp.setOpacity(255);
            this.focus = p.pos;
        }
    },

    _syncEnemies: function (world, tick) {
        var es = world.enemies;
        var defs = DCSim.enemies.ENEMIES;
        for (var i = 0; i < es.length; i++) {
            var m = es[i];
            if (!m.alive) continue;
            var key = DCView.nm('e_', m.id);
            var e = this._ent(key, DCView.nm('e_', m.kind, '_1'), 0, null, DCView.SC.enemy);
            var n = (((tick + m.id * 5) / 8) | 0) % 4 + 1;
            this._setF(e.sp, DCView.nm('e_', m.kind, '_', n));
            var flip = m.dir === 'left';
            if (e.sp._flip !== flip) { e.sp._flip = flip; e.sp.setFlippedX(flip); }
            e.sp.setPosition(this.cx(m.pos.x), this.fy(m.pos.z) + 4);
            this._cov(this.cx(m.pos.x), this.fy(m.pos.z), DCView.COVER_H.enemy);
            e.sp.setLocalZOrder(Math.round(m.pos.z * 10) + 6);
            var ghost = defs[m.kind] && defs[m.kind].passesSoft;
            var op = ghost ? 205 : 255;
            if (m.invulnTicks > 0 && ((tick >> 2) & 1)) op = 90;
            e.sp.setOpacity(op);
        }
    },

    _hitTint: function (b) {
        if (b.maxHp <= 1) return 0;
        var lost = b.maxHp - b.hp;
        if (lost <= 0) return 0;
        if (b.maxHp <= 3) return lost >= 2 ? 2 : 1;
        return b.hp / b.maxHp > 0.5 ? 1 : 2;
    },

    _syncBosses: function (world, tick) {
        var bs = world.bosses;
        for (var i = 0; i < bs.length; i++) {
            var b = bs[i];
            if (!b.alive) continue;
            var key = DCView.nm('b_', b.id);
            var flip = b.dir === 'left', name, z = Math.round(b.pos.z * 10) + 6, lift = 0, scale = 1, rot = 0;
            var hit = b.invulnTicks > 0;
            var anim = (((tick + b.id * 7) / 8) | 0) % 4 + 1;
            var warpAge = this._warp[b.id] === undefined ? 999 : tick - this._warp[b.id];
            switch (b.kind) {
            case 'arion':
                this._syncArion(b, tick, key);
                continue;
            case 'bubbles':
                name = hit ? 'ow_hit' : DCView.nm('ow_', anim);
                lift = 10 + Math.sin(tick * 0.08 + b.id) * 8;
                break;
            case 'bubbles-cloud':
                name = DCView.nm('cl_', (((tick + b.id * 11) / 10) | 0) % 3 + 1);
                lift = 18 + Math.sin(tick * 0.1 + b.id) * 6;
                break;
            case 'warpman':
                name = warpAge < 16 ? 'wm_tele_1' : hit ? 'wm_hit' : DCView.nm('wm_', anim);
                if (warpAge < 20) scale = 0.4 + 0.6 * warpAge / 20;
                break;
            case 'warp-child':
                name = hit ? 'wc_hit' : DCView.nm('wc_', anim);
                if (warpAge < 20) scale = 0.4 + 0.6 * warpAge / 20;
                lift = Math.abs(Math.sin((tick + b.id * 9) * 0.18)) * 10;
                break;
            case 'spidfire':
                name = b.mode === 'flame' ? 'sp_fire' : hit ? 'sp_hit' : DCView.nm('sp_', anim);
                break;
            case 'black-bomber':
                var bp = this._bombPose[b.id];
                var dir = b.dir === 'left' ? 'right' : b.dir;
                if (warpAge < 18) name = 'dk_warp';
                else if (b.mode === 'flame') name = 'dk_fire';
                else if (bp !== undefined && tick - bp < 14) name = 'dk_bomb';
                else name = DCView.nm('dk_', dir, '_', anim);
                if (name === 'dk_fire' || name === 'dk_bomb' || name === 'dk_warp') flip = b.dir === 'left';
                break;
            case 'bomber-guard':
                var c = this._guardColor(world, b.id);
                if (b.mode === 'fireball') {
                    name = DCView.nm('g', c, '_ball_', ((tick / 5) | 0) % 2 + 1);
                    rot = (tick * 18) % 360;
                } else name = DCView.nm('g', c, '_walk_', anim);
                break;
            default:
                name = 'ow_1';
            }
            var e = this._ent(key, name, z, null, DCView.SC.boss);
            this._setF(e.sp, name);
            if (e.sp._flip !== flip) { e.sp._flip = flip; e.sp.setFlippedX(flip); }
            var y = this.fy(b.pos.z) + lift;
            if (rot) { e.sp.setAnchorPoint(0.5, 0.5); y += this.U * 0.5; } else if (e.sp.getAnchorPoint().y !== 0) e.sp.setAnchorPoint(0.5, 0);
            e.sp.setRotation(rot);
            e.sp.setPosition(this.cx(b.pos.x), y);
            this._cov(this.cx(b.pos.x), rot ? y - this.U * 0.5 : y, DCView.COVER_H.boss);
            e.sp.setLocalZOrder(z);
            e.sp.setScale(scale * e.sp._sc);
            this._tint(e.sp, this._hitTint(b));
            e.sp.setOpacity(hit && ((tick >> 2) & 1) ? 110 : 255);
            if (b.shield || b.mode === 'guarded') {
                var big = b.kind === 'black-bomber';
                var bub = this._bubble(DCView.nm(key, '_sh'), big ? 86 : 80, big ? DCView.SHIELD_BIG : DCView.SHIELD);
                bub.sp.setPosition(this.cx(b.pos.x), this.fy(b.pos.z) + (big ? 62 : 60) * DCView.SC.boss);
                bub.sp.setLocalZOrder(z + 1);
                bub.sp.setScale(DCView.SC.boss * (1 + Math.sin(tick * 0.2) * 0.04));
            }
            if (b.flame && b.flame.cells && b.flame.cells.length) this._bossFlame(b, key, tick);
            if (b.shots && b.shots.length) {
                for (var s = 0; s < b.shots.length; s++) {
                    var sh = b.shots[s];
                    var se = this._ent(DCView.nm(key, '_shot', s), 'shot_fire', 0);
                    if (se.sp.getAnchorPoint().y !== 0.5) se.sp.setAnchorPoint(0.5, 0.5);
                    se.sp.setPosition(this.cx(sh.pos.x), this.cy(sh.pos.z));
                    se.sp.setLocalZOrder(Math.round(sh.pos.z * 10) + 7);
                    se.sp.setRotation(DCView.SHOT_ROT[sh.dir] || 0);
                }
            }
        }
    },

    _syncArion: function (b, tick, key) {
        var segs = b.segments;
        var tint = 0;
        for (var i = 0; i < segs.length; i++) {
            var sg = segs[i];
            var prev = i > 0 ? segs[i - 1].pos : null;
            var dir = b.dir;
            if (prev) {
                var dx = prev.x - sg.pos.x, dz = prev.z - sg.pos.z;
                if (Math.abs(dx) + Math.abs(dz) > 0.01) dir = Math.abs(dx) >= Math.abs(dz) ? (dx > 0 ? 'right' : 'left') : (dz > 0 ? 'down' : 'up');
            }
            var name, flip = false, flipY = false;
            if (i === 0) {
                if (dir === 'down') name = 'ar_head_3';
                else if (dir === 'up') name = 'ar_head_4';
                // khung ar_head_1/2 quay mat sang PHAI: lat khi di sang trai (truoc lat khi sang phai = dau nguoc, anh che 30/10)
                else { name = b.mode === 'angry' ? 'ar_head_2' : 'ar_head_1'; flip = dir === 'left'; }
            } else if (i === segs.length - 1) {
                // ar_tail_2 mui nhon chia XUONG = duoi cua ran dang di len; di xuong thi lat doc. ar_tail_1 mui nhon chia sang
                // TRAI = duoi cua ran dang di sang phai (dot truoc ben phai); di sang trai moi lat (truoc lat khi sang phai =
                // mui nhon dam vao than, dau tron o ngoai cung - anh che 30/10 "duoi ran bi nguoc")
                if (dir === 'up' || dir === 'down') { name = 'ar_tail_2'; flipY = dir === 'down'; }
                else { name = 'ar_tail_1'; flip = dir === 'left'; }
            } else {
                name = DCView.nm('ar_body_', (((tick + i * 6) / 9) | 0) % 2 + 1);
                flip = dir === 'right';
            }
            var k = i === 0 ? key : DCView.nm(key, '_s', i);
            var z = Math.round(sg.pos.z * 10) + 6 - (i === 0 ? 0 : 1);
            var e = this._ent(k, name, z, null, DCView.SC.boss);
            // moi xuat hien ca 6 dot cung mot o (vet duong dau ran con ngan): dot con trung cho dot truoc thi an, than duoi ra dan
            var stacked = prev !== null && Math.abs(prev.x - sg.pos.x) + Math.abs(prev.z - sg.pos.z) < 0.3;
            if (e.sp.isVisible() === stacked) e.sp.setVisible(!stacked);
            this._setF(e.sp, name);
            if (e.sp._flip !== flip) { e.sp._flip = flip; e.sp.setFlippedX(flip); }
            if (e.sp._flipY !== flipY) { e.sp._flipY = flipY; e.sp.setFlippedY(flipY); }
            e.sp.setPosition(this.cx(sg.pos.x), this.fy(sg.pos.z) + 6 + Math.sin(tick * 0.15 - i) * 4);
            if (!stacked) this._cov(this.cx(sg.pos.x), this.fy(sg.pos.z), DCView.COVER_H.boss);
            e.sp.setLocalZOrder(z);
            tint = sg.hitStage >= 2 ? 2 : sg.hitStage === 1 ? 1 : 0;
            this._tint(e.sp, tint);
            e.sp.setOpacity(b.invulnTicks > 0 && ((tick >> 2) & 1) ? 120 : 255);
        }
    },

    _bossFlame: function (b, key, tick) {
        var fl = b.flame, cells = fl.cells;
        var pre = b.kind === 'black-bomber' ? 'flG' : 'flB';
        var total = 30, s = this._stageOf(total - Math.min(total, fl.ticksLeft), total);
        var bx = Math.round(b.pos.x), bz = Math.round(b.pos.z);
        var far = this._far;
        far.left = 0; far.right = 0; far.up = 0; far.down = 0;
        var i, c, dx, dz, dir, d;
        for (i = 0; i < cells.length; i++) {
            c = cells[i]; dx = c.x - bx; dz = c.z - bz;
            if (dx === 0 && dz === 0) continue;
            dir = dz === 0 ? (dx > 0 ? 'right' : 'left') : (dz > 0 ? 'down' : 'up');
            d = Math.abs(dx) + Math.abs(dz);
            if (d > far[dir]) far[dir] = d;
        }
        for (i = 0; i < cells.length; i++) {
            c = cells[i]; dx = c.x - bx; dz = c.z - bz;
            var part = 'c';
            dir = null;
            if (dx !== 0 || dz !== 0) {
                dir = dz === 0 ? (dx > 0 ? 'right' : 'left') : (dz > 0 ? 'down' : 'up');
                part = (Math.abs(dx) + Math.abs(dz)) === far[dir] ? 't' : 'b';
            }
            this._flamePiece(DCView.nm(key, '_fl', i), pre, s, part, dir, c);
        }
    },

    _syncFx: function (tick) {
        for (var i = this._fx.length - 1; i >= 0; i--) {
            var f = this._fx[i], d = tick - f.t0;
            if (d < 0) continue;
            if (!f.node.isVisible()) f.node.setVisible(true);
            if (d >= f.life) {
                if (f.pool) this._give(f.node); else f.node.removeFromParent(true);
                this._fx.splice(i, 1);
                continue;
            }
            var p = d / f.life;
            if (f.kind === 'fly') {
                f.vy -= f.g || 0;
                if (f.drag) { f.vx *= f.drag; f.vy *= f.drag; }
                f.x += f.vx; f.y += f.vy;
                f.node.setPosition(f.x, f.y);
                if (f.vr) f.node.setRotation(f.node.getRotation() + f.vr);
                if (p > 0.6) f.node.setOpacity(Math.round(255 * (1 - (p - 0.6) / 0.4)));
            } else if (f.kind === 'rise') {
                f.node.setPositionY(f.y0 + p * 46);
                if (f.s0) f.node.setScale(f.s0 * (d < 6 ? 0.6 + d / 6 * 0.6 : d < 10 ? 1.2 - (d - 6) / 4 * 0.2 : 1));
                f.node.setOpacity(p < 0.6 ? 255 : Math.round(255 * (1 - (p - 0.6) / 0.4)));
            } else if (f.kind === 'blink') {
                f.node.setOpacity(((d >> 2) & 1) ? 90 : 255);
                if (p > 0.7) f.node.setOpacity(Math.round(255 * (1 - (p - 0.7) / 0.3)));
            } else if (f.kind === 'pop') {
                if (f.grow !== undefined) f.node.setScale((f.s0 || 1) * (1 + f.grow * p));
                else f.node.setScale((f.s0 || 1) * (0.6 + p * 0.7));
                f.node.setOpacity(Math.round((f.a0 || 255) * (1 - p)));
            } else if (f.kind === 'fade') {
                f.node.setOpacity(Math.round(255 * (1 - p)));
            } else if (f.kind === 'swirl') {
                // xoay tron oc vao tam (cx, cy): ban kinh nho dan, quay nhanh dan
                var r = f.r0 * Math.pow(1 - p, 1.3), an = f.a0 + p * 3 + p * p * 7;
                f.node.setPosition(f.cx + Math.cos(an) * r, f.cy + Math.sin(an) * r * 0.8);
                f.node.setScale(f.s0 * (0.45 + 0.75 * (1 - p)));
                f.node.setRotation(d * 12);
                f.node.setOpacity(p < 0.15 ? Math.round(255 * p / 0.15) : p > 0.9 ? Math.round(255 * (1 - p) / 0.1) : 255);
            }
        }
    }
});

/**
 * Ten ghep dung san: ham trong vong ve moi khung KHONG duoc `+` chuoi / tao {} [] moi (rac JS moi khung lam SIGSEGV GLThread
 * tren arm64 - Super Pipo Run 28/10; nghi la thu pham crash anh gap o 1-1 / 1-2 ban app 29/10). nm(a, b[, c[, d]]) = a+b+c+d,
 * ghep lan dau roi nho trong bang long nhau theo tung manh (khoa la chuoi / so goc, khong phai chuoi vua ghep); bang xoa moi
 * man (_reset) nen id bom / lua tang dan khong lam phinh mai.
 */
DCView._nm = [{}, {}, {}];
DCView.nm = function (a, b, c, d) {
    var T, t, r;
    if (c === undefined) {
        T = DCView._nm[0]; t = T[a] || (T[a] = {}); r = t[b];
        return r !== undefined ? r : (t[b] = '' + a + b);
    }
    if (d === undefined) {
        T = DCView._nm[1]; t = T[a] || (T[a] = {}); t = t[b] || (t[b] = {}); r = t[c];
        return r !== undefined ? r : (t[c] = '' + a + b + c);
    }
    T = DCView._nm[2]; t = T[a] || (T[a] = {}); t = t[b] || (t[b] = {}); t = t[c] || (t[c] = {}); r = t[d];
    return r !== undefined ? r : (t[d] = '' + a + b + c + d);
};
DCView.SHOT_ROT = { right: 0, down: 90, left: 180, up: -90 };
DCView.SHIELD = [90, 200, 255];
DCView.SHIELD_BIG = [90, 255, 140];
/** Co ve so voi khung atlas (khung cat theo o 80): hiep si / quai / bom to len cho ro tren man dien thoai. */
/**
 * Nhip nhun bom: so tick moi khung (4 khung 1-2-3-2) luc con nhieu ngoi / < 100 tick / < 50 tick (nhanh dan khi sap no);
 * bom dieu khien tu xa phong to nho theo sin(tick x BOMB_REMOTE_W). Truoc 9/6/4 va 0,25 - anh che 30/10 "nhun hoi nhanh,
 * nhu x1,5 den x2": gian ~1,7 lan.
 */
DCView.BOMB_RATE = [15, 10, 7];
DCView.BOMB_REMOTE_W = 0.15;
/** Chieu cao hinh tinh tu chan (phan o) de xet che thanh mau boss: hiep si / quai / boss (kem nhun, bay). */
DCView.COVER_H = { knight: 1.5, enemy: 1.3, boss: 1.7 };
DCView.SC = { knight: 1.3, enemy: 1.3, bomb: 1.3, boss: 1.12 };
/** Vet lua: khung da lap vong / hoa mep san (tools/dc/flames.py) nen dat sat nhau ti le 1, khong keo / goi. */
DCView.FLAME = { b: 1, t: 1, back: 0, thick: 1, c: 1 };
/** Cuon vao cua khi qua man: tick hiep si thu ve 0, so sao xoay, cach nhau (tick), ban kinh xuat phat, tam cua nang len. */
DCView.WARP = { ticks: 54, motes: 14, stagger: 2, radius: 120, lift: 10 };
/** Khoi giau vat pham khi het quai: lop sang cong (blend ONE) nhap nho toi opacity BLINK_GLOW, nhip BLINK_SPEED rad/tick. */
DCView.BLINK_GLOW = 200;
DCView.BLINK_SPEED = 0.2;
/** Bom vua dat: nay len (0,55 -> 1,15 -> 0,95 -> 1) trong 10 tick. */
DCView.popScale = function (age) {
    if (age >= 10) return 1;
    if (age < 3) return 0.55 + age / 3 * 0.6;
    if (age < 6) return 1.15 - (age - 3) / 3 * 0.2;
    return 0.95 + (age - 6) / 4 * 0.05;
};
DCView.ITEM_NAMES = { 'bomb-up': 'BOMB UP!', 'fire-up': 'FIRE UP!', speed: 'SPEED UP!', remote: 'REMOTE!', 'bomb-pass': 'BOMB PASS!',
    'wall-pass': 'WALL PASS!', 'fire-suit': 'FIRE SUIT!', '1up': '1 UP!', skull: 'CURSED!' };
