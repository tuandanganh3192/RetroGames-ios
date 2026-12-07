/**
 * AnimalLevels.js
 * 50 level configs and board shape generators for Animal Link game.
 *
 * Thay đổi so với bản gốc:
 *   Bản gốc có 5 màn giống hệt nhau trong mỗi nhóm (cùng cols/rows/types/time).
 *   Người chơi làm màn 1 xong rồi chơi màn 2 không thấy gì thay đổi → bỏ game.
 *   Giờ mỗi màn trong nhóm có timeLimit giảm dần và hints giảm dần,
 *   tạo cảm giác leo thang rõ ràng dù board vẫn random mỗi ván.
 */

var ANIMAL_BOARD_SHAPES = {
    /**
     * Returns an array of {row, col} objects representing active cells for the given shape.
     * Guaranteed to return an even number of cells.
     * @param {string} shape - 'rectangle'|'L'|'T'|'cross'|'diamond'|'plus'|'complex'
     * @param {number} cols
     * @param {number} rows
     * @returns {{row: number, col: number}[]}
     */
    getActiveCells: function(shape, cols, rows) {
        var cells = [];
        var r, c;
        var centerRow = Math.floor(rows / 2);
        var centerCol = Math.floor(cols / 2);

        if (shape === 'rectangle' || shape === 'complex') {
            // All cells active
            for (r = 0; r < rows; r++) {
                for (c = 0; c < cols; c++) {
                    cells.push({ row: r, col: c });
                }
            }

        } else if (shape === 'L') {
            // Full grid minus top-right quadrant
            // Remove rows 0..(floor(rows/2)-1), cols floor(cols/2)..(cols-1)
            var removeRowMax = Math.floor(rows / 2) - 1;
            var removeColMin = Math.floor(cols / 2);
            for (r = 0; r < rows; r++) {
                for (c = 0; c < cols; c++) {
                    if (r <= removeRowMax && c >= removeColMin) {
                        continue; // removed (top-right quadrant)
                    }
                    cells.push({ row: r, col: c });
                }
            }

        } else if (shape === 'T') {
            // Full grid minus bottom-left and bottom-right corners
            // cornerH = floor(rows/3), cornerW = floor(cols/4)
            // Remove: rows 0..(cornerH-1) cols 0..(cornerW-1)
            //     AND rows 0..(cornerH-1) cols (cols-cornerW)..(cols-1)
            var cornerH = Math.floor(rows / 3);
            var cornerW = Math.floor(cols / 4);
            for (r = 0; r < rows; r++) {
                for (c = 0; c < cols; c++) {
                    var inTopLeft  = (r <= cornerH - 1) && (c <= cornerW - 1);
                    var inTopRight = (r <= cornerH - 1) && (c >= cols - cornerW);
                    if (inTopLeft || inTopRight) {
                        continue;
                    }
                    cells.push({ row: r, col: c });
                }
            }

        } else if (shape === 'cross') {
            // Only row==floor(rows/2) OR col==floor(cols/2) active
            for (r = 0; r < rows; r++) {
                for (c = 0; c < cols; c++) {
                    if (r === centerRow || c === centerCol) {
                        cells.push({ row: r, col: c });
                    }
                }
            }

        } else if (shape === 'diamond') {
            // Cells where |row-centerRow| + |col-centerCol| <= floor(min(rows,cols)/2)
            var radius = Math.floor(Math.min(rows, cols) / 2);
            for (r = 0; r < rows; r++) {
                for (c = 0; c < cols; c++) {
                    if (Math.abs(r - centerRow) + Math.abs(c - centerCol) <= radius) {
                        cells.push({ row: r, col: c });
                    }
                }
            }

        } else if (shape === 'plus') {
            // Two-center-row and two-center-col union
            // centerR = floor(rows/2); active if row==centerR || row==centerR-1
            // centerC = floor(cols/2); active if col==centerC || col==centerC-1
            var centerR = Math.floor(rows / 2);
            var centerC = Math.floor(cols / 2);
            for (r = 0; r < rows; r++) {
                for (c = 0; c < cols; c++) {
                    var inHorizBand = (r === centerR || r === centerR - 1);
                    var inVertBand  = (c === centerC || c === centerC - 1);
                    if (inHorizBand || inVertBand) {
                        cells.push({ row: r, col: c });
                    }
                }
            }
        }

        // Guarantee even count
        if (cells.length % 2 !== 0) {
            cells.pop();
        }

        return cells;
    }
};

