/**
 * AnimalDefs.js
 * 20 Animal draw functions for Animal Link game.
 * Each draw(dn, cx, cy, cs, selected) uses canvas coords (y-down, origin top-left).
 *   dn       = cc.DrawNode
 *   cx,cy    = center of tile in canvas coords
 *   cs       = cellSize (px) — also used as H for y-flip within the tile
 *   selected = bool, true if tile is currently selected (highlight)
 * Helper closures fr/fc/seg/poly convert to Cocos Y-up internally.
 */

// ── DRAW HELPERS (used only inside ANIMAL_DEFS draw functions) ──────────────
function _anFr(dn, H, x, y, w, h, color) {
    var ry = -y - h;
    dn.drawSolidRect(cc.p(x, ry), cc.p(x + w, ry + h), color);
}
function _anFc(dn, H, cx, cy, r, color) {
    dn.drawSolidCircle(cc.p(cx, -cy), r, 0, 20, color);
}
function _anSeg(dn, H, x1, y1, x2, y2, lw, color) {
    dn.drawSegment(cc.p(x1, -y1), cc.p(x2, -y2), lw, color);
}
function _anPoly(dn, H, pts, fillColor) {
    var verts = [];
    for (var i = 0; i < pts.length; i++)
        verts.push(cc.p(pts[i][0], -pts[i][1]));
    dn.drawPoly(verts, fillColor, 0, fillColor);
}

