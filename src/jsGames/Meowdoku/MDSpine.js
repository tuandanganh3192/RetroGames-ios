// FILE: src/jsGames/Meowdoku/MDSpine.js
/**
 * MDSpine — chạy skeleton Spine 4.2 GỐC của Meowdoku (.skel nhị phân + .atlas + .png, res/Meowdoku/spine) bằng
 * spine-core 4.2 bản ES5 (MDSpineCore, sinh bởi tools/md_spine.py) và vẽ bằng cc.GLNode. Không dùng sp.SkeletonAnimation:
 * bindings Spine native của APK đang tắt (AppDelegate.cpp), runtime native lại là 3.7 — không đọc được dữ liệu 4.2.
 *
 * Vẽ như SkeletonRenderer của spine-webgl: duyệt drawOrder; RegionAttachment / MeshAttachment ra đỉnh hệ skeleton (y lên,
 * trùng hệ cocos); ClippingAttachment qua SkeletonClipping; màu = skeleton x slot x attachment, NHÂN SẴN alpha (cocos nạp
 * PNG đã nhân sẵn alpha; atlas gốc ghi pma: false = PNG alpha thường). Mỗi đoạn liền nhau cùng blend mode là một lô:
 * sprite mồi 1 texel (texture trang atlas + blend, opacity 0) rồi GLNode — renderer flush lô sprite trước CustomCommand
 * nên texture + blend đi qua bộ đệm trạng thái GL của cocos (gl.blendFunc / bindTexture thô làm lệch bộ đệm). Sprite mồi
 * nằm ngoài màn bị cắt khỏi lô vẽ là mất mồi nên đặt ở đỉnh đầu của lô. drawElements nhận MẢNG chỉ số phía JS
 * (Uint16Array, gỡ ELEMENT_ARRAY_BUFFER) — JSB này không nhận offset vào IBO.
 *
 *   var v = MDSpine.create('assets/effect/spine/ui_logo/logo');   // khoá MDSpineData, null nếu thiếu
 *   v.setAnimation('Appear', false); v.addAnimation('idle', true, 0);
 *   v.onEvent = function (name, track) {}; v.onComplete = function (animName, track) {};
 *   v.setSkin('3'); v.timeScale = 1; v.paused = false; parent.addChild(v);
 */