/**
 * 50 level configurations for the Animal Link game.
 * Index 0 = Level 1, Index 49 = Level 50.
 *
 * Fields:
 *   shape        - board shape key for ANIMAL_BOARD_SHAPES.getActiveCells
 *   cols         - number of columns in the grid
 *   rows         - number of rows in the grid
 *   animalTypes  - how many of the 20 available animal types are used
 *   timeLimit    - seconds allowed to complete the level
 *   hints        - number of hints available per level
 */
var ANIMAL_LEVELS = [
    // --- Levels 1-5: rectangle 6x6, types 4→6, time 120→105 ---
    // Kelompok pembuka: papan kecil, toleransi waktu besar, hints banyak
    { shape: 'rectangle', cols: 6,  rows: 6,  animalTypes: 4,  timeLimit: 120, hints: 3 }, // 1
    { shape: 'rectangle', cols: 6,  rows: 6,  animalTypes: 4,  timeLimit: 115, hints: 3 }, // 2
    { shape: 'rectangle', cols: 6,  rows: 6,  animalTypes: 5,  timeLimit: 110, hints: 3 }, // 3
    { shape: 'rectangle', cols: 6,  rows: 6,  animalTypes: 5,  timeLimit: 108, hints: 2 }, // 4
    { shape: 'rectangle', cols: 6,  rows: 6,  animalTypes: 6,  timeLimit: 105, hints: 2 }, // 5

    // --- Levels 6-10: rectangle 8x6, types 6→8, time 110→94 ---
    { shape: 'rectangle', cols: 8,  rows: 6,  animalTypes: 6,  timeLimit: 110, hints: 3 }, // 6
    { shape: 'rectangle', cols: 8,  rows: 6,  animalTypes: 7,  timeLimit: 105, hints: 3 }, // 7
    { shape: 'rectangle', cols: 8,  rows: 6,  animalTypes: 7,  timeLimit: 100, hints: 2 }, // 8
    { shape: 'rectangle', cols: 8,  rows: 6,  animalTypes: 8,  timeLimit:  97, hints: 2 }, // 9
    { shape: 'rectangle', cols: 8,  rows: 6,  animalTypes: 8,  timeLimit:  94, hints: 2 }, // 10

    // --- Levels 11-15: rectangle 8x8, types 8→10, time 100→82 ---
    { shape: 'rectangle', cols: 8,  rows: 8,  animalTypes: 8,  timeLimit: 100, hints: 2 }, // 11
    { shape: 'rectangle', cols: 8,  rows: 8,  animalTypes: 9,  timeLimit:  95, hints: 2 }, // 12
    { shape: 'rectangle', cols: 8,  rows: 8,  animalTypes: 9,  timeLimit:  90, hints: 2 }, // 13
    { shape: 'rectangle', cols: 8,  rows: 8,  animalTypes: 10, timeLimit:  86, hints: 1 }, // 14
    { shape: 'rectangle', cols: 8,  rows: 8,  animalTypes: 10, timeLimit:  82, hints: 1 }, // 15

    // --- Levels 16-20: rectangle 10x8, types 10→12, time 90→74 ---
    { shape: 'rectangle', cols: 10, rows: 8,  animalTypes: 10, timeLimit:  90, hints: 2 }, // 16
    { shape: 'rectangle', cols: 10, rows: 8,  animalTypes: 11, timeLimit:  86, hints: 2 }, // 17
    { shape: 'rectangle', cols: 10, rows: 8,  animalTypes: 11, timeLimit:  82, hints: 1 }, // 18
    { shape: 'rectangle', cols: 10, rows: 8,  animalTypes: 12, timeLimit:  78, hints: 1 }, // 19
    { shape: 'rectangle', cols: 10, rows: 8,  animalTypes: 12, timeLimit:  74, hints: 1 }, // 20

    // --- Levels 21-25: L 10x8, types 12→14, time 90→72 ---
    { shape: 'L',         cols: 10, rows: 8,  animalTypes: 12, timeLimit:  90, hints: 2 }, // 21
    { shape: 'L',         cols: 10, rows: 8,  animalTypes: 12, timeLimit:  85, hints: 2 }, // 22
    { shape: 'L',         cols: 10, rows: 8,  animalTypes: 13, timeLimit:  81, hints: 1 }, // 23
    { shape: 'L',         cols: 10, rows: 8,  animalTypes: 13, timeLimit:  77, hints: 1 }, // 24
    { shape: 'L',         cols: 10, rows: 8,  animalTypes: 14, timeLimit:  72, hints: 1 }, // 25

    // --- Levels 26-30: T 12x8, types 10→12, time 80→64 ---
    { shape: 'T',         cols: 12, rows: 8,  animalTypes: 10, timeLimit:  80, hints: 2 }, // 26
    { shape: 'T',         cols: 12, rows: 8,  animalTypes: 11, timeLimit:  76, hints: 1 }, // 27
    { shape: 'T',         cols: 12, rows: 8,  animalTypes: 11, timeLimit:  72, hints: 1 }, // 28
    { shape: 'T',         cols: 12, rows: 8,  animalTypes: 12, timeLimit:  68, hints: 1 }, // 29
    { shape: 'T',         cols: 12, rows: 8,  animalTypes: 12, timeLimit:  64, hints: 0 }, // 30

    // --- Levels 31-35: cross 12x10, 10 types, time 75→59 ---
    // cross 12x10: 12+10-1=21 cells → pop to 20 → 10 pairs; animalTypes phải ≤ 10
    { shape: 'cross',     cols: 12, rows: 10, animalTypes: 10, timeLimit:  75, hints: 1 }, // 31
    { shape: 'cross',     cols: 12, rows: 10, animalTypes: 10, timeLimit:  71, hints: 1 }, // 32
    { shape: 'cross',     cols: 12, rows: 10, animalTypes: 10, timeLimit:  67, hints: 0 }, // 33
    { shape: 'cross',     cols: 12, rows: 10, animalTypes: 10, timeLimit:  63, hints: 0 }, // 34
    { shape: 'cross',     cols: 12, rows: 10, animalTypes: 10, timeLimit:  59, hints: 0 }, // 35

    // --- Levels 36-40: diamond 12x10, types 10→12, time 70→55 ---
    { shape: 'diamond',   cols: 12, rows: 10, animalTypes: 10, timeLimit:  70, hints: 1 }, // 36
    { shape: 'diamond',   cols: 12, rows: 10, animalTypes: 11, timeLimit:  66, hints: 1 }, // 37
    { shape: 'diamond',   cols: 12, rows: 10, animalTypes: 11, timeLimit:  62, hints: 0 }, // 38
    { shape: 'diamond',   cols: 12, rows: 10, animalTypes: 12, timeLimit:  58, hints: 0 }, // 39
    { shape: 'diamond',   cols: 12, rows: 10, animalTypes: 12, timeLimit:  55, hints: 0 }, // 40

    // --- Levels 41-45: plus 14x10, types 14→16, time 65→52 ---
    { shape: 'plus',      cols: 14, rows: 10, animalTypes: 14, timeLimit:  65, hints: 1 }, // 41
    { shape: 'plus',      cols: 14, rows: 10, animalTypes: 14, timeLimit:  61, hints: 0 }, // 42
    { shape: 'plus',      cols: 14, rows: 10, animalTypes: 15, timeLimit:  58, hints: 0 }, // 43
    { shape: 'plus',      cols: 14, rows: 10, animalTypes: 15, timeLimit:  55, hints: 0 }, // 44
    { shape: 'plus',      cols: 14, rows: 10, animalTypes: 16, timeLimit:  52, hints: 0 }, // 45

    // --- Level 46: L 14x12, nhiều ô hơn, không hint ---
    { shape: 'L',         cols: 14, rows: 12, animalTypes: 16, timeLimit:  70, hints: 0 }, // 46

    // --- Level 47: T 14x12 ---
    { shape: 'T',         cols: 14, rows: 12, animalTypes: 17, timeLimit:  67, hints: 0 }, // 47

    // --- Level 48: plus 14x12 ---
    { shape: 'plus',      cols: 14, rows: 12, animalTypes: 18, timeLimit:  63, hints: 0 }, // 48

    // --- Level 49: diamond 14x12 ---
    { shape: 'diamond',   cols: 14, rows: 12, animalTypes: 19, timeLimit:  58, hints: 0 }, // 49

    // --- Level 50: rectangle 14x12, tất cả 20 loài, thời gian tối thiểu ---
    { shape: 'rectangle', cols: 14, rows: 12, animalTypes: 20, timeLimit:  55, hints: 0 }  // 50
];
