// What everyone in the city is known as: a title for those who did something to be known for, and always
// with what earned it, counted from the same history as everything else. The most commits, the first to
// come, the oldest building in a folder, looking after what others built, being around for years… Someone
// earns the strongest one they can, and of those that many can have, the one fewest others do. Most people make a commit or two and earn none: they're told when they
// came instead (card.js's didHere). The rules are the same everywhere; what a title is called goes by the
// kind of city, so whoever made the most commits is the village head in a farm village and the
// harbourmaster in a port. Nothing is drawn by lot: the same person has the same title at every visit.
import { nth } from './nth.js';
import { toolFor } from './people.js';
import { SPECIALS, special } from './specials.js';

// 'English | 中文', by what earned it (see titlesOf). None says whether someone is a man or a woman, and
// none makes fun of anyone: these are real people, who didn't ask for one.
const ANYWHERE = {
  solo: 'one-person crew | 一人施工队', chief: 'boss of the site | 总包工头', second: 'right hand of the site | 二把手', founder: 'layer of the first stone | 奠基人',
  crew: 'crew lead | 施工骨干', raiser: 'raiser of roofs | 起楼大户', owner: 'keeper of a whole street | 包下整条街的', keeper: 'caretaker | 大管家', opener: 'breaker of new ground | 开荒的',
  old: 'long-time local | 老街坊', back: 'back in town | 回头客', early: 'early settler | 开城元老', tall: 'landmark builder | 立地标的', newest: 'new neighbour | 新邻居',
  net: 'site inspector | 质检员', book: 'librarian | 图书管理员', brush: 'house painter | 油漆工', wrench: 'plumber | 水电工', flask: 'lab hand | 试验员', hammer: 'bricklayer | 泥瓦匠',
  star: 'builder of the year | 年度建设者', hub: 'crossroads builder | 修十字路口的', busy: 'opener of the busiest house | 开了最热闹那栋楼的', tongue: 'bringer of a new material | 引进新材料的',
  heir: 'successor on the site | 接班人', langs: 'all-round builder | 全能工匠', roam: 'on every site | 满城跑的', solid: 'builder of things that last | 盖得最结实的', lucky: 'a round-number arrival | 踩着整数来的',
};
export const TITLES = {
  board: { solo: 'one-person workshop | 一个人的焊台', owner: 'owner of a whole circuit | 包下整块电路的', old: 'old hand at the bench | 焊台老师傅', back: 'back at the bench | 重拿烙铁的', early: 'on the first prototype | 做第一版样机的', newest: 'newly soldered in | 刚焊上来的', flask: 'signal analyst | 看示波器的', chief: 'chief engineer | 总工程师', second: 'deputy engineer | 副总工程师', founder: 'first to pick up the iron | 焊第一个点的', crew: 'trace router | 布线师傅', keeper: 'board repairer | 修板子的', opener: 'layer of a new trace | 开新线路的',
    net: 'probe tester | 测试台师傅', book: 'datasheet writer | 写数据手册的', brush: 'silkscreen printer | 印丝网的', wrench: 'power engineer | 管供电的', hammer: 'solderer | 焊工', raiser: 'placer of parts | 贴片大户', tall: 'heatsink fitter | 装散热塔的',
    star: 'engineer of the year | 年度工程师', hub: 'bus router | 布总线的', busy: 'fitter of the busiest chip | 装主控芯片的', tongue: 'adder of a new component | 引入新元件的',
    heir: 'inheritor of the schematics | 接手图纸的', langs: 'multi-layer designer | 画多层板的', roam: 'jumper-wire runner | 到处飞线的', solid: 'maker of joints that hold | 焊点最牢的', lucky: 'serial number collector | 抢到整数编号的' },
  farm: { solo: 'one-family farm | 一个人的农场', chief: 'village head | 村长', second: 'head of the work team | 生产队长', founder: 'first to plough | 开第一垄地的', crew: 'seasoned farmhand | 老把式', raiser: 'barn raiser | 盖谷仓的', owner: 'grower of a whole field | 包下一片地的', keeper: 'field keeper | 看田的',
    opener: 'breaker of new ground | 开荒的', old: 'old villager | 老乡亲', back: 'home for the harvest | 回乡收秋的', early: 'one of the first families | 头几户人家', tall: 'windmill builder | 立风车的', newest: 'new hand on the farm | 新来的帮手',
    net: 'crop protector | 除虫的', book: 'almanac keeper | 记农历的', brush: 'fence painter | 刷篱笆的', wrench: 'tractor mechanic | 修拖拉机的', flask: 'seed breeder | 育种员', hammer: 'farmhand | 庄稼把手',
    star: 'prizewinner at the fair | 年度丰收标兵', hub: 'digger of the main ditch | 挖主渠的', busy: 'planter of the busiest field | 种下最忙那块地的', tongue: 'bringer of a new crop | 引进新作物的',
    heir: 'heir to the old field | 接下老地的', langs: 'grower of every crop | 样样都会种的', roam: 'helper in every field | 哪块地都去的', solid: 'fence builder | 篱笆扎得最牢的', lucky: 'the lucky egg | 捡到整数蛋的' },
  desert: { solo: 'lone prospector | 独闯沙漠的', chief: 'boomtown mayor | 沙城镇长', second: 'caravan leader | 驼队领头的', founder: 'finder of the oasis | 找到绿洲的', crew: 'well driller | 打井师傅', raiser: 'raiser of towers from sand | 平地起楼的', owner: 'owner of the whole oasis | 包下绿洲的', keeper: 'oasis keeper | 守绿洲的',
    opener: 'dune scout | 探沙路的', old: 'old hand of the desert | 老沙民', back: 'back with the caravan | 跟着驼队回来的', early: 'early prospector | 早来的淘金人', tall: 'builder of the lookout | 立瞭望塔的', newest: 'just off the caravan | 刚下驼队的',
    net: 'mirage spotter | 识破海市蜃楼的', book: 'map maker | 画地图的', brush: 'awning painter | 染遮阳布的', wrench: 'pump mechanic | 修水泵的', flask: 'water tester | 化验水的', hammer: 'adobe builder | 垒土坯的',
    star: 'driller of the year | 年度掘井标兵', hub: 'keeper of the crossroads | 开驿站的', busy: 'opener of the busiest bazaar | 支起最热闹集市的', tongue: 'spice importer | 带来新香料的',
    heir: 'next to lead the way | 接过驼铃的', langs: 'caravan interpreter | 驼队翻译', roam: 'wanderer of the dunes | 走遍沙丘的', solid: 'builder against sandstorms | 沙暴吹不倒的', lucky: 'a round number in the caravan | 驼队的整数号' },
  industrial: { solo: 'one-person workshop | 一个人的车间', chief: 'plant director | 厂长', second: 'deputy plant director | 副厂长', founder: 'lighter of the first furnace | 点第一炉火的', crew: 'shift leader | 车间主任', raiser: 'raiser of chimneys | 立烟囱的', owner: 'runner of a whole workshop | 包下整个车间的', keeper: 'machine minder | 看机器的',
    opener: 'opener of a new workshop | 开新车间的', old: 'factory veteran | 厂里的老师傅', back: 'back on shift | 返厂的老师傅', early: 'on the first shift | 头一班的工人', tall: 'builder of the blast furnace | 立高炉的', newest: 'new on the line | 刚进厂的',
    net: 'quality inspector | 质检科长', book: 'keeper of the drawings | 管图纸的', brush: 'spray painter | 喷漆工', wrench: 'maintenance fitter | 机修工', flask: 'materials tester | 化验员', hammer: 'machinist | 钳工',
    star: 'worker of the year | 年度劳动模范', hub: 'conveyor belt builder | 搭传送带的', busy: 'starter of the busiest machine | 开动最忙那台机器的', tongue: 'bringer of new machinery | 引进新设备的',
    heir: 'next on the old furnace | 接过老炉子的', langs: 'all-round mechanic | 多面手技工', roam: 'rover between workshops | 各车间都跑的', solid: 'maker of parts that never fail | 零件从不返工的', lucky: 'a round number on the time clock | 打卡打到整数的' },
  science: { solo: 'lab of one | 一个人的实验室', chief: 'principal investigator | 首席研究员', second: 'co-investigator | 副首席研究员', founder: 'founder of the first lab | 建第一间实验室的', crew: 'senior researcher | 高级研究员', raiser: 'opener of many labs | 实验室大户', owner: 'head of a whole lab | 包下整间实验室的', keeper: 'lab manager | 实验室管家',
    opener: 'opener of a new field | 开新课题的', old: 'resident researcher | 常驻研究员', back: 'returning fellow | 又来访问的学者', early: 'one of the first cohort | 首批研究员', tall: 'telescope builder | 立望远镜的', newest: 'new colleague | 新同事',
    net: 'peer reviewer | 审稿人', book: 'writer of the papers | 写论文的', brush: 'figure maker | 画插图的', wrench: 'lab technician | 实验室技师', flask: 'experimenter | 做实验的', hammer: 'research engineer | 研究工程师',
    star: 'researcher of the year | 年度研究员', hub: 'most-cited author | 被引用最多的', busy: 'starter of the busiest experiment | 开了最忙那组实验的', tongue: 'bringer of a new method | 引入新方法的',
    heir: 'successor to the first lab | 接手第一间实验室的', langs: 'interdisciplinary researcher | 跨学科研究员', roam: 'visitor to every lab | 各实验室都串门的', solid: 'author of reproducible results | 结论经得起复现的', lucky: 'a round-number sample | 整数号样本' },
  themepark: { solo: 'one-person show | 一个人的马戏团', chief: 'park director | 园长', second: 'deputy park director | 副园长', founder: 'cutter of the ribbon | 剪彩的', crew: 'ride designer | 游乐设施设计师', raiser: 'putter-up of big tops | 搭大棚的', owner: 'owner of a whole midway | 包下一片园区的', keeper: 'ride operator | 开设备的',
    opener: 'opener of a new land | 开新园区的', old: 'season-pass holder | 年卡会员', back: 'back for another ride | 再坐一次的', early: 'first through the gate | 头一批入园的', tall: 'Ferris wheel builder | 立摩天轮的', newest: 'just through the gate | 刚入园的',
    net: 'ride safety inspector | 设备安检员', book: 'park map maker | 画导览图的', brush: 'scene painter | 布景师', wrench: 'coaster mechanic | 过山车修理工', flask: 'effects maker | 特效师', hammer: 'coaster builder | 搭过山车的',
    star: 'star of the season | 年度之星', hub: 'builder of the central plaza | 修中央广场的', busy: 'opener of the busiest ride | 开了最火那个项目的', tongue: 'bringer of a new ride | 引进新项目的',
    heir: 'next to run the first ride | 接管头一个项目的', langs: 'performer of every act | 样样都会演的', roam: 'rider of every ride | 每个项目都玩过的', solid: 'builder of rides that never stop | 设备从不停机的', lucky: 'a round-number visitor | 整数号幸运游客' },
  resort: { solo: 'only guest on the island | 一个人的海岛', chief: 'resort manager | 度假村总经理', second: 'front-desk manager | 大堂经理', founder: 'opener of the first parasol | 撑第一把阳伞的', crew: 'head concierge | 金牌管家', raiser: 'hotel builder | 盖酒店的', owner: 'owner of a private beach | 包下一片沙滩的', keeper: 'housekeeper | 客房管家',
    opener: 'opener of a new beach | 开新沙滩的', old: 'here every summer | 年年都来的老客', back: 'returning guest | 回头客', early: 'one of the first guests | 首批住客', tall: 'lighthouse builder | 立灯塔的', newest: 'just checked in | 刚办入住的',
    net: 'lifeguard | 救生员', book: 'guidebook writer | 写旅行指南的', brush: 'deckchair painter | 刷躺椅的', wrench: 'pool technician | 修泳池的', flask: 'cocktail mixer | 调饮料的', hammer: 'beach hut builder | 搭沙滩小屋的',
    star: 'host of the year | 年度金牌接待', hub: 'boardwalk builder | 修海边栈道的', busy: 'opener of the busiest bar | 开了最热闹那间酒吧的', tongue: 'bringer of a new cuisine | 引进新菜系的',
    heir: 'next to run the first hut | 接手头一间小屋的', langs: 'multilingual receptionist | 多语种接待', roam: 'island hopper | 跳岛的', solid: 'builder of storm-proof huts | 台风也吹不倒的', lucky: 'a round-number guest | 整数号幸运住客' },
  capital: { solo: 'planner of a whole capital alone | 一个人规划一座城的', chief: 'chief planner | 总规划师', second: 'deputy planner | 副总规划师', founder: 'drawer of the first axis | 画中轴线的', crew: 'bureau chief | 建设局长', raiser: 'builder of ministries | 盖办公楼的', owner: 'planner of a whole quarter | 规划整片街区的', keeper: 'buildings steward | 物业主任',
    opener: 'new-district planner | 规划新区的', old: 'career official | 几朝元老', back: 'recalled to office | 返聘的', early: 'on the founding committee | 筹备组成员', tall: 'monument builder | 立纪念碑的', newest: 'newly appointed | 刚上任的',
    net: 'auditor | 审计员', book: 'archivist | 档案馆员', brush: 'avenue landscaper | 园林设计师', wrench: 'public works engineer | 市政工程师', flask: 'statistician | 统计局的', hammer: 'civil builder | 市政施工员',
    star: 'civil servant of the year | 年度先进个人', hub: 'ring road builder | 修环路的', busy: 'opener of the busiest office | 开了最忙那个窗口的', tongue: 'signer of a new treaty | 签新约的',
    heir: 'next at the first desk | 接任的', langs: 'diplomat | 外交官', roam: 'inspector of every quarter | 走遍各区的', solid: 'builder for the centuries | 盖百年建筑的', lucky: 'a round number in the queue | 排到整数号的' },
  mountain: { solo: 'hermit of the mountain | 山中隐士', chief: 'chief of the mountain | 寨主', second: 'second in command | 二当家', founder: 'first up the mountain | 第一个上山的', crew: 'mountain guide | 登山向导', raiser: 'terrace builder | 修梯田的', owner: 'keeper of a whole ridge | 占下一座山头的', keeper: 'hut keeper | 守山屋的',
    opener: 'cutter of a new trail | 开山路的', old: 'old hand of the hills | 老山民', back: 'back up the mountain | 又上山的', early: 'in the first party up | 头一队上山的', tall: 'summit builder | 登顶的', newest: 'just set off | 刚上山的',
    net: 'rope checker | 检查绳索的', book: 'trail sign writer | 写路牌的', brush: 'prayer-flag hanger | 挂彩旗的', wrench: 'cable-car mechanic | 修缆车的', flask: 'herb gatherer | 采药的', hammer: 'step cutter | 凿石阶的',
    star: 'climber of the year | 年度登山者', hub: 'cairn builder at the crossing | 在岔路口垒石堆的', busy: 'opener of the busiest pass | 开了最热闹那个山口的', tongue: 'bringer of new gear | 带来新装备的',
    heir: 'next to carry the rope | 接过登山绳的', langs: 'speaker of every valley\'s dialect | 各寨方言都会的', roam: 'walker of every ridge | 翻遍山头的', solid: 'layer of stones that hold | 石头垒得最稳的', lucky: 'a round number on the trail | 整数号登山客' },
  university: { solo: 'department of one | 一个人的学院', chief: 'president of the university | 校长', second: 'provost | 教务长', founder: 'founding professor | 创校教授', crew: 'professor | 教授', raiser: 'builder of faculties | 盖教学楼的', owner: 'head of a whole department | 系主任', keeper: 'course maintainer | 接课的老师',
    opener: 'opener of a new course | 开新课的', old: 'tenured for life | 终身教授', back: 'returning alum | 回校的校友', early: 'in the first class | 首届学生', tall: 'bell tower builder | 立钟楼的', newest: 'new on campus | 刚入学的',
    net: 'exam invigilator | 监考老师', book: 'head librarian | 图书馆馆长', brush: 'art teacher | 美术老师', wrench: 'campus engineer | 后勤老师', flask: 'lab teacher | 实验课老师', hammer: 'lecturer | 讲师',
    star: 'scholar of the year | 年度优秀学者', hub: 'teacher of the required course | 开必修课的', busy: 'teacher of the busiest class | 开了最热门那堂课的', tongue: 'founder of the language school | 开外语系的',
    heir: 'heir to the first lectern | 接过第一本讲义的', langs: 'many-majors graduate | 修了好几个专业的', roam: 'auditor of every class | 哪堂课都去听的', solid: 'writer of a lasting textbook | 教材多年不用改的', lucky: 'a round-number student ID | 学号是整数的' },
  port: { solo: 'solo sailor | 独自出海的', chief: 'harbourmaster | 港务长', second: 'first mate | 大副', founder: 'driver of the first pile | 打第一根桩的', crew: 'dock boss | 码头工长', raiser: 'stacker of containers | 码集装箱的', owner: 'holder of a whole pier | 包下整个码头的', keeper: 'lighthouse keeper | 守灯塔的',
    opener: 'opener of a new route | 开新航线的', old: 'old sailor | 老水手', back: 'back in port | 返航的', early: 'on the first ship in | 跟头一艘船来的', tall: 'crane builder | 立吊机的', newest: 'just docked | 刚靠岸的',
    net: 'cargo inspector | 验货员', book: 'keeper of the log | 记航海日志的', brush: 'hull painter | 刷船漆的', wrench: 'ship\'s engineer | 轮机长', flask: 'depth sounder | 测水深的', hammer: 'shipwright | 造船工',
    star: 'sailor of the year | 年度最佳船员', hub: 'dredger of the main channel | 挖主航道的', busy: 'builder of the busiest berth | 修了最忙那个泊位的', tongue: 'carrier of foreign cargo | 运来洋货的',
    heir: 'next at the helm | 接过船舵的', langs: 'ship\'s interpreter | 船上的翻译', roam: 'caller at every pier | 每个码头都停的', solid: 'builder of storm walls | 修防波堤的', lucky: 'a round-number ship | 第整数艘进港的' },
  smalltown: { solo: 'the only resident | 一个人的小镇', chief: 'mayor | 镇长', second: 'deputy mayor | 副镇长', founder: 'the first household | 第一户人家', crew: 'pillar of the town | 镇上的能人', raiser: 'builder of half the street | 盖了半条街的', owner: 'owner of a whole street | 包下整条街的', keeper: 'shopkeeper | 看店的',
    opener: 'opener of a new street | 开新街的', old: 'long-time local | 老街坊', back: 'back in town | 回乡的', early: 'one of the first families | 头几户人家', tall: 'water tower builder | 立水塔的', newest: 'just moved in | 刚搬来的',
    net: 'night watch | 巡夜的', book: 'town librarian | 镇图书馆员', brush: 'shop-sign painter | 画招牌的', wrench: 'town plumber | 镇上的水电工', flask: 'town pharmacist | 镇上的药剂师', hammer: 'carpenter | 木匠',
    star: 'neighbour of the year | 年度好邻居', hub: 'builder of the main square | 修中心广场的', busy: 'opener of the busiest cafe | 开了最热闹那家小馆的', tongue: 'bringer of a foreign recipe | 带来外地菜谱的',
    heir: 'next to run the first shop | 接手第一家店的', langs: 'jack of all trades | 百事通', roam: 'knower of every street | 每条街都熟的', solid: 'builder of sturdy porches | 房子最耐住的', lucky: 'a round-number resident | 整数号居民' },
  shenzhen: { solo: 'one-person start-up | 一个人的创业公司', chief: 'head of the new district | 新区总指挥', second: 'deputy head of the district | 新区副总指挥', founder: 'first boat ashore | 头一个上岸的', crew: 'crane operator | 开塔吊的', raiser: 'raiser of one tower after another | 一栋接一栋起楼的', owner: 'owner of a whole urban village | 包下整个城中村的', keeper: 'building manager | 楼管',
    opener: 'clearer of the next plot | 平出下一块地的', old: 'here before the towers | 高楼没起时就在的', back: 'back on the next train | 又坐火车回来的', early: 'one of the first to come south | 最早南下的那批', tall: 'raiser of the landmark | 立地标的', newest: 'just off the train | 刚下火车的',
    net: 'quality checker on the line | 流水线质检', book: 'writer of guides for newcomers | 写新人指南的', brush: 'signboard maker | 做招牌的', wrench: 'metro builder | 修地铁的', flask: 'lab engineer | 实验室工程师', hammer: 'scaffolder | 搭脚手架的',
    star: 'model worker of the year | 年度标兵', hub: 'builder of the big interchange | 修立交桥的', busy: 'opener of the busiest electronics stall | 开了最旺那个电子档口的', tongue: 'bringer of a new production line | 引进新生产线的',
    heir: 'taker of the next shift | 接班的', langs: 'maker of anything at all | 什么都造得出来的', roam: 'rider of every metro line | 坐遍地铁线的', solid: 'driver of the deepest piles | 桩打得最深的', lucky: 'a round number on the work pass | 工牌领到整数号的' },
  manhattan: { solo: 'lone tycoon | 白手起家的', chief: 'real-estate tycoon | 地产大亨', second: 'business partner | 合伙人', founder: 'buyer of the first lot | 买下第一块地的', crew: 'project manager | 项目经理', raiser: 'raiser of skyscrapers | 盖摩天楼的', owner: 'owner of a whole block | 包下整个街区的', keeper: 'building super | 大楼管理员',
    opener: 'opener of a new block | 开新街区的', old: 'lifelong New Yorker | 老纽约', back: 'back in the city | 重返曼哈顿的', early: 'here before the subway | 地铁通车前就在的', tall: 'shaper of the skyline | 改写天际线的', newest: 'fresh off the subway | 刚出地铁的',
    net: 'building inspector | 楼宇检查员', book: 'city columnist | 专栏作家', brush: 'window dresser | 橱窗设计师', wrench: 'elevator mechanic | 修电梯的', flask: 'market analyst | 市场分析师', hammer: 'ironworker | 钢架工',
    star: 'broker of the year | 年度金牌经纪', hub: 'Grand Central builder | 修中央车站的', busy: 'opener of the busiest deli | 开了最忙那家熟食店的', tongue: 'importer on the docks | 把新货运进城的',
    heir: 'next in the corner office | 接手大办公室的', langs: 'translator at the UN | 联合国翻译', roam: 'rider of every subway line | 坐遍地铁的', solid: 'pourer of deep foundations | 地基打得最深的', lucky: 'the lucky fare | 整数号乘客' },
  hongkong: { solo: 'one-person stall | 一人档口', chief: 'the one who decides | 话事人', second: 'right hand of the boss | 左右手', founder: 'first on the harbour | 开埠元老', crew: 'master of the trade | 资深师傅', raiser: 'builder of estates | 起楼大户', owner: 'owner of a whole estate | 包下整个屋邨的', keeper: 'building caretaker | 看更的',
    opener: 'opener of a new estate | 开新屋邨的', old: 'long-time neighbour | 老街坊', back: 'back in Hong Kong | 返港的', early: 'one of the first tenants | 首批街坊', tall: 'topper-out of towers | 封顶师傅', newest: 'just landed | 刚落地的',
    net: 'flat inspector | 验楼师傅', book: 'newspaper editor | 报馆编辑', brush: 'neon sign maker | 霓虹灯师傅', wrench: 'tram mechanic | 修叮叮车的', flask: 'milk tea master | 冲奶茶的师傅', hammer: 'bamboo scaffolder | 搭棚师傅',
    star: 'tenant of the year | 年度杰出街坊', hub: 'interchange builder | 修换乘站的', busy: 'opener of the busiest tea house | 开了最旺那家茶楼的', tongue: 'trader in foreign goods | 做洋货生意的',
    heir: 'next at the counter | 接手老铺面的', langs: 'fluent in all three tongues | 两文三语的', roam: 'passer through every district | 走遍十八区的', solid: 'builder that outlasts typhoons | 十号风球都不怕的', lucky: 'a round number at the tea house | 茶楼叫到整数号的' },
  tokyo: { solo: 'one-person shop | 一个人的小店', chief: 'company president | 社长', second: 'department head | 部长', founder: 'opener of the first shop | 开第一家店的', crew: 'store manager | 店长', raiser: 'builder of arcades | 盖商店街的', owner: 'owner of a whole arcade | 包下整条商店街的', keeper: 'convenience-store keeper | 守便利店的',
    opener: 'opener of a new arcade | 开新商店街的', old: 'keeper of an old shop | 老铺店主', back: 'back on the last train | 坐末班车回来的', early: 'here since the first train | 坐首班车来的', tall: 'tower builder | 立电波塔的', newest: 'just out of the station | 刚出车站的',
    net: 'detail checker | 抠细节的匠人', book: 'notebook keeper | 写手账的', brush: 'signboard artist | 招牌画师', wrench: 'train maintenance crew | 电车检修员', flask: 'broth maker | 熬汤头的师傅', hammer: 'master carpenter | 木作匠人',
    star: 'employee of the year | 年度优秀社员', hub: 'scramble crossing builder | 修大十字路口的', busy: 'opener of the busiest noodle bar | 开了最火那家拉面店的', tongue: 'stockist of imported goods | 开进口杂货铺的',
    heir: 'apprentice who took over | 继承老铺的', langs: 'speaker of many languages | 会好几门外语的', roam: 'rider of the whole loop line | 坐遍环线的', solid: 'builder for earthquakes | 盖抗震楼的', lucky: 'a round-number ticket | 拿到整数号车票的' },
  la: { solo: 'one-person film crew | 一个人的剧组', chief: 'producer | 制片人', second: 'director | 导演', founder: 'first on set | 第一个到片场的', crew: 'assistant director | 副导演', raiser: 'builder of sound stages | 盖摄影棚的', owner: 'owner of a whole lot | 包下整个片场的', keeper: 'location manager | 场地经理',
    opener: 'opener of a new lot | 开新片场的', old: 'series regular | 常驻演员', back: 'back for the sequel | 续集回归的', early: 'in the original cast | 初代主演', tall: 'putter-up of the big sign | 立大招牌的', newest: 'new face | 新面孔',
    net: 'script supervisor | 场记', book: 'screenwriter | 编剧', brush: 'art director | 美术指导', wrench: 'gaffer | 灯光师', flask: 'effects artist | 特效师', hammer: 'set builder | 搭景的',
    star: 'best of the year | 年度最佳', hub: 'freeway interchange builder | 修高速立交的', busy: 'starter of the most-filmed show | 开了拍得最多那部剧的', tongue: 'maker of the first foreign film | 拍外语片的',
    heir: 'lead of the reboot | 接棒续拍的', langs: 'player of every part | 什么角色都能演的', roam: 'cameo in every film | 每部戏都客串的', solid: 'maker of one-take scenes | 一条就过的', lucky: 'a round-number extra | 第整数位群演' },
  paris: { solo: 'artist in the attic | 阁楼里的艺术家', chief: 'chief architect | 总建筑师', second: 'deputy architect | 副总建筑师', founder: 'layer of the first cobble | 铺第一块石板的', crew: 'master mason | 石匠师傅', raiser: 'builder of mansions | 盖公馆的', owner: 'owner of a whole passage | 包下整条拱廊的', keeper: 'concierge | 公寓管理员',
    opener: 'opener of a new boulevard | 开新大道的', old: 'Left Bank regular | 左岸常客', back: 'back in Paris | 重返巴黎的', early: 'here before the boulevards | 大道修好前就在的', tall: 'tower riveter | 给铁塔铆钉的', newest: 'just arrived | 刚到巴黎的',
    net: 'exacting critic | 挑剔的评审', book: 'Left Bank writer | 左岸作家', brush: 'painter of the hill | 山丘上的画家', wrench: 'lamplighter | 点路灯的', flask: 'perfumer | 调香师', hammer: 'stonemason | 石匠',
    star: 'laureate of the year | 年度沙龙大奖得主', hub: 'builder of the great roundabout | 修大转盘的', busy: 'opener of the busiest bistro | 开了最热闹那家小酒馆的', tongue: 'bringer of a foreign style | 引进异国风格的',
    heir: 'heir to the atelier | 接手老画室的', langs: 'polyglot of the salon | 沙龙里的多语通', roam: 'stroller of every quarter | 逛遍各区的', solid: 'builder in solid limestone | 石头砌得最实的', lucky: 'a round-number visitor | 整数号访客' },
  venice: { solo: 'rower of the only boat | 独自撑船的', chief: 'the doge | 总督', second: 'captain of the fleet | 船队队长', founder: 'driver of the first stake | 打第一根木桩的', crew: 'master of the shipyard | 船厂师傅', raiser: 'builder of palazzi | 盖水上宫殿的', owner: 'owner of a whole island | 包下整座岛的', keeper: 'bridge keeper | 守桥的',
    opener: 'opener of a new canal | 开新水道的', old: 'old Venetian | 老威尼斯人', back: 'returning merchant | 返航的商人', early: 'one of the first islanders | 头几户岛民', tall: 'campanile builder | 立钟楼的', newest: 'just ashore | 刚上岸的',
    net: 'leak finder | 查漏水的', book: 'scribe | 抄书的', brush: 'mask painter | 画面具的', wrench: 'canal dredger | 疏通水道的', flask: 'glassblower | 吹玻璃的', hammer: 'gondola builder | 造贡多拉的',
    star: 'champion of the regatta | 年度赛舟冠军', hub: 'builder of the great bridge | 修大桥的', busy: 'opener of the busiest market | 开了最热闹那个鱼市的', tongue: 'merchant from far away | 从远方带货来的',
    heir: 'next to hold the oar | 接过船桨的', langs: 'interpreter for the merchants | 商人们的翻译', roam: 'rower of every canal | 划遍水道的', solid: 'driver of piles that never sink | 木桩打得最深的', lucky: 'a round-number gondola ride | 整数号船客' },
  barcelona: { solo: 'architect of a whole city alone | 一个人画完全城图纸的', chief: 'master architect | 总建筑师', second: 'site architect | 驻场建筑师', founder: 'drawer of the first block | 画第一个街区的', crew: 'master of the workshop | 工坊师傅', raiser: 'filler of the grid | 填满棋盘的', owner: 'owner of a whole block | 包下整个街区的', keeper: 'still building the basilica | 接着盖教堂的',
    opener: 'opener of a new block | 开新街区的', old: 'old neighbour of the quarter | 老城区的邻居', back: 'back by the sea | 回到海边的', early: 'one of the first neighbours | 首批街坊', tall: 'spire builder | 立尖塔的', newest: 'just off the beach | 刚从海边来的',
    net: 'arch tester | 试拱的', book: 'tour guide | 导游', brush: 'mosaic artist | 拼瓷砖的', wrench: 'fountain keeper | 修喷泉的', flask: 'glaze mixer | 调釉料的', hammer: 'vault builder | 砌拱顶的',
    star: 'artisan of the year | 年度工匠', hub: 'builder of the great avenue | 修大街的', busy: 'opener of the busiest market stall | 开了最热闹那个摊位的', tongue: 'bringer of a new mosaic | 带来新花砖的',
    heir: 'next to hold the plans | 接过老图纸的', langs: 'maker in every material | 什么材料都会用的', roam: 'walker of the whole grid | 走遍街区的', solid: 'builder of vaults that hold | 拱顶撑得最稳的', lucky: 'a round-number passer-by | 整数号路人' },
};
export const ROLES = Object.keys(ANYWHERE), OWN = ['own0', 'own1', 'own2']; // (OWN: the three only that kind of city has, see specials.js)
// what one is called in a kind of city: [English, Chinese]
export const calledIn = (kind, role) => (SPECIALS[kind]?.[OWN.indexOf(role)]?.[0] ?? TITLES[kind]?.[role] ?? ANYWHERE[role]).split(' | ');