// ── ANIMAL DEFINITIONS ───────────────────────────────────────────────────────
var ANIMAL_DEFS = [
    // 0 — Mouse
    {
        id: 0, name: 'MOUSE',
        draw: function(dn, cx, cy, cs, selected) {
            // Tile background
            var bgColor = selected ? cc.color(255, 230, 50, 220) : cc.color(40, 40, 60, 200);
            _anFr(dn, cs, cx - cs/2, cy - cs/2, cs, cs, bgColor);
            // Draw a border
            var borderColor = selected ? cc.color(255, 255, 100, 255) : cc.color(80, 80, 120, 255);
            _anFr(dn, cs, cx - cs/2, cy - cs/2, cs, 2, borderColor);
            _anFr(dn, cs, cx - cs/2, cy + cs/2 - 2, cs, 2, borderColor);
            _anFr(dn, cs, cx - cs/2, cy - cs/2, 2, cs, borderColor);
            _anFr(dn, cs, cx + cs/2 - 2, cy - cs/2, 2, cs, borderColor);
            var h = cs * 0.42;
            // Body
            _anFc(dn,cs, cx, cy+h*0.05, h*0.62, cc.color(248,220,50));
            // Left ear (yellow base)
            _anPoly(dn,cs, [[cx-h*0.55,cy-h*0.35],[cx-h*0.78,cy-h*0.95],[cx-h*0.22,cy-h*0.60]], cc.color(248,220,50));
            // Left ear (black tip)
            _anPoly(dn,cs, [[cx-h*0.52,cy-h*0.52],[cx-h*0.75,cy-h*0.93],[cx-h*0.28,cy-h*0.65]], cc.color(20,20,20));
            // Right ear (yellow)
            _anPoly(dn,cs, [[cx+h*0.55,cy-h*0.35],[cx+h*0.78,cy-h*0.95],[cx+h*0.22,cy-h*0.60]], cc.color(248,220,50));
            // Right ear (black tip)
            _anPoly(dn,cs, [[cx+h*0.52,cy-h*0.52],[cx+h*0.75,cy-h*0.93],[cx+h*0.28,cy-h*0.65]], cc.color(20,20,20));
            // Red cheeks
            _anFc(dn,cs, cx-h*0.40, cy+h*0.08, h*0.20, cc.color(235,60,60));
            _anFc(dn,cs, cx+h*0.40, cy+h*0.08, h*0.20, cc.color(235,60,60));
            // Eyes
            _anFc(dn,cs, cx-h*0.26, cy-h*0.16, h*0.10, cc.color(20,20,20));
            _anFc(dn,cs, cx+h*0.26, cy-h*0.16, h*0.10, cc.color(20,20,20));
            // Lightning tail
            _anSeg(dn,cs, cx+h*0.65,cy+h*0.10, cx+h*0.90,cy-h*0.20, 2.5, cc.color(248,220,50));
            _anSeg(dn,cs, cx+h*0.90,cy-h*0.20, cx+h*0.68,cy-h*0.48, 2.5, cc.color(248,220,50));
            _anSeg(dn,cs, cx+h*0.68,cy-h*0.48, cx+h*0.92,cy-h*0.78, 2.5, cc.color(248,220,50));
        }
    },
    // 1 — Lizard
    {
        id: 1, name: 'LIZARD',
        draw: function(dn, cx, cy, cs, selected) {
            // Tile background
            var bgColor = selected ? cc.color(255, 230, 50, 220) : cc.color(40, 40, 60, 200);
            _anFr(dn, cs, cx - cs/2, cy - cs/2, cs, cs, bgColor);
            // Draw a border
            var borderColor = selected ? cc.color(255, 255, 100, 255) : cc.color(80, 80, 120, 255);
            _anFr(dn, cs, cx - cs/2, cy - cs/2, cs, 2, borderColor);
            _anFr(dn, cs, cx - cs/2, cy + cs/2 - 2, cs, 2, borderColor);
            _anFr(dn, cs, cx - cs/2, cy - cs/2, 2, cs, borderColor);
            _anFr(dn, cs, cx + cs/2 - 2, cy - cs/2, 2, cs, borderColor);
            var h = cs * 0.42;
            // Body (orange)
            _anFc(dn,cs, cx, cy, h*0.60, cc.color(240,120,40));
            // Cream belly
            _anFc(dn,cs, cx, cy+h*0.12, h*0.35, cc.color(255,220,170));
            // Eyes
            _anFc(dn,cs, cx-h*0.22, cy-h*0.18, h*0.10, cc.color(20,20,20));
            _anFc(dn,cs, cx+h*0.22, cy-h*0.18, h*0.10, cc.color(20,20,20));
            // Tail base
            _anSeg(dn,cs, cx+h*0.55,cy+h*0.35, cx+h*0.80,cy+h*0.10, 3, cc.color(240,120,40));
            _anSeg(dn,cs, cx+h*0.80,cy+h*0.10, cx+h*0.75,cy-h*0.15, 3, cc.color(240,120,40));
            // Flame tip (yellow→red)
            _anFc(dn,cs, cx+h*0.72,cy-h*0.25, h*0.14, cc.color(255,200,30));
            _anFc(dn,cs, cx+h*0.75,cy-h*0.32, h*0.09, cc.color(220,60,20));
        }
    },
    // 2 — Frog
    {
        id: 2, name: 'FROG',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Body (blue-green)
            _anFc(dn,H, cx, cy+h*0.05, h*0.60, cc.color(90,180,100));
            // Dark spots
            _anFc(dn,H, cx-h*0.30, cy+h*0.20, h*0.12, cc.color(60,130,70));
            _anFc(dn,H, cx+h*0.32, cy+h*0.25, h*0.10, cc.color(60,130,70));
            // Bulb on back (teal oval)
            _anFc(dn,H, cx-h*0.05, cy-h*0.38, h*0.25, cc.color(50,160,80));
            _anFc(dn,H, cx-h*0.05, cy-h*0.52, h*0.16, cc.color(80,200,100));
            // Eyes
            _anFc(dn,H, cx-h*0.22, cy-h*0.08, h*0.10, cc.color(200,50,50));
            _anFc(dn,H, cx+h*0.22, cy-h*0.08, h*0.10, cc.color(200,50,50));
        }
    },
    // 3 — Turtle
    {
        id: 3, name: 'TURTLE',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Shell (brown hex)
            _anFc(dn,H, cx, cy+h*0.08, h*0.62, cc.color(160,100,50));
            // Body (blue)
            _anFc(dn,H, cx, cy, h*0.52, cc.color(80,150,220));
            // Shell line pattern
            _anSeg(dn,H, cx,cy-h*0.45, cx,cy+h*0.45, 1.5, cc.color(120,70,30));
            _anSeg(dn,H, cx-h*0.40,cy, cx+h*0.40,cy, 1.5, cc.color(120,70,30));
            // Eyes
            _anFc(dn,H, cx-h*0.20, cy-h*0.15, h*0.11, cc.color(20,20,20));
            _anFc(dn,H, cx+h*0.20, cy-h*0.15, h*0.11, cc.color(20,20,20));
            // Tail curl
            _anSeg(dn,H, cx+h*0.52,cy+h*0.30, cx+h*0.78,cy+h*0.15, 3, cc.color(80,150,220));
            _anSeg(dn,H, cx+h*0.78,cy+h*0.15, cx+h*0.82,cy-h*0.05, 2.5, cc.color(80,150,220));
        }
    },
    // 4 — Bunny
    {
        id: 4, name: 'BUNNY',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Large pink body
            _anFc(dn,H, cx, cy, h*0.72, cc.color(255,170,200));
            // Big teal eyes
            _anFc(dn,H, cx-h*0.26, cy-h*0.12, h*0.18, cc.color(60,190,200));
            _anFc(dn,H, cx+h*0.26, cy-h*0.12, h*0.18, cc.color(60,190,200));
            // Eye shine
            _anFc(dn,H, cx-h*0.22, cy-h*0.16, h*0.06, cc.color(255,255,255));
            _anFc(dn,H, cx+h*0.30, cy-h*0.16, h*0.06, cc.color(255,255,255));
            // Small ears
            _anPoly(dn,H, [[cx-h*0.60,cy-h*0.55],[cx-h*0.48,cy-h*0.82],[cx-h*0.30,cy-h*0.58]], cc.color(255,140,180));
            _anPoly(dn,H, [[cx+h*0.60,cy-h*0.55],[cx+h*0.48,cy-h*0.82],[cx+h*0.30,cy-h*0.58]], cc.color(255,140,180));
            // Mouth
            _anSeg(dn,H, cx-h*0.12,cy+h*0.18, cx+h*0.12,cy+h*0.18, 1.5, cc.color(180,60,100));
            // Curl on head
            _anSeg(dn,H, cx,cy-h*0.68, cx-h*0.10,cy-h*0.82, 2, cc.color(255,140,180));
        }
    },
    // 5 — Cat
    {
        id: 5, name: 'CAT',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Body
            _anFc(dn,H, cx, cy, h*0.58, cc.color(220,200,130));
            // Ears (pointed black tips)
            _anPoly(dn,H, [[cx-h*0.45,cy-h*0.48],[cx-h*0.62,cy-h*0.90],[cx-h*0.20,cy-h*0.62]], cc.color(220,200,130));
            _anPoly(dn,H, [[cx-h*0.50,cy-h*0.58],[cx-h*0.60,cy-h*0.88],[cx-h*0.26,cy-h*0.68]], cc.color(20,20,20));
            _anPoly(dn,H, [[cx+h*0.45,cy-h*0.48],[cx+h*0.62,cy-h*0.90],[cx+h*0.20,cy-h*0.62]], cc.color(220,200,130));
            _anPoly(dn,H, [[cx+h*0.50,cy-h*0.58],[cx+h*0.60,cy-h*0.88],[cx+h*0.26,cy-h*0.68]], cc.color(20,20,20));
            // Gold coin on forehead
            _anFc(dn,H, cx, cy-h*0.35, h*0.16, cc.color(255,200,20));
            // Eyes
            _anFc(dn,H, cx-h*0.22, cy-h*0.10, h*0.10, cc.color(20,20,20));
            _anFc(dn,H, cx+h*0.22, cy-h*0.10, h*0.10, cc.color(20,20,20));
            // Whiskers
            _anSeg(dn,H, cx-h*0.25,cy+h*0.08, cx-h*0.78,cy+h*0.02, 1, cc.color(80,80,80));
            _anSeg(dn,H, cx+h*0.25,cy+h*0.08, cx+h*0.78,cy+h*0.02, 1, cc.color(80,80,80));
        }
    },
    // 6 — Duck
    {
        id: 6, name: 'DUCK',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Body (pale cream/yellow)
            _anFc(dn,H, cx, cy, h*0.60, cc.color(240,225,170));
            // Duck bill (orange flat)
            _anFr(dn,H, cx-h*0.22, cy+h*0.02, h*0.44, h*0.18, cc.color(220,130,50));
            // Eyes
            _anFc(dn,H, cx-h*0.22, cy-h*0.20, h*0.12, cc.color(20,20,20));
            _anFc(dn,H, cx+h*0.22, cy-h*0.20, h*0.12, cc.color(20,20,20));
            // Hands on head (small circles top)
            _anFc(dn,H, cx-h*0.38, cy-h*0.55, h*0.14, cc.color(240,225,170));
            _anFc(dn,H, cx+h*0.38, cy-h*0.55, h*0.14, cc.color(240,225,170));
            // Tuft on top
            _anSeg(dn,H, cx,cy-h*0.60, cx,cy-h*0.85, 2.5, cc.color(200,180,120));
        }
    },
    // 7 — Bat
    {
        id: 7, name: 'BAT',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Body (dark purple)
            _anFc(dn,H, cx, cy, h*0.68, cc.color(90,40,130));
            // Red eyes
            _anFc(dn,H, cx-h*0.24, cy-h*0.15, h*0.14, cc.color(220,50,50));
            _anFc(dn,H, cx+h*0.24, cy-h*0.15, h*0.14, cc.color(220,50,50));
            // White pupils
            _anFc(dn,H, cx-h*0.24, cy-h*0.15, h*0.06, cc.color(255,255,255));
            _anFc(dn,H, cx+h*0.24, cy-h*0.15, h*0.06, cc.color(255,255,255));
            // Wide grin
            _anPoly(dn,H, [
                [cx-h*0.48,cy+h*0.22],[cx-h*0.30,cy+h*0.42],[cx-h*0.10,cy+h*0.30],
                [cx+h*0.10,cy+h*0.42],[cx+h*0.30,cy+h*0.30],[cx+h*0.48,cy+h*0.22]
            ], cc.color(255,255,255));
            // Spiky teeth
            _anPoly(dn,H, [[cx-h*0.35,cy+h*0.42],[cx-h*0.25,cy+h*0.22],[cx-h*0.15,cy+h*0.42]], cc.color(90,40,130));
            _anPoly(dn,H, [[cx+h*0.05,cy+h*0.42],[cx+h*0.15,cy+h*0.22],[cx+h*0.25,cy+h*0.42]], cc.color(90,40,130));
        }
    },
    // 8 — Bear
    {
        id: 8, name: 'BEAR',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Huge round body (blue-gray)
            _anFc(dn,H, cx, cy+h*0.10, h*0.80, cc.color(100,120,150));
            // Cream belly
            _anFc(dn,H, cx, cy+h*0.30, h*0.52, cc.color(220,210,180));
            // Tiny sleepy eyes
            _anSeg(dn,H, cx-h*0.28,cy-h*0.18, cx-h*0.12,cy-h*0.18, 2, cc.color(20,20,20));
            _anSeg(dn,H, cx+h*0.12,cy-h*0.18, cx+h*0.28,cy-h*0.18, 2, cc.color(20,20,20));
            // Ears
            _anFc(dn,H, cx-h*0.72, cy-h*0.28, h*0.18, cc.color(100,120,150));
            _anFc(dn,H, cx+h*0.72, cy-h*0.28, h*0.18, cc.color(100,120,150));
        }
    },
    // 9 — Fox
    {
        id: 9, name: 'FOX',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Body (brown)
            _anFc(dn,H, cx, cy, h*0.55, cc.color(160,110,55));
            // Big fluffy white collar
            _anFc(dn,H, cx, cy+h*0.10, h*0.45, cc.color(240,230,210));
            // Head
            _anFc(dn,H, cx, cy-h*0.15, h*0.40, cc.color(160,110,55));
            // Ears (large pointed)
            _anPoly(dn,H, [[cx-h*0.30,cy-h*0.42],[cx-h*0.55,cy-h*0.90],[cx-h*0.08,cy-h*0.60]], cc.color(160,110,55));
            _anPoly(dn,H, [[cx+h*0.30,cy-h*0.42],[cx+h*0.55,cy-h*0.90],[cx+h*0.08,cy-h*0.60]], cc.color(160,110,55));
            // Ear inner (pink)
            _anPoly(dn,H, [[cx-h*0.30,cy-h*0.50],[cx-h*0.50,cy-h*0.85],[cx-h*0.14,cy-h*0.65]], cc.color(210,150,150));
            _anPoly(dn,H, [[cx+h*0.30,cy-h*0.50],[cx+h*0.50,cy-h*0.85],[cx+h*0.14,cy-h*0.65]], cc.color(210,150,150));
            // Eyes
            _anFc(dn,H, cx-h*0.20, cy-h*0.20, h*0.10, cc.color(80,50,20));
            _anFc(dn,H, cx+h*0.20, cy-h*0.20, h*0.10, cc.color(80,50,20));
        }
    },
    // 10 — Hamster
    {
        id: 10, name: 'HAMSTER',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Large purple-gray head
            _anFc(dn,H, cx, cy-h*0.15, h*0.52, cc.color(170,140,200));
            // Body (slimmer)
            _anFc(dn,H, cx, cy+h*0.25, h*0.38, cc.color(170,140,200));
            // Long thin tail
            _anSeg(dn,H, cx+h*0.35,cy+h*0.50, cx+h*0.80,cy+h*0.20, 3, cc.color(170,140,200));
            _anSeg(dn,H, cx+h*0.80,cy+h*0.20, cx+h*0.88,cy-h*0.10, 3, cc.color(170,140,200));
            _anFc(dn,H, cx+h*0.88, cy-h*0.18, h*0.12, cc.color(170,140,200));
            // Eyes (blue)
            _anFc(dn,H, cx-h*0.22, cy-h*0.22, h*0.11, cc.color(100,150,255));
            _anFc(dn,H, cx+h*0.22, cy-h*0.22, h*0.11, cc.color(100,150,255));
            // Y-chest mark
            _anSeg(dn,H, cx,cy+h*0.05, cx-h*0.18,cy-h*0.12, 2, cc.color(130,100,170));
            _anSeg(dn,H, cx,cy+h*0.05, cx+h*0.18,cy-h*0.12, 2, cc.color(130,100,170));
            _anSeg(dn,H, cx,cy+h*0.05, cx,cy+h*0.32, 2, cc.color(130,100,170));
        }
    },
    // 11 — Snake
    {
        id: 11, name: 'SNAKE',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Rocky gray circle body
            _anFc(dn,H, cx, cy, h*0.65, cc.color(150,140,120));
            // Rock texture cracks
            _anSeg(dn,H, cx-h*0.30,cy-h*0.20, cx-h*0.10,cy+h*0.15, 1.5, cc.color(100,90,75));
            _anSeg(dn,H, cx+h*0.10,cy-h*0.30, cx+h*0.35,cy+h*0.05, 1.5, cc.color(100,90,75));
            // Eyes (angry)
            _anFc(dn,H, cx-h*0.22, cy-h*0.15, h*0.13, cc.color(200,180,100));
            _anFc(dn,H, cx+h*0.22, cy-h*0.15, h*0.13, cc.color(200,180,100));
            _anFc(dn,H, cx-h*0.22, cy-h*0.15, h*0.07, cc.color(20,20,20));
            _anFc(dn,H, cx+h*0.22, cy-h*0.15, h*0.07, cc.color(20,20,20));
            // Fist arms
            _anFc(dn,H, cx-h*0.80, cy+h*0.15, h*0.20, cc.color(150,140,120));
            _anFc(dn,H, cx+h*0.80, cy+h*0.15, h*0.20, cc.color(150,140,120));
        }
    },
    // 12 — Fish
    {
        id: 12, name: 'FISH',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Body (red-orange fish)
            _anFc(dn,H, cx, cy, h*0.58, cc.color(220,80,50));
            // Scales pattern
            _anSeg(dn,H, cx-h*0.30,cy-h*0.10, cx-h*0.30,cy+h*0.30, 1.5, cc.color(180,50,30));
            _anSeg(dn,H, cx+h*0.05,cy-h*0.15, cx+h*0.05,cy+h*0.25, 1.5, cc.color(180,50,30));
            _anSeg(dn,H, cx-h*0.12,cy, cx-h*0.12,cy+h*0.35, 1.5, cc.color(180,50,30));
            // Open mouth
            _anFr(dn,H, cx-h*0.20,cy+h*0.22, h*0.40,h*0.16, cc.color(240,160,80));
            // Eyes
            _anFc(dn,H, cx-h*0.28, cy-h*0.18, h*0.12, cc.color(255,255,200));
            _anFc(dn,H, cx-h*0.28, cy-h*0.18, h*0.06, cc.color(20,20,20));
            // Tail fin
            _anPoly(dn,H, [[cx+h*0.55,cy],[cx+h*0.95,cy-h*0.35],[cx+h*0.95,cy+h*0.35]], cc.color(220,80,50));
        }
    },
    // 13 — Deer
    {
        id: 13, name: 'DEER',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Body (light pink)
            _anFc(dn,H, cx, cy+h*0.05, h*0.62, cc.color(240,175,185));
            // Blank large eyes
            _anFc(dn,H, cx-h*0.24, cy-h*0.15, h*0.16, cc.color(80,160,220));
            _anFc(dn,H, cx+h*0.24, cy-h*0.15, h*0.16, cc.color(80,160,220));
            _anFc(dn,H, cx-h*0.24, cy-h*0.15, h*0.07, cc.color(20,20,20));
            _anFc(dn,H, cx+h*0.24, cy-h*0.15, h*0.07, cc.color(20,20,20));
            // Dopey open mouth
            _anFr(dn,H, cx-h*0.18,cy+h*0.15, h*0.36,h*0.14, cc.color(200,100,100));
            // Long drooping tail
            _anSeg(dn,H, cx+h*0.58,cy+h*0.28, cx+h*0.88,cy+h*0.55, 4, cc.color(240,175,185));
            _anSeg(dn,H, cx+h*0.88,cy+h*0.55, cx+h*0.72,cy+h*0.82, 3.5, cc.color(240,175,185));
        }
    },
    // 14 — Vixen
    {
        id: 14, name: 'VIXEN',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Body (red-brown)
            _anFc(dn,H, cx, cy, h*0.55, cc.color(200,110,60));
            // Cream face
            _anFc(dn,H, cx, cy-h*0.05, h*0.35, cc.color(250,220,180));
            // Eyes
            _anFc(dn,H, cx-h*0.18, cy-h*0.15, h*0.10, cc.color(100,50,20));
            _anFc(dn,H, cx+h*0.18, cy-h*0.15, h*0.10, cc.color(100,50,20));
            // 6 curly tails (3 left, 3 right)
            _anSeg(dn,H, cx+h*0.52,cy+h*0.22, cx+h*0.82,cy+h*0.05, 3, cc.color(200,110,60));
            _anSeg(dn,H, cx+h*0.52,cy+h*0.22, cx+h*0.75,cy-h*0.05, 2.5, cc.color(200,110,60));
            _anSeg(dn,H, cx+h*0.52,cy+h*0.22, cx+h*0.78,cy+h*0.28, 2.5, cc.color(200,110,60));
            _anFc(dn,H, cx+h*0.82,cy+h*0.05, h*0.10, cc.color(250,180,100));
            _anFc(dn,H, cx+h*0.75,cy-h*0.05, h*0.09, cc.color(250,180,100));
            _anFc(dn,H, cx+h*0.78,cy+h*0.28, h*0.09, cc.color(250,180,100));
            // Head tuft
            _anSeg(dn,H, cx-h*0.05,cy-h*0.55, cx-h*0.15,cy-h*0.82, 2.5, cc.color(250,180,100));
        }
    },
    // 15 — Dog
    {
        id: 15, name: 'DOG',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Muscular body (blue-gray)
            _anFc(dn,H, cx, cy, h*0.58, cc.color(110,140,180));
            // Big head
            _anFc(dn,H, cx, cy-h*0.28, h*0.42, cc.color(110,140,180));
            // 3 ridge bumps on head
            _anFc(dn,H, cx-h*0.22, cy-h*0.68, h*0.10, cc.color(90,115,155));
            _anFc(dn,H, cx,         cy-h*0.72, h*0.10, cc.color(90,115,155));
            _anFc(dn,H, cx+h*0.22, cy-h*0.68, h*0.10, cc.color(90,115,155));
            // Eyes
            _anFc(dn,H, cx-h*0.20, cy-h*0.32, h*0.09, cc.color(200,30,30));
            _anFc(dn,H, cx+h*0.20, cy-h*0.32, h*0.09, cc.color(200,30,30));
            // Muscle arms
            _anFc(dn,H, cx-h*0.72, cy, h*0.20, cc.color(110,140,180));
            _anFc(dn,H, cx+h*0.72, cy, h*0.20, cc.color(110,140,180));
            // Muscle lines
            _anSeg(dn,H, cx-h*0.20,cy+h*0.05, cx-h*0.20,cy+h*0.38, 1.5, cc.color(80,110,150));
            _anSeg(dn,H, cx+h*0.05,cy+h*0.05, cx+h*0.05,cy+h*0.38, 1.5, cc.color(80,110,150));
        }
    },
    // 16 — Slime
    {
        id: 16, name: 'SLIME',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Purple smoke base (larger, faded)
            _anFc(dn,H, cx, cy, h*0.78, cc.color(80,40,120,80));
            // Main ghost sphere
            _anFc(dn,H, cx, cy, h*0.55, cc.color(80,40,120));
            // Wispy tendrils
            _anSeg(dn,H, cx-h*0.55,cy+h*0.05, cx-h*0.88,cy-h*0.12, 2.5, cc.color(80,40,120,150));
            _anSeg(dn,H, cx+h*0.55,cy+h*0.05, cx+h*0.88,cy-h*0.12, 2.5, cc.color(80,40,120,150));
            _anSeg(dn,H, cx,cy+h*0.55, cx-h*0.15,cy+h*0.88, 2.5, cc.color(80,40,120,150));
            // Eyes (large white)
            _anFc(dn,H, cx-h*0.22, cy-h*0.10, h*0.18, cc.color(255,255,255));
            _anFc(dn,H, cx+h*0.22, cy-h*0.10, h*0.18, cc.color(255,255,255));
            _anFc(dn,H, cx-h*0.22, cy-h*0.10, h*0.09, cc.color(20,20,20));
            _anFc(dn,H, cx+h*0.22, cy-h*0.10, h*0.09, cc.color(20,20,20));
        }
    },
    // 17 — Monkey
    {
        id: 17, name: 'MONKEY',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Body (golden yellow — distinct from Mouse)
            _anFc(dn,H, cx, cy, h*0.55, cc.color(210,175,40));
            // Head
            _anFc(dn,H, cx, cy-h*0.25, h*0.38, cc.color(210,175,40));
            // V mustache
            _anSeg(dn,H, cx,cy+h*0.12, cx-h*0.28,cy-h*0.05, 2, cc.color(160,120,20));
            _anSeg(dn,H, cx,cy+h*0.12, cx+h*0.28,cy-h*0.05, 2, cc.color(160,120,20));
            // Eyes (narrow)
            _anSeg(dn,H, cx-h*0.30,cy-h*0.30, cx-h*0.12,cy-h*0.30, 2, cc.color(20,20,20));
            _anSeg(dn,H, cx+h*0.12,cy-h*0.30, cx+h*0.30,cy-h*0.30, 2, cc.color(20,20,20));
            // Two spoons (left arm + right arm)
            _anSeg(dn,H, cx-h*0.35,cy+h*0.30, cx-h*0.70,cy-h*0.10, 3, cc.color(190,160,40));
            _anFc(dn,H, cx-h*0.72, cy-h*0.18, h*0.14, cc.color(190,160,40));
            _anSeg(dn,H, cx+h*0.35,cy+h*0.30, cx+h*0.70,cy-h*0.10, 3, cc.color(190,160,40));
            _anFc(dn,H, cx+h*0.72, cy-h*0.18, h*0.14, cc.color(190,160,40));
        }
    },
    // 18 — Whale
    {
        id: 18, name: 'WHALE',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Body (pink)
            _anFc(dn,H, cx, cy, h*0.62, cc.color(255,160,185));
            // Round ears with inner pink
            _anFc(dn,H, cx-h*0.58, cy-h*0.42, h*0.18, cc.color(255,160,185));
            _anFc(dn,H, cx-h*0.58, cy-h*0.42, h*0.10, cc.color(220,100,140));
            _anFc(dn,H, cx+h*0.58, cy-h*0.42, h*0.18, cc.color(255,160,185));
            _anFc(dn,H, cx+h*0.58, cy-h*0.42, h*0.10, cc.color(220,100,140));
            // Star on forehead
            _anPoly(dn,H, [
                [cx,cy-h*0.62],[cx-h*0.06,cy-h*0.44],[cx-h*0.18,cy-h*0.44],
                [cx-h*0.08,cy-h*0.33],[cx-h*0.12,cy-h*0.18],[cx,cy-h*0.26],
                [cx+h*0.12,cy-h*0.18],[cx+h*0.08,cy-h*0.33],[cx+h*0.18,cy-h*0.44],[cx+h*0.06,cy-h*0.44]
            ], cc.color(255,230,80));
            // Eyes
            _anFc(dn,H, cx-h*0.20, cy-h*0.10, h*0.10, cc.color(80,50,80));
            _anFc(dn,H, cx+h*0.20, cy-h*0.10, h*0.10, cc.color(80,50,80));
            // Stubby wings
            _anPoly(dn,H, [[cx-h*0.60,cy+h*0.10],[cx-h*0.88,cy-h*0.10],[cx-h*0.55,cy+h*0.35]], cc.color(255,200,215));
            _anPoly(dn,H, [[cx+h*0.60,cy+h*0.10],[cx+h*0.88,cy-h*0.10],[cx+h*0.55,cy+h*0.35]], cc.color(255,200,215));
        }
    },
    // 19 — Dragon
    {
        id: 19, name: 'DRAGON',
        draw: function(dn, cx, cy, cs, selected) {
            var H = cs;
            var bgColor = selected ? cc.color(255,230,50,220) : cc.color(40,40,60,200);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, cs, bgColor);
            var bc = selected ? cc.color(255,255,100,255) : cc.color(80,80,120,255);
            _anFr(dn,H, cx-cs/2, cy-cs/2, cs, 2, bc); _anFr(dn,H, cx-cs/2, cy+cs/2-2, cs, 2, bc);
            _anFr(dn,H, cx-cs/2, cy-cs/2, 2, cs, bc); _anFr(dn,H, cx+cs/2-2, cy-cs/2, 2, cs, bc);
            var h = cs * 0.42;
            // Shell (large, spotted, bottom-heavy)
            _anFc(dn,H, cx, cy+h*0.18, h*0.68, cc.color(80,150,180));
            // Shell spots
            _anFc(dn,H, cx-h*0.28, cy+h*0.28, h*0.10, cc.color(50,110,145));
            _anFc(dn,H, cx+h*0.28, cy+h*0.18, h*0.09, cc.color(50,110,145));
            _anFc(dn,H, cx+h*0.05, cy+h*0.48, h*0.10, cc.color(50,110,145));
            // Long neck (teal)
            _anSeg(dn,H, cx-h*0.25,cy-h*0.05, cx-h*0.35,cy-h*0.55, 8, cc.color(100,180,160));
            // Head
            _anFc(dn,H, cx-h*0.40, cy-h*0.62, h*0.22, cc.color(100,180,160));
            // Eye
            _anFc(dn,H, cx-h*0.48, cy-h*0.68, h*0.08, cc.color(20,20,20));
            // Water line
            _anSeg(dn,H, cx-h*0.65,cy+h*0.10, cx+h*0.65,cy+h*0.10, 1.5, cc.color(150,220,255));
        }
    }
];
