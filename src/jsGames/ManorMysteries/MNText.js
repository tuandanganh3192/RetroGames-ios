// FILE: src/jsGames/ManorMysteries/MNText.js
/**
 * Mọi chuỗi chữ của Manor Mysteries, 2 ngôn ngữ EN / VI (anh 30/11: chuyển trong popup cheat, mặc định EN, lưu ở MNSave).
 * Font nhúng (Merriweather Bold / Black, Nunito ExtraBold) là subset ASCII + Latin-1 + đủ dải tiếng Việt dựng sẵn (U+1EA0..1EF9).
 *   MNText.T.play; MNText.fmt('{0} of {1} correct.', 4, 6); MNText.num(1250) -> '1,250'; MNText.clock(222) -> '3:42'
 *   MNText.setLang('vi') -> MNText.T đổi bảng; MNText.title / room / who: tên vụ / phòng / người theo ngôn ngữ
 *   Lời khai (MNRules.clueText) đánh dấu từ khoá in đậm bằng *...*; MNText.plain(s) bỏ dấu, MNText.runs(s) tách đoạn thường / đậm.
 */
var MNText = (function () {
    var EN = {
        title: 'Manor Mysteries',
        playNext: 'PLAY NEXT CASE', allSolved: 'ALL CASES SOLVED', solvedOf: '{0} / {1} solved',
        suspects: 'SUSPECTS', undo: 'UNDO', submit: 'SUBMIT', tapSkip: 'Tap to skip',
        solvedTitle: 'CASE SOLVED!', didIt: '{0} did it!', aloneWith: '{0} was alone with {1} in the {2}.',
        verdict: '*{0}* attacked *{1}*!', solvedIn: 'Solved in {0}',
        stSolved: 'Solved', stNoHint: 'No hints', stNoWrong: 'No mistakes', stBest: 'Best: {0} stars',
        months: ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'],
        streakN: '{0} DAY STREAK', streak0: 'START A STREAK', dayN: 'DAY {0}', calHow: ['Solve today’s case to claim the next reward.', 'Come back every day to keep your streak!'], newMissions: 'New missions in {0}',
        chestN: '{0} / {1}', chestMore: '{0} more stars to open',
        hubBook: 'CASEBOOK', hubMiss: 'MISSIONS', hubPlay: 'PLAY', caseFiles: 'CASE FILES', todayCase: "TODAY'S CASE", chestTitle: 'STAR CHEST',
        dateShort: '{0} {1}', monShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        dlLoad: 'Downloading holiday\ndecorations...', dlLoadMap: 'Downloading the\nchapter map...', dlOff: 'No connection.\nCheck your internet\nand try again.',
        dlFail: 'Download failed.\nPlease check your\nconnection and try again.', dlReady: 'Ready!', dlRetry: 'RETRY', dlCancel: 'CANCEL',
        dlPlay: 'PLAY', dlMB: '{0}%  ·  {1} / {2} MB',
        evXmas: 'CHRISTMAS\nEVENT', evEndsA: 'ends in', evEndsB: '{0}d', evSoon: 'Coming soon!', evOver: 'The event has ended', evOrn: 'Ornaments {0} / {1}', evLeft: 'Ends in {0}d {1}h', evAll: 'All event cases solved!', evHow: ['Solve each Christmas case to find an', 'ornament. *Cases 5 and 10* also hold a gift!'],
        evLocked: 'Solve case {0} first', evGot: 'ORNAMENT FOUND!', evGotN: '{0} / {1} ornaments', evClaim: 'CLAIM',
        manor: 'THE MANOR', casesBtn: 'CASES', chaptersSub: 'CHAPTERS', chapterN: 'CHAPTER {0}: {1}', chFinish: 'Finish: unlock {0}', chLast: 'Finish: the whole manor solved',
        tapCont: 'TAP TO CONTINUE', chLocked: 'Finish {0} first', chLockedFar: 'Keep investigating to unlock this chapter',
        chName: ['The Library Wing', 'The Winter Ball', 'The Greenhouse', 'The Old Chapel', 'The Wine Cellar', 'The Music Room', 'The Stables',
                 'The Kitchen House', 'The Clock Tower', 'The Boathouse', 'The Gallery', "The Servants' Hall", 'The Observatory', 'The Hedge Maze', 'The Master Suite'],
        chapterNo: 'CHAPTER {0}', chGoal: 'Solve {0} cases to\nunlock {1}.', letsGo: "LET'S GO", chGoalLast: 'Solve {0} cases to\nclose the manor files.',
        chPlace: ['the Library', 'the Ballroom', 'the Greenhouse', 'the Chapel', 'the Wine Cellar', 'the Music Room', 'the Stables', 'the Kitchens',
                  'the Clock Tower', 'the Boathouse', 'the Gallery', "the Servants' Hall", 'the Observatory', 'the Hedge Maze', 'the Master Suite'],
        chStory: ["A will has vanished from the library. Let's find out who was where!",
                  "The host's ring vanished at the ball! Let's find out who was where.",
                  'Someone swapped the prize orchid. Every guest has an alibi!',
                  'The chapel bell rang at midnight, but nobody pulled the rope!',
                  "A rare wine is missing from the cellar. Someone's alibi leaks!",
                  'The piano was locked, yet a tune played. Who slipped in?',
                  'The prize stallion got out before dawn. Muddy boots never lie!',
                  "Cook's secret recipe book is gone! Who was in the kitchen?",
                  'The great clock stopped at 3:15. Who climbed the tower?',
                  'A boat drifted off at night. Wet footprints lead to the house...',
                  'A portrait was swapped for a fake! Who walked the gallery?',
                  'A bell rang in an empty room. The servants are whispering...',
                  "A comet chart vanished! The stars keep secrets, people don't.",
                  'A guest was lost in the maze for an hour. Accident... or plan?',
                  "The final case: the jewel box lies open. Let's close the book!"],
        casebook: 'CASEBOOK', profile: 'DETECTIVE PROFILE', tabCases: 'CASES', tabSuspects: 'SUSPECTS', cbPill: '{0} {1} / {2}',
        spPill: 'Unmasked {0} / {1}', guiltyN: 'GUILTY x{0}', xpN: '{0} / {1} XP', xpMax: '{0} XP', nextRank: 'Next: {0}', topRank: 'Top rank reached',
        rankFull: { rookie: 'ROOKIE', constable: 'CONSTABLE', sergeant: 'SERGEANT', inspector: 'INSPECTOR', chief: 'CHIEF INSPECTOR' },
        rankUp: { rookie: 'Rookie', constable: 'Constable', sergeant: 'Sergeant', inspector: 'Inspector', chief: 'Chief Inspector' },
        badge: { first: 'First case', solve10: '10 cases', solve50: '50 cases', solve150: '150 cases', nohint10: 'No Hints x10',
                 perfect10: 'Perfect x10', expert5: 'Expert x5', streak7: '7-day streak', streak30: '30-day streak', daily10: 'Daily x10',
                 stars100: '100 stars', xmas: 'Christmas 2026' },
        ms: { solve2: 'Solve {0} cases', solve3: 'Solve {0} cases', easy2: 'Solve {0} Easy cases', medium1: 'Solve a Medium case',
              hard1: 'Solve a Hard case', nohint1: 'Solve a case with no hints', perfect1: 'Solve a case perfectly',
              x20: 'Mark {0} X', daily1: "Solve today's case" },
        time: 'Time', hints: 'Hints', nextCase: 'NEXT CASE', reward: 'REWARD', leaveT: 'LEAVING?', rankLv: 'LV {0}', leaveQ: 'Leave Manor Mysteries?\nYour progress is saved.', yes: 'YES', no: 'NO', x2: 'x2 REWARD', allCases: 'ALL CASES',
        wrongTitle: 'NOT QUITE!', wrongSub: '*{0} of {1}* correct. The murderer is still free!',
        keepTrying: 'KEEP TRYING', useHint: 'USE HINT',
        howTo: 'HOW TO PLAY', back: 'BACK', next: 'NEXT', start: 'START',
        rule1: '1. One person in every row and every column.',
        rule2: '2. Furniture blocks a square unless you can stand or sit on it.',
        rule3: '3. The victim was alone with the murderer in one room.',
        tutA: 'Place everyone on the floor plan!',
        tutB: 'Read every clue. Nobody is lying!',
        tutC: 'Grey X = ruled out. Red X = your own mark.',
        noX: 'This square is ruled out. Tap it again to remove the X.', noObj: 'Furniture blocks this square.',
        noRow: '*{0}* is already in this row.', noCol: '*{0}* is already in this column.',
        tutD: 'Everyone placed? Press SUBMIT!',
        hintNone: 'No hint needed - check your placements!',
        hintWrong: '*{0}* is not in the right square. Take another look at the clue.',
        // gợi ý theo mẹo suy luận (MNSolver.hintStep): {0} người, {1} phòng của ô đích, {2}.. thêm
        hClue: '*{0}* must be in the *{1}* – it is the only square that fits the clue.',
        hFix: '*{0}* must be in the *{1}* – every other square is in a row or column already taken.',
        hLine: '*{0}* must be in the *{1}* – nobody else can still stand in this {2}.',
        hPair: '*{0}* must be in the *{1}* – it follows from where *{2}* can be.',
        hRoom: '*{0}* must be in the *{1}* – the victim and the lone suspects leave only this square.',
        hLock: '*{0}* must be in the *{1}* – {2} must fill those {3} between them, so only this square is left.',
        hRect: '*{0}* must be in the *{1}* – *{2}* has only two crossing squares left.',
        hTry: '*{0}* must be in the *{1}* – on any other square, someone would have nowhere to stand.',
        hRow: 'row', hCol: 'column', hRows: 'rows', hCols: 'columns', hAnd: ' and ',
        hintPlace: 'Hint: {0} must be in this square.',
        hintFromClue: 'Hint: {0} must be here - {1}',
        noVideo: 'No video right now. Try again later.',
        loading: 'Loading', entering: 'Entering the crime scene...', returning: 'Returning to the manor',
        lvName: { veryeasy: 'Very easy', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' },
        ldTips: ['Tip: Nobody lies - every clue is true!', 'Tip: One person in every row and every column.',
                 'Tip: The victim was alone with the murderer.', 'Tip: With nobody selected, tap a square to mark X.', 'Tip: Stuck? The bulb shows the next step.'],
        tutSkip: 'SKIP', tutTap: 'Tap to continue',
        tut1: "Welcome to the manor, detective! I'm *Inspector Hale*.",
        tut2: '*Lord Victor* was attacked! Find who was *alone* with him.',
        tut3: 'Clues never lie. *Agatha* sat in a *chair*. Tap her card.',
        tut4: "There's only *one chair*. Tap it to place her!",
        tut5: '*One person* per row and column. A *grey X* = ruled out.',
        tut6: 'Furniture blocks a square, but *rugs* are fine. Tap *Basil*.',
        tut7: 'Basil stood on a *rug*. Only *one rug* is still free!',
        tut8: '*Clara* was *beside* the *plant*. Tap her card.',
        tut9: 'Beside = next to it, *in the same room*. Place her!',
        tut10: 'Stuck? Tap the *bulb* for a hint.',
        tut11: 'Now *Lord Victor*. Tap his card.',
        tut12: 'Only *one square* is left. Tap it!',
        tut13: 'Only *Basil* was in the same room as the victim. Basil did it! Tap *SUBMIT*.',
        tutNo1: 'Not there! Find the *chair*.',
        tutNo2: 'Not that one. Find the free *rug*.',
        tutNo3: 'Find the free square *beside the plant*.',
        tutNo4: "Try the square that's *not* crossed out.",
        needAll: 'Place every person first!',
        hbAsk: 'Watch a video for a free hint,\nor use 3 shields.',
        settings: 'SETTINGS', sound: 'Sound', music: 'Music', autoX: 'Auto X', close: 'CLOSE', howToBtn: 'HOW TO PLAY',
        leaveTitle: 'LEAVE CASE?', leaveSub: 'Your placements will be saved.', leave: 'LEAVE', stay: 'STAY',
        free: 'FREE', inspector: 'Inspector Hale',
        // popup cheat (chỉ gói test)
        cheat: 'CHEAT', chHint: 'Unlimited hints', chRv: 'Fake video reward', chOn: 'ON', chOff: 'OFF', chShow: 'SHOW SOLUTION', chWin: 'SOLVE NOW',
        chShields: '+10 SHIELDS', chHint5: '+5 HINTS', chHint0: 'HINTS = 0', chUnlock: 'UNLOCK ALL CASES', chChap: 'UNLOCK ALL CHAPTERS', chReset: 'RESET PROGRESS', chXp: 'XP 1 BELOW RANK UP', chTut: 'REPLAY TUTORIAL', chLang: 'Language',
        chResetQ: 'Erase all progress, shields and settings?', chYes: 'ERASE', chNo: 'CANCEL', chDone: 'Done!'
    };
    var VI = {
        title: 'Manor Mysteries',
        playNext: 'CHƠI VỤ TIẾP', allSolved: 'ĐÃ GIẢI HẾT CÁC VỤ', solvedOf: 'Đã giải {0} / {1}',
        suspects: 'NGHI PHẠM', undo: 'HOÀN TÁC', submit: 'NỘP', tapSkip: 'Chạm để bỏ qua',
        solvedTitle: 'PHÁ ÁN!', didIt: '{0} là hung thủ!', aloneWith: '{0} ở một mình với {1} trong {2}.',
        verdict: '*{0}* đã ra tay với *{1}*!', solvedIn: 'Phá án trong {0}',
        stSolved: 'Phá án', stNoHint: 'Không gợi ý', stNoWrong: 'Không sai', stBest: 'Tốt nhất: {0} sao',
        months: ['THÁNG 1', 'THÁNG 2', 'THÁNG 3', 'THÁNG 4', 'THÁNG 5', 'THÁNG 6', 'THÁNG 7', 'THÁNG 8', 'THÁNG 9', 'THÁNG 10', 'THÁNG 11', 'THÁNG 12'],
        streakN: 'CHUỖI {0} NGÀY', streak0: 'BẮT ĐẦU CHUỖI', dayN: 'NGÀY {0}', calHow: ['Giải vụ hôm nay để nhận phần quà tiếp theo.', 'Quay lại mỗi ngày để giữ chuỗi!'], newMissions: 'Nhiệm vụ mới sau {0}',
        chestN: '{0} / {1}', chestMore: 'Thêm {0} sao để mở rương',
        hubBook: 'SỔ TAY', hubMiss: 'NHIỆM VỤ', hubPlay: 'CHƠI', caseFiles: 'HỒ SƠ VỤ ÁN', todayCase: 'VỤ HÔM NAY', chestTitle: 'RƯƠNG SAO',
        dateShort: '{1}/{0}', monShort: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
        dlLoad: 'Đang tải đồ trang trí\nGiáng sinh...', dlLoadMap: 'Đang tải bản đồ\ncác chương...', dlOff: 'Không có mạng.\nKiểm tra kết nối\nrồi thử lại.',
        dlFail: 'Tải không thành công.\nVui lòng kiểm tra\nkết nối rồi thử lại.', dlReady: 'Sẵn sàng!', dlRetry: 'THỬ LẠI', dlCancel: 'HUỶ',
        dlPlay: 'CHƠI', dlMB: '{0}%  ·  {1} / {2} MB',
        evXmas: 'SỰ KIỆN\nGIÁNG SINH', evEndsA: 'còn', evEndsB: '{0} ngày', evSoon: 'Sắp ra mắt!', evOver: 'Sự kiện đã kết thúc', evHow: ['Giải mỗi vụ Giáng sinh để tìm một món', 'trang trí. *Vụ 5 và 10* còn có thêm quà!'], evOrn: 'Đồ trang trí {0} / {1}', evLeft: 'Còn {0} ngày {1} giờ', evAll: 'Đã giải hết vụ sự kiện!',
        evLocked: 'Giải vụ {0} trước', evGot: 'NHẬN ĐỒ TRANG TRÍ!', evGotN: '{0} / {1} đồ trang trí', evClaim: 'NHẬN',
        manor: 'DINH THỰ', casesBtn: 'CÁC VỤ', chaptersSub: 'CÁC CHƯƠNG', chapterN: 'CHƯƠNG {0}: {1}', chFinish: 'Hoàn thành: mở {0}', chLast: 'Hoàn thành: phá hết dinh thự',
        tapCont: 'CHẠM ĐỂ TIẾP TỤC', chLocked: 'Hoàn thành {0} trước', chLockedFar: 'Tiếp tục điều tra để mở chương này',
        chName: ['Cánh Thư Viện', 'Dạ Tiệc Mùa Đông', 'Nhà Kính', 'Nhà Nguyện Cổ', 'Hầm Rượu', 'Phòng Nhạc', 'Chuồng Ngựa',
                 'Nhà Bếp', 'Tháp Đồng Hồ', 'Nhà Thuyền', 'Phòng Tranh', 'Khu Gia Nhân', 'Đài Thiên Văn', 'Mê Cung Cây', 'Phòng Chủ Nhân'],
        chapterNo: 'CHƯƠNG {0}', chGoal: 'Phá {0} vụ để mở\n{1}.', letsGo: 'BẮT ĐẦU', chGoalLast: 'Phá {0} vụ để khép\nhồ sơ dinh thự.',
        chPlace: ['Thư Viện', 'Phòng Khiêu Vũ', 'Nhà Kính', 'Nhà Nguyện', 'Hầm Rượu', 'Phòng Nhạc', 'Chuồng Ngựa', 'Nhà Bếp',
                  'Tháp Đồng Hồ', 'Nhà Thuyền', 'Phòng Tranh', 'Khu Gia Nhân', 'Đài Thiên Văn', 'Mê Cung Cây', 'Phòng Chủ Nhân'],
        chStory: ['Bản di chúc trong thư viện đã biến mất. Cùng tìm xem ai ở đâu nhé!',
                  'Nhẫn của chủ nhà biến mất giữa dạ tiệc! Cùng tìm xem ai ở đâu nhé.',
                  'Ai đó tráo chậu lan quý. Khách nào cũng bảo mình ở chỗ khác!',
                  'Chuông nhà nguyện đổ lúc nửa đêm, mà không ai kéo dây. Lạ thật!',
                  'Một chai rượu quý biến mất khỏi hầm. Lời khai của ai đó có chỗ hở.',
                  'Đàn piano đã khoá mà vẫn có tiếng nhạc. Ai đã lẻn vào?',
                  'Ngựa quý bị thả trước bình minh. Bùn trên giày không nói dối!',
                  'Sổ công thức bí mật của bà bếp đã mất! Ai đã ở trong bếp?',
                  'Đồng hồ lớn dừng lúc 3 giờ 15. Ai đã leo lên tháp?',
                  'Thuyền trôi đi trong đêm. Dấu chân ướt dẫn về dinh thự...',
                  'Chân dung bị tráo bằng tranh giả! Ai đã đi qua phòng tranh?',
                  'Chuông reo ở một phòng trống. Gia nhân đang thì thầm...',
                  'Bản đồ sao chổi biến mất! Sao giữ bí mật, người thì không!',
                  'Khách lạc trong mê cung cả tiếng. Tai nạn... hay cố ý?',
                  'Vụ cuối: hộp trang sức mở toang. Cùng khép lại hồ sơ Ashford!'],
        casebook: 'SỔ TAY VỤ ÁN', profile: 'HỒ SƠ THÁM TỬ', tabCases: 'VỤ ÁN', tabSuspects: 'NGHI PHẠM', cbPill: '{0} {1} / {2}',
        spPill: 'Đã lật mặt {0} / {1}', guiltyN: 'THỦ PHẠM x{0}', xpN: '{0} / {1} XP', xpMax: '{0} XP', nextRank: 'Kế tiếp: {0}', topRank: 'Đã đạt hạng cao nhất',
        rankFull: { rookie: 'TẬP SỰ', constable: 'CẢNH SÁT VIÊN', sergeant: 'TRUNG SĨ', inspector: 'THANH TRA', chief: 'CHÁNH THANH TRA' },
        rankUp: { rookie: 'Tập sự', constable: 'Cảnh sát viên', sergeant: 'Trung sĩ', inspector: 'Thanh tra', chief: 'Chánh thanh tra' },
        badge: { first: 'Vụ đầu tiên', solve10: '10 vụ', solve50: '50 vụ', solve150: '150 vụ', nohint10: 'Không gợi ý x10',
                 perfect10: 'Hoàn hảo x10', expert5: 'Chuyên gia x5', streak7: 'Chuỗi 7 ngày', streak30: 'Chuỗi 30 ngày', daily10: 'Vụ ngày x10',
                 stars100: '100 sao', xmas: 'Giáng sinh 2026' },
        ms: { solve2: 'Phá {0} vụ án', solve3: 'Phá {0} vụ án', easy2: 'Phá {0} vụ Dễ', medium1: 'Phá 1 vụ Vừa',
              hard1: 'Phá 1 vụ Khó', nohint1: 'Phá 1 vụ không gợi ý', perfect1: 'Phá 1 vụ hoàn hảo',
              x20: 'Đánh {0} dấu X', daily1: 'Phá vụ hôm nay' },
        time: 'Thời gian', hints: 'Gợi ý', nextCase: 'VỤ TIẾP', reward: 'PHẦN THƯỞNG', leaveT: 'THOÁT GAME?', rankLv: 'CẤP {0}', leaveQ: 'Rời Manor Mysteries?\nTiến trình đã được lưu.', yes: 'CÓ', no: 'KHÔNG', x2: 'NHÂN ĐÔI', allCases: 'CÁC VỤ ÁN',
        wrongTitle: 'CHƯA ĐÚNG!', wrongSub: 'Đúng *{0}/{1}* người. Hung thủ vẫn còn nhởn nhơ!',
        keepTrying: 'THỬ TIẾP', useHint: 'DÙNG GỢI Ý',
        howTo: 'CÁCH CHƠI', back: 'QUAY LẠI', next: 'TIẾP', start: 'BẮT ĐẦU',
        rule1: '1. Mỗi hàng và mỗi cột có đúng một người.',
        rule2: '2. Ô có đồ đạc thì không ai vào được, trừ đồ để đứng hoặc ngồi lên.',
        rule3: '3. Nạn nhân ở một mình với hung thủ trong một phòng.',
        tutA: 'Đặt từng nghi phạm lên sơ đồ!',
        tutB: 'Đọc kỹ lời khai. Không ai nói dối!',
        tutC: 'X xám = bị loại. X đỏ = bạn tự gạch.',
        noX: 'Ô này đã bị loại. Chạm lần nữa để bỏ X.', noObj: 'Đồ đạc chặn ô này.',
        noRow: '*{0}* đã ở hàng này.', noCol: '*{0}* đã ở cột này.',
        tutD: 'Đặt đủ người rồi bấm NỘP!',
        hintNone: 'Chưa cần gợi ý - hãy kiểm tra lại các vị trí!',
        hintWrong: '*{0}* đang đứng sai ô. Đọc lại lời khai nhé.',
        hClue: '*{0}* phải ở *{1}* – chỉ ô này khớp với lời khai.',
        hFix: '*{0}* phải ở *{1}* – các ô khác đều nằm trên hàng hoặc cột đã có người.',
        hLine: '*{0}* phải ở *{1}* – không ai khác còn đứng được ở {2} này.',
        hPair: '*{0}* phải ở *{1}* – suy ra từ chỗ *{2}* có thể đứng.',
        hRoom: '*{0}* phải ở *{1}* – nạn nhân và người ở một mình chỉ chừa lại ô này.',
        hLock: '*{0}* phải ở *{1}* – {2} phải chiếm trọn các {3} đó nên chỉ còn ô này.',
        hRect: '*{0}* phải ở *{1}* – *{2}* chỉ còn 2 ô chéo nhau.',
        hTry: '*{0}* phải ở *{1}* – đứng ô nào khác thì sẽ có người hết chỗ.',
        hRow: 'hàng', hCol: 'cột', hRows: 'hàng', hCols: 'cột', hAnd: ' và ',
        hintPlace: 'Gợi ý: {0} phải ở ô này.',
        hintFromClue: 'Gợi ý: {0} phải ở đây - {1}',
        tutSkip: 'BỎ QUA', tutTap: 'Chạm để tiếp tục',
        tut1: 'Chào mừng thám tử đến dinh thự! Tôi là *Thanh tra Hale*.',
        tut2: '*Huân tước Victor* bị tấn công! Tìm ai ở *một mình* với ông.',
        tut3: 'Lời khai luôn đúng. *Agatha* ngồi trên *ghế*. Chạm thẻ cô ấy.',
        tut4: 'Chỉ có *một chiếc ghế*. Chạm vào đó để đặt cô ấy!',
        tut5: 'Mỗi hàng, mỗi cột *một người*. *X xám* = bị loại.',
        tut6: 'Đồ đạc chặn ô, nhưng đứng trên *thảm* được. Chạm *Basil*.',
        tut7: 'Basil đứng trên *thảm*. Chỉ còn *một tấm thảm* trống!',
        tut8: '*Clara* ở *cạnh* chậu cây. Chạm thẻ cô ấy.',
        tut9: 'Cạnh = ô kề bên, *cùng phòng*. Đặt cô ấy vào!',
        tut10: 'Bí thì chạm *bóng đèn* để xem gợi ý.',
        tut11: 'Giờ đến *Huân tước Victor*. Chạm thẻ ông ấy.',
        tut12: 'Chỉ còn *một ô* trống. Chạm vào đó!',
        tut13: 'Chỉ có *Basil* ở cùng phòng với nạn nhân. Hung thủ đây! Bấm *NỘP*.',
        tutNo1: 'Không phải! Tìm *chiếc ghế* nhé.',
        tutNo2: 'Không phải tấm đó. Tìm *tấm thảm* còn trống.',
        tutNo3: 'Tìm ô trống *cạnh chậu cây*.',
        tutNo4: 'Thử ô *chưa* bị gạch nhé.',
        noVideo: 'Hiện chưa có video. Thử lại sau nhé.',
        loading: 'Đang tải', entering: 'Đang vào hiện trường...', returning: 'Trở về dinh thự',
        lvName: { veryeasy: 'Rất dễ', easy: 'Dễ', medium: 'Trung bình', hard: 'Khó', expert: 'Chuyên gia' },
        ldTips: ['Mẹo: Không ai nói dối - lời khai nào cũng đúng!', 'Mẹo: Mỗi hàng và mỗi cột có đúng một người.',
                 'Mẹo: Nạn nhân ở một mình với hung thủ.', 'Mẹo: Không chọn ai thì chạm ô để đánh X.', 'Mẹo: Bí quá? Bóng đèn chỉ bước tiếp theo.'],
        needAll: 'Hãy đặt đủ mọi người trước!',
        hbAsk: 'Xem video để nhận gợi ý miễn phí,\nhoặc dùng 3 khiên.',
        settings: 'CÀI ĐẶT', sound: 'Âm thanh', music: 'Nhạc', autoX: 'Tự gạch X', close: 'ĐÓNG', howToBtn: 'CÁCH CHƠI',
        leaveTitle: 'RỜI VỤ ÁN?', leaveSub: 'Các vị trí đã đặt sẽ được lưu lại.', leave: 'RỜI ĐI', stay: 'Ở LẠI',
        free: 'MIỄN PHÍ', inspector: 'Thanh tra Hale',
        cheat: 'CHEAT', chHint: 'Gợi ý vô hạn', chRv: 'Video thưởng giả', chOn: 'BẬT', chOff: 'TẮT', chShow: 'HIỆN LỜI GIẢI', chWin: 'GIẢI LUÔN',
        chShields: '+10 KHIÊN', chHint5: '+5 GỢI Ý', chHint0: 'GỢI Ý = 0', chUnlock: 'MỞ KHOÁ TẤT CẢ', chChap: 'MỞ HẾT CHƯƠNG', chReset: 'RESET TIẾN ĐỘ', chXp: 'XP SÁT LÊN HẠNG', chTut: 'CHƠI LẠI HƯỚNG DẪN', chLang: 'Ngôn ngữ',
        chResetQ: 'Xoá toàn bộ tiến độ, khiên và cài đặt?', chYes: 'XOÁ', chNo: 'HUỶ', chDone: 'Xong!'
    };
    var ROOM_VI = {
        'Study': 'Thư phòng', 'Library': 'Thư viện', 'Dining Room': 'Phòng ăn', 'Ballroom': 'Phòng khiêu vũ', 'Kitchen': 'Nhà bếp',
        'Greenhouse': 'Nhà kính', 'Parlour': 'Phòng khách', 'Billiard Room': 'Phòng bi-a', 'Gallery': 'Phòng tranh',
        'Wine Cellar': 'Hầm rượu', 'Hall': 'Sảnh', 'Music Room': 'Phòng nhạc', 'Bedroom': 'Phòng ngủ', 'Garden': 'Khu vườn'
    };
    var TITLE_VI = {
        'Snowed In': 'Kẹt Trong Tuyết', 'The Missing Star': 'Ngôi Sao Mất Tích', 'A Frosty Alibi': 'Bằng Chứng Ngoại Phạm Băng Giá',
        'The Stolen Stocking': 'Chiếc Tất Bị Trộm', 'Mistletoe Mischief': 'Trò Nghịch Dưới Tầm Gửi', 'The Silent Carol': 'Bài Thánh Ca Câm Lặng',
        'The Pudding Plot': 'Âm Mưu Bánh Pudding', 'The Broken Bauble': 'Quả Châu Vỡ', 'Midnight Mass': 'Lễ Nửa Đêm', 'The Last Present': 'Món Quà Cuối Cùng',
        'A Lesson at the Manor': 'Bài Học Ở Dinh Thự', 'The Missing Will': 'Bản Di Chúc Mất Tích', 'A Cold Supper': 'Bữa Tối Nguội Lạnh', 'Midnight Bells': 'Chuông Lúc Nửa Đêm',
        'The Locked Library': 'Thư Viện Khoá Kín', 'Poison at Tea': 'Độc Dược Trong Trà', 'The Last Waltz': 'Điệu Valse Cuối Cùng',
        'The Broken Clock': 'Chiếc Đồng Hồ Vỡ', 'Shadows in the Hall': 'Bóng Đen Ngoài Sảnh', 'The Velvet Glove': 'Chiếc Găng Nhung',
        'A Toast Gone Wrong': 'Ly Rượu Chúc Định Mệnh', 'The Silent Study': 'Thư Phòng Lặng Im', 'Tea at Four': 'Trà Lúc Bốn Giờ',
        'Ballroom Secrets': 'Bí Mật Phòng Khiêu Vũ', 'The Crimson Letter': 'Bức Thư Đỏ Thẫm', 'A Storm at Dusk': 'Giông Bão Lúc Hoàng Hôn',
        'The Empty Chair': 'Chiếc Ghế Trống', 'Footsteps Upstairs': 'Tiếng Bước Chân Trên Lầu', 'The Garden Gate': 'Cánh Cổng Khu Vườn',
        'A Candle Snuffed': 'Ngọn Nến Vụt Tắt', 'The Butler Rang Twice': 'Quản Gia Rung Chuông Hai Lần', 'The Hidden Key': 'Chiếc Chìa Khoá Giấu Kín',
        'A Rose for Nobody': 'Đoá Hồng Vô Chủ', 'The Cellar Door': 'Cánh Cửa Hầm Rượu', 'Fog on the Moor': 'Sương Mù Trên Đồng Hoang',
        'The Final Course': 'Món Ăn Cuối Cùng', 'The Silver Spoon': 'Chiếc Thìa Bạc', 'A Bitter Brandy': 'Ly Brandy Đắng',
        'The Portrait Room': 'Căn Phòng Chân Dung', 'Whispers at Supper': 'Lời Thì Thầm Bữa Tối', 'The Twelfth Guest': 'Vị Khách Thứ Mười Hai'
    };
    var WHO_VI = { 'Colonel Crane': 'Đại tá Crane', 'Lord Victor': 'Huân tước Victor', 'Lady Violet': 'Phu nhân Violet' };
    var TABLES = { en: EN, vi: VI }, _lang = 'en';

    var api = {
        T: EN,
        lang: function () { return _lang; },
        /** Đổi ngôn ngữ (màn đang mở phải dựng lại để chữ đổi theo). */
        setLang: function (l) { _lang = TABLES[l] ? l : 'en'; api.T = TABLES[_lang]; },
        title: function (t) { return _lang === 'vi' && TITLE_VI[t] ? TITLE_VI[t] : t; },
        room: function (r) { return _lang === 'vi' && ROOM_VI[r] ? ROOM_VI[r] : r; },
        who: function (n) { return _lang === 'vi' && WHO_VI[n] ? WHO_VI[n] : n; },
        /** Chữ hoa có dấu (toUpperCase của JSB xử lý đủ dải tiếng Việt dựng sẵn). */
        upper: function (s) { return String(s).toUpperCase(); },
        plain: function (s) { return String(s).replace(/\*/g, ''); },
        /** '*a* b' -> [{t:'a', b:true}, {t:' b', b:false}] */
        runs: function (s) {
            var out = [], p = String(s).split('*');
            for (var i = 0; i < p.length; i++) if (p[i]) out.push({ t: p[i], b: (i % 2) === 1 });
            return out;
        },
        /** Chữ nhiệm vụ ngày (MNProgress.missions() phần tử). */
        mission: function (it) { return fmt(api.T.ms[it.id] || it.id, it.g); },
        fmt: fmt, num: num, clock: clock,
        _tables: TABLES, _maps: { room: ROOM_VI, title: TITLE_VI, who: WHO_VI }
    };

    function fmt(s) {
        var a = arguments;
        return String(s).replace(/\{(\d+)\}/g, function (m, i) { return String(a[(i | 0) + 1]); });
    }

    function num(n) {
        var s = String(Math.max(0, Math.round(n || 0))), out = '';
        while (s.length > 3) { out = ',' + s.substring(s.length - 3) + out; s = s.substring(0, s.length - 3); }
        return s + out;
    }

    function clock(sec) {
        sec = Math.max(0, Math.floor(sec || 0));
        var m = Math.floor(sec / 60), s = sec % 60;
        if (m > 99) m = 99;
        return m + ':' + (s < 10 ? '0' : '') + s;          // m:ss như mockup t6 (0:26, Solved in 2:14)
    }

    return api;
})();