const n = v => v.toLocaleString('en');
const base = p => p.split('/').pop(), ending = p => /[^/](\.\w+)$/.exec(p)?.[1].toLowerCase();
const PLAIN = new Set(['doc', 'md', 'cfg', 'lock', 'yaml', 'jsonnet', 'tmpl', 'data', 'nb', 'model']); // (not a language somebody builds in)
const WHAT = { net: ['tests', '测试'], book: ['docs', '文档'], brush: ['how it looks', '样式和页面'], wrench: ['build and config', '构建和配置'], flask: ['data and models', '数据和模型'] };

// Everyone goes by one title at most, the strongest: first what only one person can be (up to ALONE: the big
// ones, then the city's own three), then what's most their own (from ALONE to BUSY: the rarest of those
// they've earned, in this order when they're as rare). Being busy says less about anyone,
// and the file they happened to begin at less still.
const ORDER = ['solo', 'chief', 'founder', 'second', 'raiser', ...OWN, 'star', 'hub', 'busy', 'tall', 'heir', 'tongue', 'owner', 'opener', 'langs', 'solid', 'keeper', 'roam', 'back', 'old', 'net', 'book', 'brush', 'wrench', 'flask', 'crew', 'early', 'lucky', 'hammer', 'began', 'newest'];
const ALONE = ORDER.indexOf('heir'), BUSY = ORDER.indexOf('crew'), ROUND = new Set([50, 100, 200, 500, 1000, 2000, 5000, 10000]);
const strength = t => ORDER.indexOf(t.began ? 'began' : t.role);
// Who to introduce of a crowd, as places in it: those with the strongest titles, one of each kind, `most` at most,
// the last of them somebody with one that only this kind of city has, if anyone does
export function notable(folk, most) {
  const out = [], roles = new Set(), own = p => OWN.includes(p.title.role);
  for (const [p, i] of folk.map((p, i) => [p, i]).filter(([p]) => p.title).sort(([p], [q]) => strength(p.title) - strength(q.title) || q.n - p.n)) {
    if (roles.has(p.title.role)) continue;
    if (out.length < most) { roles.add(p.title.role); out.push(i); } else if (most > 1 && own(p) && !out.some(k => own(folk[k]))) out[most - 1] = i;
  }
  return out;
}