var MDSpine = (function () {
    var S = typeof MDSpineCore !== 'undefined' ? MDSpineCore : null;
    var DIR = 'res/Meowdoku/';
    var STRIDE = 8;                                    // x, y, r, g, b, a, u, v
    var HALF_RATE_BONES = 60;                          // PANDOKU lag (16/11): từ ngần này xương trở lên chạy 30 Hz
    var QUAD = [0, 1, 2, 2, 3, 0];
    // BlendMode spine: 0 Normal, 1 Additive, 2 Multiply, 3 Screen — hệ số cho màu nhân sẵn alpha (như spine-webgl)
    function blendOf(m) {
        if (m === 1) return [cc.ONE, cc.ONE];
        if (m === 2) return [cc.DST_COLOR, cc.ONE_MINUS_SRC_ALPHA];
        if (m === 3) return [cc.ONE, cc.ONE_MINUS_SRC_COLOR];
        return [cc.ONE, cc.ONE_MINUS_SRC_ALPHA];
    }

    // ------------------------------------------------------------------ dữ liệu
    var _data = {}, _atlas = {};
    function CcTexture(tex) {
        S.Texture.call(this, { width: tex.getPixelsWide(), height: tex.getPixelsHigh() });
        this.cc = tex;
    }
    if (S) {
        CcTexture.prototype = Object.create(S.Texture.prototype);
        CcTexture.prototype.setFilters = function () {};
        CcTexture.prototype.setWraps = function () {};
        CcTexture.prototype.dispose = function () {};
    }
    function dirOf(p) { var k = p.lastIndexOf('/'); return k < 0 ? '' : p.slice(0, k + 1); }
    function atlasOf(path) {
        if (_atlas[path]) return _atlas[path];
        var text = jsb.fileUtils.getStringFromFile(path);
        if (!text) return null;
        var a = new S.TextureAtlas(text), d = dirOf(path);
        for (var i = 0; i < a.pages.length; i++) {
            var pg = d + a.pages[i].name;                  // PANDOKU 16/11: trang atlas có thể đã đổi WebP (MDArt.file)
            if (typeof MDArt !== 'undefined' && MDArt.file && pg.indexOf(DIR) === 0) pg = DIR + MDArt.file(pg.slice(DIR.length));
            var tex = cc.textureCache.addImage(pg);
            if (!tex) return null;
            a.pages[i].setTexture(new CcTexture(tex));
        }
        markBlank(a, path);
        return (_atlas[path] = a);
    }
    // PANDOKU: vùng atlas đã xoá trắng (tools/md_panda.py spine_blank) — _build bỏ qua, khỏi tính đỉnh / cắt điểm ảnh trong
    // suốt. Spine mèo trên ô vẫn chạy ngầm dưới đầu gấu tĩnh: dựng lưới mất ~6-10 ms / khung mỗi ô (BlueStacks).
    var _blank = null;
    function markBlank(a, path) {
        if (_blank === null) {
            var t = jsb.fileUtils.getStringFromFile(DIR + 'assets/effect/spine/blank_regions.json');
            try { _blank = t ? JSON.parse(t) : {}; } catch (e) { _blank = {}; }
        }
        var names = _blank[path.slice(DIR.length)];
        if (!names) return;
        var set = {}, i;
        for (i = 0; i < names.length; i++) set[names[i]] = 1;
        for (i = 0; i < a.regions.length; i++) if (set[a.regions[i].name]) a.regions[i]._mdBlank = true;
    }
    // PANDOKU: spine mèo trang thắng / thua xoá trắng hẳn (gấu tĩnh là con của SpineSprite, md_panda match_chars) -> khung
    // rỗng: skin + event + animation (tên, độ dài) từ spine_stub.json (tools/md_spine_stub.js đọc .skel gốc). Mã game chỉ
    // chờ animation / đổi skin, không đọc xương -> khỏi nạp .skel + atlas + ảnh (~100-130 ms mỗi spine lần đầu, Pie64).
    var _stub = null;
    function stubOf(key) {
        if (_stub === null) {
            var t = jsb.fileUtils.getStringFromFile(DIR + 'assets/effect/spine/spine_stub.json');
            try { _stub = t ? JSON.parse(t) : {}; } catch (e) { _stub = {}; }
        }
        return _stub.hasOwnProperty(key) ? _stub[key] : null;
    }
    function stubData(key, st) {
        var sd = new S.SkeletonData(), i, k;
        sd.name = key;
        sd.bones.push(new S.BoneData(0, 'root', null));
        for (i = 0; i < st.skins.length; i++) sd.skins.push(new S.Skin(st.skins[i]));
        sd.defaultSkin = sd.findSkin('default');
        var evs = {};
        for (k in st.events) {
            if (!st.events.hasOwnProperty(k)) continue;
            var ed = new S.EventData(k), v = st.events[k];
            ed.intValue = v[0]; ed.floatValue = v[1]; ed.stringValue = v[2];
            sd.events.push(ed);
            evs[k] = ed;
        }
        for (k in st.anims) {
            if (!st.anims.hasOwnProperty(k)) continue;
            var a = st.anims[k], tl = [];
            if (a[1].length) {
                var et = new S.EventTimeline(a[1].length);
                for (i = 0; i < a[1].length; i++) {
                    var f = a[1][i], ev = new S.Event(f[0], evs[f[1]]);
                    ev.intValue = f[2]; ev.floatValue = f[3]; ev.stringValue = f[4];
                    et.setFrame(i, ev);
                }
                tl.push(et);
            }
            sd.animations.push(new S.Animation(k, tl, a[0]));
        }
        return sd;
    }
    /** SkeletonData theo khoá MDSpineData (nạp một lần mỗi phiên). */
    function dataOf(key) {
        if (_data[key]) return _data[key];
        var st = S ? stubOf(key) : null;
        if (st) return (_data[key] = stubData(key, st));
        var e = typeof MDSpineData !== 'undefined' ? MDSpineData[key] : null;
        if (!S || !e) return null;
        var atlas = atlasOf(DIR + e.atlas);
        var bytes = atlas && jsb.fileUtils.getDataFromFile(DIR + e.skel);
        if (!bytes) return null;
        var sd = new S.SkeletonBinary(new S.AtlasAttachmentLoader(atlas)).readSkeletonData(bytes);
        return (_data[key] = sd);
    }

    // ------------------------------------------------------------------ nghỉ (PANDOKU lag 06/11)
    /** Đính kèm có hình (Region / Mesh) và không phải vùng atlas đã xoá trắng; Sequence coi như vẽ được. */
    function drawable(att) {
        if (!att || !(att instanceof S.RegionAttachment || att instanceof S.MeshAttachment)) return false;
        if (att.sequence) return true;
        return !(att.region && att.region._mdBlank);
    }
    function attOf(sd, skin, slotIndex, name) {
        var a = skin ? skin.getAttachment(slotIndex, name) : null;
        if (!a && sd.defaultSkin && sd.defaultSkin !== skin) a = sd.defaultSkin.getAttachment(slotIndex, name);
        return a;
    }
    /** Clip anim (với skin) có khoá đính kèm nào vẽ được không — nhớ theo SkeletonData. */
    function animCanShow(sd, skin, anim) {
        var memo = sd._mdShow || (sd._mdShow = {}), k = (skin ? skin.name : '') + '|' + anim.name;
        if (memo.hasOwnProperty(k)) return memo[k];
        var tls = anim.timelines, show = false, i, j;
        for (i = 0; i < tls.length && !show; i++) {
            var t = tls[i];
            if (t instanceof S.AttachmentTimeline) {
                for (j = 0; j < t.attachmentNames.length && !show; j++) {
                    var nm = t.attachmentNames[j];
                    if (nm !== null && drawable(attOf(sd, skin, t.slotIndex, nm))) show = true;
                }
            } else if (S.SequenceTimeline && t instanceof S.SequenceTimeline) show = true;
        }
        return (memo[k] = show);
    }
    /**
     * Danh sách cập nhật rút gọn của skeleton sk cho tập slot thấy được vis (chỉ số slot): xương tổ tiên của slot / của
     * xương trọng số (mesh, vùng cắt), ràng buộc có xương bị ràng buộc nằm trong tập (kéo theo xương đích / slot đích) tới
     * khi đóng; giữ thứ tự _updateCache. Trả {list, bones, li, bi} (bones: xương cần đặt lại tư thế áp dụng; li / bi: chỉ số
     * trong _updateCache / sk.bones — dùng chung cho skeleton khác cùng SkeletonData + skin).
     */
    function pruneOf(sk, vis) {
        var bones = sk.bones, need = [], i, j;
        function addBone(b) { while (b && !need[b.data.index]) { need[b.data.index] = 1; b = b.parent; } }
        function addSlot(slot) {
            addBone(slot.bone);
            var att = slot.getAttachment(), bs = att && att.bones;
            if (bs) for (i = 0; i < bs.length;) { var c = bs[i++]; for (j = 0; j < c; j++) addBone(bones[bs[i++]]); }
        }
        for (var k = 0; k < vis.length; k++) addSlot(sk.slots[vis[k]]);
        var uc = sk._updateCache, cneed = [], changed = true;
        while (changed) {
            changed = false;
            for (k = 0; k < uc.length; k++) {
                var it = uc[k];
                if (cneed[k] || it instanceof S.Bone) continue;
                var cb = it.bones || (it.bone ? [it.bone] : []), hit = false;
                for (j = 0; j < cb.length; j++) if (need[cb[j].data.index]) { hit = true; break; }
                if (!hit) continue;
                cneed[k] = 1;
                changed = true;
                var tg = it.target;
                if (tg instanceof S.Bone) addBone(tg);
                else if (tg && tg.bone) addSlot(tg);
            }
        }
        var list = [], bl = [], li = [], bi = [];
        for (k = 0; k < uc.length; k++) if (uc[k] instanceof S.Bone ? need[uc[k].data.index] : cneed[k]) { list.push(uc[k]); li.push(k); }
        for (k = 0; k < bones.length; k++) if (need[k]) { bl.push(bones[k]); bi.push(k); }
        return { list: list, bones: bl, li: li, bi: bi };
    }
    /** pruneOf nhớ chung theo SkeletonData + skin + độ dài _updateCache (thứ tự _updateCache chỉ phụ thuộc data + skin). */
    function pruneShared(sk, vis, key) {
        var sd = sk.data, uc = sk._updateCache, all = sd._mdPruneMemo || (sd._mdPruneMemo = {});
        var gk = (sk.skin ? sk.skin.name : '') + '|' + uc.length, g = all[gk] || (all[gk] = {}), e = g[key], i;
        if (!e) { var r = pruneOf(sk, vis); g[key] = { li: r.li, bi: r.bi }; return r; }
        var list = [], bl = [];
        for (i = 0; i < e.li.length; i++) list.push(uc[e.li[i]]);
        for (i = 0; i < e.bi.length; i++) bl.push(sk.bones[e.bi[i]]);
        return { list: list, bones: bl };
    }
    /**
     * Cờ bỏ theo skin của skeleton sk: {b: xương không bao giờ ảnh hưởng hình, s: slot không bao giờ vẽ được gì} (1 = bỏ), null
     * nếu không bỏ gì — nhớ theo SkeletonData + tên skin. Đính kèm ứng viên của slot: mọi đính kèm của slot trong skin + skin
     * mặc định.
     */
    function skinBoneSkip(sk) {
        var sd = sk.data, skin = sk.skin, memo = sd._mdSkip || (sd._mdSkip = {}), key = skin ? skin.name : '';
        if (memo.hasOwnProperty(key)) return memo[key];
        var bones = sk.bones, slots = sk.slots, need = [], sneed = [], i, j, k;
        function addBone(b) { while (b && !need[b.data.index]) { need[b.data.index] = 1; b = b.parent; } }
        function cands(si) {
            var out = [], maps = [skin && skin.attachments[si], sd.defaultSkin && sd.defaultSkin !== skin && sd.defaultSkin.attachments[si]];
            for (var m = 0; m < maps.length; m++) if (maps[m]) for (var nm in maps[m]) if (maps[m].hasOwnProperty(nm)) out.push(maps[m][nm]);
            return out;
        }
        function addAtt(slot, att) {
            addBone(slot.bone);
            var bs = att && att.bones;
            if (bs) for (var q = 0; q < bs.length;) { var c = bs[q++]; for (var r = 0; r < c; r++) addBone(bones[bs[q++]]); }
        }
        for (i = 0; i < slots.length; i++) {
            var cs = cands(i);
            for (j = 0; j < cs.length; j++) if (drawable(cs[j]) || cs[j] instanceof S.ClippingAttachment) { addAtt(slots[i], cs[j]); sneed[i] = 1; }
        }
        var uc = sk._updateCache, cneed = [], changed = true;
        while (changed) {
            changed = false;
            for (k = 0; k < uc.length; k++) {
                var it = uc[k];
                if (cneed[k] || it instanceof S.Bone) continue;
                var cb = it.bones || (it.bone ? [it.bone] : []), hit = false;
                for (j = 0; j < cb.length; j++) if (need[cb[j].data.index]) { hit = true; break; }
                if (!hit) continue;
                cneed[k] = 1;
                changed = true;
                var tg = it.target;
                if (tg instanceof S.Bone) addBone(tg);
                else if (tg && tg.bone) {
                    var ts = cands(tg.data.index);
                    sneed[tg.data.index] = 1;
                    addBone(tg.bone);
                    for (j = 0; j < ts.length; j++) addAtt(tg, ts[j]);
                }
            }
        }
        var sb = [], ss = [], ns = 0;
        for (i = 0; i < bones.length; i++) { sb[i] = need[i] ? 0 : 1; ns += sb[i]; }
        for (i = 0; i < slots.length; i++) { ss[i] = sneed[i] ? 0 : 1; ns += ss[i]; }
        return (memo[key] = ns ? { b: sb, s: ss } : null);
    }
    /** Deform / sequence trên mesh vùng trắng: không lên hình (deform theo từng đính kèm). */
    function blankMesh(att) { return att instanceof S.MeshAttachment && !att.sequence && !!(att.region && att.region._mdBlank); }
    // timeline xương / slot bỏ qua theo skeleton._mdSkip (skinBoneSkip); quấn một lần cho mọi lớp *Timeline
    if (S && !S._mdSkipWrapped) {
        S._mdSkipWrapped = true;
        (function () {
            function wrapApply(P0, f) {
                P0.apply = function (skeleton) {
                    var sk = skeleton && skeleton._mdSkip;
                    if (sk) {
                        if (this.boneIndex !== undefined) { if (sk.b[this.boneIndex]) return; }
                        else if (this.slotIndex !== undefined && (sk.s[this.slotIndex] || blankMesh(this.attachment))) return;
                    }
                    return f.apply(this, arguments);
                };
            }
            for (var k in S) {
                if (!/Timeline$/.test(k)) continue;
                var C = null;
                try { C = S[k]; } catch (e) { C = null; }
                if (typeof C === 'function' && C.prototype && C.prototype.hasOwnProperty('apply')) wrapApply(C.prototype, C.prototype.apply);
            }
            var AS = S.AnimationState && S.AnimationState.prototype, rot = AS && AS.applyRotateTimeline;
            var att = AS && AS.applyAttachmentTimeline;
            if (rot) {
                AS.applyRotateTimeline = function (timeline, skeleton) {
                    var sk = skeleton && skeleton._mdSkip;
                    if (sk && sk.b[timeline.boneIndex]) return;
                    return rot.apply(this, arguments);
                };
            }
            if (att) {
                AS.applyAttachmentTimeline = function (timeline, skeleton) {
                    var sk = skeleton && skeleton._mdSkip;
                    if (sk && sk.s[timeline.slotIndex]) return;
                    return att.apply(this, arguments);
                };
            }
        })();
    }
    /** Slot có khoá màu (alpha có thể đổi) trong clip anim: {slotIndex: 1} — nhớ theo clip. */
    function animColorSlots(anim) {
        if (anim._mdCS) return anim._mdCS;
        var cs = {}, tls = anim.timelines;
        for (var i = 0; i < tls.length; i++) {
            var t = tls[i];
            if (t.slotIndex === undefined || t instanceof S.AttachmentTimeline || t instanceof S.DeformTimeline ||
                (S.SequenceTimeline && t instanceof S.SequenceTimeline)) continue;
            cs[t.slotIndex] = 1;
        }
        return (anim._mdCS = cs);
    }

    // ------------------------------------------------------------------ vẽ
    var VSH = 'attribute vec4 a_position;\nattribute vec2 a_texCoord;\nattribute vec4 a_color;\n' +
              'varying vec4 v_color;\nvarying vec2 v_uv;\n' +
              'void main() {\n    gl_Position = CC_MVPMatrix * a_position;\n    v_color = a_color;\n    v_uv = a_texCoord;\n}\n';
    var FSH = '#ifdef GL_ES\nprecision mediump float;\n#endif\nvarying vec4 v_color;\nvarying vec2 v_uv;\n' +
              'void main() {\n    gl_FragColor = texture2D(CC_Texture0, v_uv) * v_color;\n}\n';
    var _prog = null, _gen = 0;
    function canGL() { return typeof cc !== 'undefined' && !!cc.GLNode && typeof gl !== 'undefined'; }
    function program() {
        if (!_prog) { _prog = cc.GLProgram.createWithByteArrays(VSH, FSH); _prog.retain(); }
        return _prog;
    }
    // mất context GL: program + VBO cũ vô hiệu. Listener gọi qua MDSpine (bản đang chạy): CdnUpdater nạp lại file trong
    // phiên thì listener đóng trên biến của bản nạp đầu sẽ không reset bản mới (bài học MC v96)
    function lost() { _prog = null; _gen++; }
    if (canGL() && cc.eventManager && !cc._mdSpineLost) {
        cc._mdSpineLost = true;
        cc.eventManager.addCustomListener('event_renderer_recreated', function () { if (MDSpine._lost) MDSpine._lost(); });
    }

    /** Một lô (cùng texture + blend): bộ đỉnh / chỉ số lớn dần, cặp sprite mồi + GLNode. */
    function Batch(view, k) {
        this.nv = 0; this.ni = 0;
        this.vb = new Float32Array(256 * STRIDE);
        this.ib = new Uint16Array(512);
        this.vbo = null; this.gen = _gen;
        this.tex = null; this.blend = -1;
        if (!view._gl) return;
        var self = this;
        this.bait = new cc.Sprite();
        this.bait.setOpacity(0);
        view.addChild(this.bait, 2 * k);
        this.gn = new cc.GLNode();
        this.gn.draw = function () { self.draw(); };
        view.addChild(this.gn, 2 * k + 1);
        // lô sinh sau khi MDLayout đặt globalZOrder cho view: theo z của view
        var gz = view.getGlobalZOrder ? view.getGlobalZOrder() : 0;
        if (gz) { this.bait.setGlobalZOrder(gz); this.gn.setGlobalZOrder(gz); }
    }
    Batch.prototype = {
        reset: function () { this.nv = 0; this.ni = 0; },
        /** Thêm n đỉnh (mảng 8 số) + chỉ số (cộng gốc đỉnh hiện tại). Uint16: tối đa 65535 đỉnh mỗi lô. */
        push: function (verts, nverts, tris, ntris) {
            var need = (this.nv + nverts) * STRIDE, vb = this.vb, i;
            if (this.nv + nverts > 65535) return;
            if (need > vb.length) {
                var nb = new Float32Array(Math.max(need, vb.length * 2));
                nb.set(vb.subarray(0, this.nv * STRIDE));
                this.vb = vb = nb;
            }
            if (this.ni + ntris > this.ib.length) {
                var ni = new Uint16Array(Math.max(this.ni + ntris, this.ib.length * 2));
                ni.set(this.ib.subarray(0, this.ni));
                this.ib = ni;
            }
            var o = this.nv * STRIDE;
            for (i = 0; i < nverts * STRIDE; i++) vb[o + i] = verts[i];
            var ib = this.ib, base = this.nv;
            for (i = 0; i < ntris; i++) ib[this.ni + i] = tris[i] + base;
            this.nv += nverts;
            this.ni += ntris;
        },
        /** Đồng bộ sprite mồi theo texture / blend của lô, đặt ở đỉnh đầu (trong màn). */
        sync: function () {
            if (!this.bait) return;
            var on = this.ni > 0;
            this.bait.setVisible(on);
            this.gn.setVisible(on);
            if (!on) return;
            if (this.baitTex !== this.tex) {
                this.baitTex = this.tex;
                this.bait.setTexture(this.tex.cc);
                this.bait.setTextureRect(cc.rect(0, 0, 1, 1));
                this.baitBlend = -1;                    // setTexture -> updateBlendFunc đặt lại blend
            }
            if (this.baitBlend !== this.blend) {
                this.baitBlend = this.blend;
                var bf = blendOf(this.blend);
                this.bait.setBlendFunc(bf[0], bf[1]);
            }
            this.bait.setPosition(this.vb[0], this.vb[1]);
        },
        draw: function () {
            if (!this.ni) return;
            if (this.gen !== _gen) { this.gen = _gen; this.vbo = null; }
            if (!this.vbo) this.vbo = gl.createBuffer();
            var prog = program();
            prog.use();
            prog.setUniformsForBuiltins();
            cc.glEnableVertexAttribs(cc.VERTEX_ATTRIB_FLAG_POS_COLOR_TEX);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
            gl.bufferData(gl.ARRAY_BUFFER, this.vb.subarray(0, this.nv * STRIDE), gl.DYNAMIC_DRAW);
            gl.vertexAttribPointer(cc.VERTEX_ATTRIB_POSITION, 2, gl.FLOAT, false, STRIDE * 4, 0);
            gl.vertexAttribPointer(cc.VERTEX_ATTRIB_COLOR, 4, gl.FLOAT, false, STRIDE * 4, 8);
            gl.vertexAttribPointer(cc.VERTEX_ATTRIB_TEX_COORDS, 2, gl.FLOAT, false, STRIDE * 4, 24);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
            gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_SHORT, this.ib.subarray(0, this.ni));
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
        },
        free: function () {
            if (this.vbo && this.gen === _gen) gl.deleteBuffer(this.vbo);
            this.vbo = null;
        }
    };

    // ------------------------------------------------------------------ node
    var View = !(S && typeof cc !== 'undefined' && cc.Node && cc.Node.extend) ? null : cc.Node.extend({
        ctor: function (sd) {
            this._super();
            this.data = sd;
            this.skeleton = new S.Skeleton(sd);
            this.skeleton.setToSetupPose();
            this.state = new S.AnimationState(new S.AnimationStateData(sd));
            this.timeScale = 1;
            this.paused = false;
            this.onEvent = null;
            this.onComplete = null;
            this._gl = canGL();
            this._batches = [];
            this._clipper = new S.SkeletonClipping();
            this._world = new Float32Array(1024);
            this._out = new Float32Array(1024 * 4);
            this._light = new S.Color();
            this._dark = new S.Color();
            this._ready = false;
            // PANDOKU lag (16/11, anh: "spine nặng quá thì ..."): skeleton lớn chạy 30 Hz (xem update)
            this._mdHalf = sd.bones.length >= HALF_RATE_BONES;
            this._mdAcc = 0;
            this._mdOdd = false;
            var self = this;
            this.state.addListener({
                event: function (entry, ev) { if (self.onEvent) self.onEvent(ev.data.name, entry.trackIndex, ev); },
                complete: function (entry) { if (self.onComplete) self.onComplete(entry.animation.name, entry.trackIndex); }
            });
            this.scheduleUpdate();
        },
        onExit: function () {
            for (var i = 0; i < this._batches.length; i++) this._batches[i].free();
            this._super();
        },
        setSkin: function (name) {
            this.skeleton.setSkinByName(name);
            this.skeleton.setSlotsToSetupPose();
            this._ready = false;
        },
        /** AnimationState.setAnimation: trả TrackEntry (null nếu tên không có). */
        setAnimation: function (name, loop, track) {
            if (!this.data.findAnimation(name)) return null;
            this._ready = false;
            return this.state.setAnimation(track || 0, name, !!loop);
        },
        addAnimation: function (name, loop, delay, track) {
            if (!this.data.findAnimation(name)) return null;
            return this.state.addAnimation(track || 0, name, !!loop, delay || 0);
        },
        setEmpty: function (track, mix) { this.state.setEmptyAnimation(track || 0, mix || 0); },
        hasAnimation: function (name) { return !!this.data.findAnimation(name); },
        duration: function (name) { var a = this.data.findAnimation(name); return a ? a.duration : 0; },
        current: function (track) { var e = this.state.getCurrent(track || 0); return e && e.animation ? e.animation.name : null; },
        /** Vị trí thế giới (hệ skeleton = hệ node này) của bone, null nếu không có. */
        bonePos: function (name) {
            var b = this.skeleton.findBone(name);
            return b ? cc.p(b.worldX, b.worldY) : null;
        },
        update: function (dt) {
            // SpineIdleGuard gốc (scripts/module/common/spine_idle_guard.gd): SpineSprite không hiện trong cây thì
            // process_mode DISABLED — đứng thời gian, không tốn công
            if (this._gnode && !this._gnode.isVisibleInTree()) return;
            // PANDOKU lag (16/11): skeleton >= HALF_RATE_BONES xương (chuột công cụ 71, kèn khen 67: 3-6 ms / khung JS thông
            // dịch) tính tư thế + dựng đỉnh mỗi khung thứ hai, dt cộng dồn nên thời gian / sự kiện / complete như cũ; khung xen
            // giữa vẽ lại lô cũ. Animation vừa đặt (_ready false) tính ngay khung đó.
            if (this._mdHalf) {
                this._mdAcc += dt;
                this._mdOdd = !this._mdOdd;
                if (this._mdOdd && this._ready) return;
                dt = this._mdAcc;
                this._mdAcc = 0;
            }
            this.tick(dt);
        },
        /** update_skeleton(delta) của spine-godot: chạy state + pose ngay (gọi được cả khi đang ẩn). */
        tick: function (dt) {
            if (this.paused) dt = 0;
            dt *= this.timeScale;
            this.state.update(dt);
            // PANDOKU lag (06/11, anh: "vẫn giật lag nhẹ"): đo BlueStacks mỗi gấu đã đặt = một spine mèo 504 xương chạy ngầm
            // ~1,7 ms / khung (10 gấu ~18 ms, tụt ~33 fps; trang thắng 11 spine 13-22 ms). Clip ô không lặp (idle chạy một
            // lượt rồi đứng) + skin mặc định không vẽ gì -> tư thế không đổi: bỏ apply / xương / dựng đỉnh, chỉ dựng lại khi
            // màu / độ mờ node đổi.
            if (this._ready && this._resting()) {
                if (this._mdHid) { if (!this._mdClear) this._clearDraw(); }
                else if (this.isVisible() && (this._mdStale || this._tintNow() !== this._mdTint)) this._build();
                return;
            }
            // PANDOKU lag (06/11): xương không bao giờ lên hình với skin này -> timeline của nó bỏ qua (skinBoneSkip)
            this.skeleton._mdSkip = MDSpine.PRUNE ? skinBoneSkip(this.skeleton) : null;
            this.state.apply(this.skeleton);
            this.skeleton.update(dt);
            // PANDOKU: mọi phần đang gắn đều là vùng đã xoá trắng / alpha 0 (mèo dưới đầu gấu tĩnh: 504 xương, 24 ràng buộc) -> khỏi
            // tính xương; _build vẫn chạy (bỏ qua hết vùng trắng) để xả lô vẽ cũ. Mã game không đọc vị trí xương.
            this._worldPruned();
            this._ready = true;
            this._markRest();
            if (this.isVisible()) this._build(); else this._mdStale = true;
        },
        /** Sau một lần apply: ghi mỗi track đã áp ở thời điểm nào, clip đã hết chưa, có vẽ được gì không. */
        _markRest: function () {
            var tr = this.state.tracks, sd = this.data, skin = this.skeleton.skin;
            var phys = sd.physicsConstraints && sd.physicsConstraints.length;
            for (var i = 0; i < tr.length; i++) {
                var e = tr[i];
                if (!e) continue;
                e._mdT = e.trackTime;
                e._mdA = e.alpha;
                e._mdR = e.reverse;
                e._mdEnd = e.animationEnd;
                e._mdDone = !phys && !e.loop && e.animationStart + e.trackTime >= e.animationEnd;
                e._mdInv = !e.mixingFrom && !animCanShow(sd, skin, e.animation) && this._hiddenFor(e.animation);
            }
        },
        /**
         * Không slot nào hiện được suốt clip anim: đính kèm đang gắn không vẽ được (trống / vùng trắng), hoặc alpha 0 (slot /
         * đính kèm / skeleton) mà clip không có khoá màu slot đó.
         */
        _hiddenFor: function (anim) {
            var sl = this.skeleton.slots, ska = this.skeleton.color.a, cs = animColorSlots(anim);
            for (var i = 0; i < sl.length; i++) {
                var att = sl[i].getAttachment();
                if (!drawable(att)) continue;
                if ((ska <= 0 || sl[i].color.a <= 0 || att.color.a <= 0) && !cs[i]) continue;
                return false;
            }
            return true;
        },
        /** Tư thế khung này giống hệt lần apply trước (xem tick). Không track nào = đứng ở tư thế cũ. */
        _resting: function () {
            var tr = this.state.tracks, hid = true, any = false;
            for (var i = 0; i < tr.length; i++) {
                var e = tr[i];
                if (!e) continue;
                any = true;
                if (!e._mdInv) hid = false;
                if (e._mdT === undefined || e.mixingFrom || e.next || e.alpha !== e._mdA || e.reverse !== e._mdR ||
                    e.animationEnd !== e._mdEnd) return false;
                if (e._mdInv || e.trackTime === e._mdT) continue;
                if (!e._mdDone || e.loop || e.animationStart + e.trackTime < e.animationEnd) return false;
            }
            this._mdHid = any && hid;       // mọi track đều không vẽ được gì: lô vẽ rỗng
            return true;
        },
        /**
         * Đổi sang clip name lúc này có lên hình gì không: false khi đang nghỉ vô hình (lô rỗng) mà clip mới cũng không có
         * khoá đính kèm vẽ được / khoá màu cho slot alpha 0 đang gắn — đổi hay không trông như nhau.
         */
        wouldShow: function (name) {
            var a = this.data.findAnimation(name);
            if (!a || !this._ready || !this._resting() || !this._mdHid) return true;
            return animCanShow(this.data, this.skeleton.skin, a) || !this._hiddenFor(a);
        },
        /** Lô vẽ rỗng (không gì hiện được): ẩn GLNode / sprite mồi. */
        _clearDraw: function () {
            for (var i = 0; i < this._batches.length; i++) { this._batches[i].reset(); this._batches[i].sync(); }
            this._mdClear = true;
            this._mdStale = true;           // hết nghỉ thì dựng lại đủ
        },
        _tintNow: function () {
            var op = this.getDisplayedOpacity ? this.getDisplayedOpacity() : 255;
            var c = this.getDisplayedColor ? this.getDisplayedColor() : null;
            return c ? op * 16777216 + c.r * 65536 + c.g * 256 + c.b : op;
        },
        /**
         * updateWorldTransform chỉ cho phần đang thấy (pruneOf, nhớ theo tập slot thấy được + skin); không thấy gì -> bỏ hẳn
         * (như _blankPose cũ). MDSpine.PRUNE = false: tính đủ như spine-core.
         */
        _worldPruned: function () {
            var sk = this.skeleton;
            if (!MDSpine.PRUNE) { if (!this._blankPose()) sk.updateWorldTransform(S.Physics.update); return; }
            var sl = sk.slots, ska = sk.color.a, vis = this._mdVis || (this._mdVis = []), va = this._mdVisA || (this._mdVisA = []);
            var n = 0, draw = 0, i;
            for (i = 0; i < sl.length; i++) {
                var att = sl[i].getAttachment();
                if (!att) continue;
                if (att instanceof S.ClippingAttachment) { va[n] = att; vis[n++] = i; continue; }
                if (drawable(att) && ska * sl[i].color.a * att.color.a > 0) { va[n] = att; vis[n++] = i; draw++; }
            }
            if (!draw) return;
            var m = this._mdPrune;
            if (!m || m.skin !== sk.skin || m.uc !== sk._updateCache || m.ucn !== sk._updateCache.length) {
                m = this._mdPrune = { skin: sk.skin, uc: sk._updateCache, ucn: sk._updateCache.length, memo: {}, key: null, cur: null, last: [], lastA: [] };
            }
            // cùng tập slot + cùng đính kèm (xương trọng số của mesh / vùng cắt theo đính kèm) -> giữ danh sách
            var last = m.last, lastA = m.lastA, same = last.length === n;
            for (i = 0; same && i < n; i++) if (last[i] !== vis[i] || lastA[i] !== va[i]) same = false;
            if (!same) {
                m.last = vis.slice(0, n);
                m.lastA = va.slice(0, n);
                var ks = [];
                for (i = 0; i < n; i++) ks.push(va[i].bones ? vis[i] + ':' + va[i].name : vis[i]);
                var key = ks.join(',');
                m.cur = m.memo[key] || (m.memo[key] = pruneShared(sk, m.last, key));
            }
            var bl = m.cur.bones, list = m.cur.list;
            for (i = 0; i < bl.length; i++) {
                var b = bl[i];
                b.ax = b.x; b.ay = b.y; b.arotation = b.rotation; b.ascaleX = b.scaleX; b.ascaleY = b.scaleY;
                b.ashearX = b.shearX; b.ashearY = b.shearY;
            }
            for (i = 0; i < list.length; i++) list[i].update(S.Physics.update);
        },
        _blankPose: function () {
            var order = this.skeleton.drawOrder;
            for (var i = 0; i < order.length; i++) {
                var a = order[i].getAttachment();
                if (a && a.region && !a.region._mdBlank && order[i].color.a > 0 && a.color.a > 0) return false;
            }
            return true;
        },
        _batch: function (k) {
            while (this._batches.length <= k) this._batches.push(new Batch(this, this._batches.length));
            return this._batches[k];
        },
        _build: function () {
            var sk = this.skeleton, order = sk.drawOrder, clipper = this._clipper, world = this._world;
            var op = (this.getDisplayedOpacity ? this.getDisplayedOpacity() : 255) / 255;
            var dcol = this.getDisplayedColor ? this.getDisplayedColor() : null;
            this._mdStale = false;
            this._mdClear = false;
            this._mdTint = dcol ? Math.round(op * 255) * 16777216 + dcol.r * 65536 + dcol.g * 256 + dcol.b : Math.round(op * 255);
            var tr = dcol ? dcol.r / 255 : 1, tg = dcol ? dcol.g / 255 : 1, tb = dcol ? dcol.b / 255 : 1;
            var bi = -1, bt = null, i;
            for (i = 0; i < this._batches.length; i++) this._batches[i].reset();
            var skc = sk.color, light = this._light;
            for (i = 0; i < order.length; i++) {
                var slot = order[i];
                if (!slot.bone.active) { clipper.clipEndWithSlot(slot); continue; }
                var att = slot.getAttachment(), nv = 0, tris = null, uvs = null, tex = null, ac = null;
                if (att && att.region && att.region._mdBlank) { clipper.clipEndWithSlot(slot); continue; }
                // PANDOKU lag: alpha 0 không lên hình (xương của nó có thể đã bị bỏ khỏi _worldPruned)
                if ((att instanceof S.RegionAttachment || att instanceof S.MeshAttachment) && skc.a * slot.color.a * att.color.a * op <= 0) {
                    clipper.clipEndWithSlot(slot);
                    continue;
                }
                if (att instanceof S.RegionAttachment) {
                    att.computeWorldVertices(slot, world, 0, 2);
                    nv = 4; tris = QUAD; uvs = att.uvs; tex = att.region.texture; ac = att.color;
                } else if (att instanceof S.MeshAttachment) {
                    var wl = att.worldVerticesLength;
                    if (world.length < wl) this._world = world = new Float32Array(wl * 2);
                    att.computeWorldVertices(slot, 0, wl, world, 0, 2);
                    nv = wl >> 1; tris = att.triangles; uvs = att.uvs; tex = att.region.texture; ac = att.color;
                } else if (att instanceof S.ClippingAttachment) {
                    clipper.clipStart(slot, att);
                    continue;
                } else { clipper.clipEndWithSlot(slot); continue; }
                if (!tex) { clipper.clipEndWithSlot(slot); continue; }
                var sc = slot.color, a = skc.a * sc.a * ac.a * op;
                light.set(skc.r * sc.r * ac.r * a * tr, skc.g * sc.g * ac.g * a * tg, skc.b * sc.b * ac.b * a * tb, a);
                var bm = slot.data.blendMode;
                if (!bt || bt.blend !== bm || bt.tex !== tex) {
                    if (!bt || bt.ni) bt = this._batch(++bi);   // lô trước còn rỗng thì dùng lại
                    bt.tex = tex; bt.blend = bm;
                }
                if (clipper.isClipping()) {
                    clipper.clipTriangles(world, tris, tris.length, uvs, light, this._dark, false);
                    var cv = clipper.clippedVertices, ct = clipper.clippedTriangles;
                    if (ct.length) bt.push(cv, cv.length / STRIDE, ct, ct.length);
                } else {
                    var out = this._out;
                    if (out.length < nv * STRIDE) this._out = out = new Float32Array(nv * STRIDE * 2);
                    for (var v = 0, o = 0; v < nv; v++, o += STRIDE) {
                        out[o] = world[v * 2]; out[o + 1] = world[v * 2 + 1];
                        out[o + 2] = light.r; out[o + 3] = light.g; out[o + 4] = light.b; out[o + 5] = light.a;
                        out[o + 6] = uvs[v * 2]; out[o + 7] = uvs[v * 2 + 1];
                    }
                    bt.push(out, nv, tris, tris.length);
                }
                clipper.clipEndWithSlot(slot);
            }
            clipper.clipEnd();
            for (i = 0; i < this._batches.length; i++) this._batches[i].sync();
        }
    });

    // ------------------------------------------------------------------ API spine-godot (đối tượng bọc, tên gốc)
    function Anim(a) { this.a = a; }
    Anim.prototype = {
        get_name: function () { return this.a.name; },
        get_duration: function () { return this.a.duration; }
    };
    /** SpineTrackEntry. */
    function Entry(e) { this.e = e; }
    Entry.prototype = {
        get_animation: function () { return this.e.animation ? new Anim(this.e.animation) : null; },
        get_track_index: function () { return this.e.trackIndex; },
        get_loop: function () { return this.e.loop; },
        set_loop: function (v) { this.e.loop = !!v; },
        get_track_time: function () { return this.e.trackTime; },
        set_track_time: function (t) { this.e.trackTime = t; },
        get_animation_time: function () { return this.e.getAnimationTime(); },
        get_animation_start: function () { return this.e.animationStart; },
        get_animation_end: function () { return this.e.animationEnd; },
        set_animation_end: function (t) { this.e.animationEnd = t; },
        get_time_scale: function () { return this.e.timeScale; },
        set_time_scale: function (s) { this.e.timeScale = s; },
        get_alpha: function () { return this.e.alpha; },
        set_alpha: function (a) { this.e.alpha = a; },
        get_mix_duration: function () { return this.e.mixDuration; },
        set_mix_duration: function (d) { if (this.e.setMixDuration) this.e.setMixDuration(d, this.e.delay); else this.e.mixDuration = d; },
        set_hold_previous: function (v) { this.e.holdPrevious = !!v; },
        set_reverse: function (v) { this.e.reverse = !!v; },
        set_shortest_rotation: function (v) { this.e.shortestRotation = !!v; },
        get_delay: function () { return this.e.delay; },
        set_delay: function (d) { this.e.delay = d; },
        is_complete: function () { return this.e.isComplete(); },
        get_track_complete: function () { return this.e.getTrackComplete ? this.e.getTrackComplete() : 0; }
    };
    function wrapE(e) { return e ? new Entry(e) : null; }
    /** SpineAnimationState (loop mặc định true như spine-godot). */
    function State(v) { this.v = v; }
    State.prototype = {
        set_animation: function (name, loop, track) {
            if (!this.v.data.findAnimation(name)) return null;
            this.v._ready = false;
            return wrapE(this.v.state.setAnimation(track || 0, name, loop === undefined ? true : !!loop));
        },
        add_animation: function (name, delay, loop, track) {
            if (!this.v.data.findAnimation(name)) return null;
            return wrapE(this.v.state.addAnimation(track || 0, name, loop === undefined ? true : !!loop, delay || 0));
        },
        set_empty_animation: function (track, mix) { return wrapE(this.v.state.setEmptyAnimation(track || 0, mix || 0)); },
        add_empty_animation: function (track, mix, delay) { return wrapE(this.v.state.addEmptyAnimation(track || 0, mix || 0, delay || 0)); },
        set_empty_animations: function (mix) { this.v.state.setEmptyAnimations(mix || 0); },
        get_current: function (track) { return wrapE(this.v.state.getCurrent(track || 0)); },
        clear_tracks: function () { this.v.state.clearTracks(); },
        clear_track: function (t) { this.v.state.clearTrack(t || 0); },
        get_time_scale: function () { return this.v.state.timeScale; },
        set_time_scale: function (s) { this.v.state.timeScale = s; }
    };
    /** SpineSkeleton. */
    function Skel(v) { this.v = v; }
    Skel.prototype = {
        set_skin_by_name: function (n) { this.v.skeleton.setSkinByName(n); this.v._ready = false; },
        set_skin: function (s) { this.v.skeleton.setSkin(s && s.s ? s.s : s); this.v._ready = false; },
        set_to_setup_pose: function () { this.v.skeleton.setToSetupPose(); this.v._ready = false; },
        set_bones_to_setup_pose: function () { this.v.skeleton.setBonesToSetupPose(); this.v._ready = false; },
        set_slots_to_setup_pose: function () { this.v.skeleton.setSlotsToSetupPose(); this.v._ready = false; },
        get_data: function () { return new SData(this.v.data); },
        find_bone: function (name) { return this.v.skeleton.findBone(name); },
        find_slot: function (name) { return this.v.skeleton.findSlot(name); },
        get_x: function () { return this.v.skeleton.x; },
        get_y: function () { return this.v.skeleton.y; }
    };
    /** SpineSkeletonDataResource / SkeletonData. */
    function SData(sd) { this.sd = sd; }
    SData.prototype = {
        find_animation: function (n) { var a = this.sd ? this.sd.findAnimation(n) : null; return a ? new Anim(a) : null; },
        find_skin: function (n) { var s = this.sd ? this.sd.findSkin(n) : null; return s ? { s: s, get_name: function () { return s.name; } } : null; },
        get_animation_names: function () { return this.sd ? this.sd.animations.map(function (a) { return a.name; }) : []; },
        get_skin_names: function () { return this.sd ? this.sd.skins.map(function (s) { return s.name; }) : []; },
        is_skeleton_data_loaded: function () { return !!this.sd; }
    };
    /**
     * Gắn API spine-godot lên node SpineSprite của MDLayout: node.get_animation_state() / get_skeleton() /
     * get_skeleton_data_res() / update_skeleton(dt); signal animation_started / interrupted / ended / completed /
     * disposed / event phát trên node (sprite, state, entry[, event]). View tạo lần đầu cần (kể cả khi đang ẩn).
     */
    function bindNode(node, key) {
        node._spKey = key;
        node.spineView = function () {
            if (node._spv !== undefined) return node._spv;
            var sd = dataOf(key);
            var v = sd && View ? new View(sd) : null;
            node._spv = v;
            if (!v) { if (cc.log) cc.log('MDSpine: thieu ' + key); return null; }
            v._gnode = node;
            var st = new State(v);
            v.state.addListener({
                start: function (e) { node.emit('animation_started', node, st, wrapE(e)); },
                interrupt: function (e) { node.emit('animation_interrupted', node, st, wrapE(e)); },
                end: function (e) { node.emit('animation_ended', node, st, wrapE(e)); },
                dispose: function (e) { node.emit('animation_disposed', node, st, wrapE(e)); },
                complete: function (e) { node.emit('animation_completed', node, st, wrapE(e)); },
                event: function (e, ev) { node.emit('animation_event', node, st, wrapE(e), ev); }
            });
            node._spState = st;
            return v;
        };
        node.get_animation_state = function () { var v = node.spineView(); return v ? node._spState : null; };
        node.get_skeleton = function () { var v = node.spineView(); return v ? new Skel(v) : null; };
        node.get_skeleton_data_res = function () { var sd = dataOf(key); return sd ? new SData(sd) : null; };
        node.update_skeleton = function (dt) { var v = node.spineView(); if (v) { v.tick(dt || 0); if (v.isVisible()) v._build(); } };
    }

    return {
        DIR: DIR,
        PRUNE: true,                    // PANDOKU lag: _worldPruned tính rút gọn; false = updateWorldTransform đủ
        ok: function () { return !!S; },
        data: dataOf,
        /** Dữ liệu skeleton bọc kiểu SpineSkeletonDataResource (find_animation…), không cần node. */
        dataRes: function (key) { var sd = dataOf(key); return sd ? new SData(sd) : null; },
        bindNode: bindNode,
        /** Node skeleton theo khoá MDSpineData; null nếu thiếu dữ liệu / runtime. */
        create: function (key, skin) {
            var sd = dataOf(key);
            if (!sd) { if (typeof cc !== 'undefined' && cc.log) cc.log('MDSpine: thieu ' + key); return null; }
            var v = new View(sd);
            if (skin) v.setSkin(skin);
            return v;
        },
        _lost: lost,
        _View: View
    };
})();