// Gives everyone in the crowd (people.js's crowdOf, all of it) their `title`, { role, en, zh, proof: { en,
// zh }, counted: when the proof has their commits in it, began: when it's the file they began at }, or null; and `place`, how manieth they came
// (null when only part of the history was read: who came before it isn't known). kind: of city.
export function titlesOf(crowd, data, kind) {
  const whole = !data.truncated, many = crowd.length > 1, LONG = 86400 * 7;
  const by = new Map(crowd.flatMap(p => p.who.map(k => [k, p]))), at = new Map(crowd.flatMap(p => p.ids.map(i => [i, p])));
  const did = new Map(crowd.map(p => [p, { built: [], took: [], years: [], can: [] }])), can = (p, role, en, zh, more) => did.get(p).can.push({ role, proof: { en, zh }, ...more });
  const own = k => did.get(by.get(k));
  // (whose a building is: who built it, and who has made the most of its commits when that's someone else)
  for (const f of data.files) { own(f.b)?.built.push(f); if (f.m !== undefined && by.get(f.m) !== by.get(f.b)) own(f.m)?.took.push(f); }
  for (const [y, { w }] of Object.entries(data.years ?? {})) for (const p of new Set((w ?? []).map(i => at.get(i)))) if (p) did.get(p).years.push(+y);

  // ---- the ones there's one of, or none when two are level
  const top = of => { const [a, b] = [...crowd].sort((x, y) => of(y) - of(x)); return a && of(a) > 0 && (!b || of(a) > of(b)) ? a : null; };
  const ranked = [...crowd].sort((x, y) => y.n - x.n), chief = many ? top(p => p.n) : null, started = many ? crowd.find(p => p.first) : null;
  if (!many && crowd.length) can(crowd[0], 'solo', `the only one here so far: ${n(crowd[0].n)} commits`, `到现在只有这一位在盖：${n(crowd[0].n)} 次提交`, { counted: true });
  if (chief) can(chief, 'chief', ...chief === started ? [`the first to come, and the most commits: ${n(chief.n)}`, `第一个来的，提交也最多：${n(chief.n)} 次`] : [`${n(chief.n)} commits, the most of anyone`, `${n(chief.n)} 次提交，全城最多`], { counted: true });
  if (started) can(started, 'founder', 'the first to come', '第一个来的');
  if (chief && ranked[1].n >= 10 && ranked[1].n > (ranked[2]?.n ?? 0)) can(ranked[1], 'second', `${n(ranked[1].n)} commits, second only to one`, `${n(ranked[1].n)} 次提交，全城第二多`, { counted: true });
  const raiser = many ? top(p => did.get(p).built.length) : null;
  if (raiser && did.get(raiser).built.length >= 5) { const k = did.get(raiser).built.length; can(raiser, 'raiser', `built ${n(k)} buildings, the most of anyone`, `盖了 ${n(k)} 栋楼，全城最多`); }
  // ---- folders with a story: the top two levels, those with 5 buildings and up, but not one that's most of the city
  const folders = new Map(), put = (f, gone) => { const parts = f.p.split('/'); for (let d = 1; d <= 2 && d < parts.length; d++) { const k = parts.slice(0, d).join('/'), o = folders.get(k) ?? folders.set(k, { live: [], all: [] }).get(k); o.all.push(f); if (!gone) o.live.push(f); } };
  for (const f of data.files) put(f);
  for (const f of data.gone ?? []) put(f, true);
  for (const [path, { live, all }] of [...folders].sort((x, y) => y[1].live.length - x[1].live.length)) {
    if (live.length < 5 || live.length > data.files.length * 0.6) continue;
    const p = by.get(live[0].b);
    if (p && live.every(f => by.get(f.b) === p)) can(p, 'owner', `built all ${n(live.length)} buildings in ${path}/`, `${path}/ 的 ${n(live.length)} 栋楼全是这位盖的`);
    const first = Math.min(...all.map(f => f.born)), q = all.filter(f => f.born === first).map(f => by.get(f.b));
    // (not what came with the city's first week: that's its founding)
    if (q[0] && q.every(o => o === q[0]) && first > data.start + LONG) can(q[0], 'opener', `the oldest building in ${path}/ was theirs; now there are ${n(live.length)}`, `${path}/ 最早的一栋楼是这位盖的，现在有 ${n(live.length)} 栋`);
  }
  const tall = many && data.files.filter(f => f.a?.r === 'source').reduce((a, f) => !a || f.loc > a.loc ? f : a, null);
  if (tall && by.get(tall.b)) can(by.get(tall.b), 'tall', `broke ground on ${base(tall.p)}, the tallest at ${n(tall.loc)} lines`, `最高的楼 ${base(tall.p)}（${n(tall.loc)} 行）是这位动的工`);
  // (which building the others lean on, and which has seen the most work: of the code, or it's always the changelog)
  const single = (list, of) => { const [a, b] = list.sort((x, y) => of(y) - of(x)); return many && a && (!b || of(a) > of(b)) ? a : null; }, code = data.files.filter(f => !PLAIN.has(f.lang));
  const leans = new Map(); for (const f of data.files) for (const i of f.imp ?? []) if (data.files[i] !== f) leans.set(data.files[i], (leans.get(data.files[i]) ?? 0) + 1);
  const hub = single([...leans.keys()], f => leans.get(f)), busy = single(code, f => f.churn ?? 0);
  if (hub && leans.get(hub) >= 5 && by.get(hub.b)) can(by.get(hub.b), 'hub', `built ${base(hub.p)}, which ${n(leans.get(hub))} others import, the most of any`, `盖了 ${base(hub.p)}，有 ${n(leans.get(hub))} 栋楼引用它，全城最多`);
  if (busy && busy.churn >= 20 && by.get(busy.b)) can(by.get(busy.b), 'busy', `built ${base(busy.p)}, the most worked on: ${n(busy.churn)} commits`, `盖了 ${base(busy.p)}，改动最多的一栋：${n(busy.churn)} 次提交`);
  // (the first building in a language, by how its files end: not one that came with the city's first week)
  const ends = new Map(); for (const f of [...code, ...(data.gone ?? []).filter(f => !PLAIN.has(f.lang))]) { const e = ending(f.p); if (e) (ends.get(e) ?? ends.set(e, []).get(e)).push(f); }
  const standing = new Set(data.files);
  for (const [e, all] of [...ends].sort((x, y) => y[1].length - x[1].length)) {
    const k = all.filter(f => standing.has(f)).length, first = Math.min(...all.map(f => f.born)), q = all.filter(f => f.born === first).map(f => by.get(f.b));
    if (k >= 5 && q[0] && q.every(o => o === q[0]) && first > data.start + LONG) can(q[0], 'tongue', `built the first ${e} building; now there are ${n(k)}`, `第一栋 ${e} 的楼是这位盖的，现在有 ${n(k)} 栋`);
  }
  // ---- whoever made the most commits in a year (their best one), when nobody could have made more: somebody
  // known by several names is counted by each of them, and no name made more than the one the scan gives
  const best = new Map();
  for (const [y, { by: b, w, part }] of Object.entries(data.years ?? {})) {
    const p = at.get(b?.[0]), here = new Map(); if (!p || part || b[1] < 10) continue;
    for (const i of w ?? []) { const q = at.get(i); if (q) here.set(q, (here.get(q) ?? 0) + (i === b[0] ? b[1] : Math.min(b[1], data.people[i][1]))); }
    if ([...here.values()].every(k => k <= b[1]) && !(best.get(p)?.[1] >= b[1])) best.set(p, [y, b[1]]);
  }
  if (Object.keys(data.years ?? {}).length > 1) for (const [p, [y, k]] of best) can(p, 'star', `${n(k)} commits in ${y}: nobody made more that year`, `${y} 年提交了 ${n(k)} 次，那年没人比这位多`);

  // ---- the three that only this kind of city has, to three people. Whoever's first in line for one may have a
  // bigger title already: then it's for the next. (Being second or third at something isn't worth more than
  // being the first at anything else, so those go to whoever has none of the ones above.)
  const has = roles => new Set([...did].filter(([, d]) => d.can.some(t => roles.includes(t.role))).map(([p]) => p)), BIG = ORDER.slice(0, ORDER.indexOf(OWN[0]));
  const taken = has(BIG), first = has(ORDER.slice(0, ALONE));
  special(kind, crowd, data, { by: k => by.get(k), built: p => did.get(p).built, took: p => did.get(p).took }).forEach((line, i) => {
    const got = line.find(([p, , , place]) => !taken.has(p) && !(place > 1 && first.has(p)));
    if (got) { taken.add(got[0]); can(got[0], OWN[i], got[1], got[2]); }
  });

  // ---- and those anyone can earn
  const rank = p => ranked.findIndex(q => q.n === p.n) + 1, share = Math.ceil(crowd.length / 10) + 1;
  crowd.forEach((p, i) => {
    const { built, took, years } = did.get(p), spent = years.sort((x, y) => x - y), run = spent.length && spent.at(-1) - spent[0] === spent.length - 1;
    if (took.length >= 3) can(p, 'keeper', `makes the most commits on ${n(took.length)} buildings others put up`, `别人盖的楼里，有 ${n(took.length)} 栋数这位提交最多`);
    const left = started && p !== started ? took.filter(f => by.get(f.b) === started).length : 0;
    if (left >= 3) can(p, 'heir', `makes the most commits on ${n(left)} buildings the first to come put up`, `第一个来的人盖的楼里，有 ${n(left)} 栋现在数这位提交最多`);
    const tongues = new Map(); for (const f of built) if (!PLAIN.has(f.lang) && ending(f.p)) (tongues.get(f.lang) ?? tongues.set(f.lang, []).get(f.lang)).push(ending(f.p));
    const some = [...tongues.values()].sort((x, y) => y.length - x.length).slice(0, 4).map(([e]) => e).join(' ') + (tongues.size > 4 ? '…' : '');
    if (tongues.size >= 4) can(p, 'langs', `built in ${tongues.size} languages: ${some}`, `用 ${tongues.size} 种语言盖过楼：${some}`);
    const parts = new Set([...built, ...took].filter(f => f.p.includes('/')).map(f => f.p.split('/')[0])).size;
    if (parts >= 5) can(p, 'roam', `has buildings in ${parts} districts`, `在 ${parts} 个街区都有楼`);
    // (only once they've stood a year: a new one hasn't had the time to need anything)
    const firm = built.filter(f => f.churn === 1 && f.born <= data.end - 365 * 86400).length;
    if (firm >= 5) can(p, 'solid', `${n(firm)} of their buildings have stood a year or more without a change`, `有 ${n(firm)} 栋楼盖好一年多，一次都没改过`);
    if (whole && ROUND.has(i + 1)) can(p, 'lucky', `the ${nth(i + 1)} to come`, `第 ${n(i + 1)} 位来的`);
    if (spent.length >= 4) can(p, 'old', run ? `commits every year for ${spent.length} years` : `commits in ${spent.length} different years`, run ? `连续 ${spent.length} 年都有提交` : `前后有 ${spent.length} 年来过`);
    const gap = spent.slice(1).map((y, k) => [spent[k], y]).sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0];
    if (gap && gap[1] - gap[0] >= 3) can(p, 'back', `here in ${gap[0]}, then again in ${gap[1]}`, `${gap[0]} 年来过，${gap[1]} 年又回来`);
    // (a trade: what most of their buildings are; for someone with next to none, the file they began at)
    const mine = [...built, ...took], tools = {};
    for (const f of mine) { const t = toolFor(f); tools[t] = (tools[t] ?? 0) + 1; }
    const [trade, k] = Object.entries(tools).sort((x, y) => y[1] - x[1])[0] ?? [];
    if (mine.length >= 3 && k >= mine.length * 0.6 && WHAT[trade]) can(p, trade, k === mine.length ? `all ${n(k)} of their buildings are ${WHAT[trade][0]}` : `${n(k)} of their ${n(mine.length)} buildings are ${WHAT[trade][0]}`, `名下 ${n(mine.length)} 栋楼，${k === mine.length ? '全' : `${n(k)} 栋`}是${WHAT[trade][1]}`);
    // (by rank, not by place in the list: two with as many commits both have it, or neither)
    if (many && p.n >= 10 && rank(p) <= share) can(p, 'crew', ...rank(p) === 1 ? [`${n(p.n)} commits, level with the most`, `${n(p.n)} 次提交，并列第一`] : [`${n(p.n)} commits, ${nth(rank(p))} most`, `${n(p.n)} 次提交，排第 ${rank(p)}`], { counted: true });
    if (whole && crowd.length >= 20 && i > 0 && i < Math.min(10, crowd.length / 10) && p.n >= 3) can(p, 'early', `the ${nth(i + 1)} to come`, `第 ${i + 1} 位来的`);
    if (built.length >= 5) can(p, 'hammer', `built ${n(built.length)} buildings`, `盖了 ${n(built.length)} 栋楼`);
    const tool = p.n >= 5 && p.began && toolFor(p.began);
    if (WHAT[tool]) can(p, tool, `began at ${base(p.began.p)}`, `从 ${base(p.began.p)} 开始的`, { began: true });
    if (whole && crowd.length >= 10 && i === crowd.length - 1 && p.t > crowd[i - 1].t) can(p, 'newest', 'the last to come so far', '目前最后来的一位');
  });

  const could = {}; for (const { can } of did.values()) for (const r of new Set(can.map(t => t.role))) could[r] = (could[r] ?? 0) + 1;
  const rare = t => { const k = strength(t); return k < ALONE ? 0 : k < BUSY ? could[t.role] : Infinity; };
  crowd.forEach((p, i) => {
    const [best] = did.get(p).can.sort((x, y) => rare(x) - rare(y) || strength(x) - strength(y)), [en, zh] = best ? calledIn(kind, best.role) : [];
    p.title = best ? { ...best, en, zh } : null;
    p.place = whole ? i + 1 : null;
  });
  return crowd;
}
