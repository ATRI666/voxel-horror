# 住宅废墟改造与卧室保护

## 初始卧室保护清单

- 当前入口由 forge.json roots 指向 graybox.pack.ts 的 plugin/engine；scene.pack.ts 的 showcase 不属于当前住宅入口，不修改它。
- `assets/opening/bedroom.ts` 的 bedroom-root 及其子节点（室内、窗扇、窗帘、bedroom-street）全部保留。局部房间范围 x=-14.2…-6、z=5…14.1，经过 src/opening.ts 的 bedroomPoint 转到世界坐标；门固定在世界 [-1.65,1.08,9]。`bedroomExterior` 常量实际值为 `bedroom-street`。
- 保留 bedroomBlocks / bedroomDecor / bedroomCollisionBlocks，出生点 openingSpawn，四项家务、妹妹动画、门交互及窗帘摆动参数。
- 保留 material/bedroom-*、bedroom-surface.wgsl、卧室专用灯（bedroom-sun、windowLight、bed/wardrobe/ensuite/bedside/desk）。全局 Camera exposure=1.18、Skylight intensity=0.34、directional fill=0.3 不改。
- 废墟现有节点归属 outside-bedroom；新增节点归属独立 house-ruin-root，在玩家身处卧室时隐藏且关闭其灯光。新增天气和声音按空间边界门控，不能仅按剧情阶段门控。
- 晨光、雾和窗帘按卧室空间边界更新。开门揭示废墟时，只要玩家仍在卧室，就维持晨间设置。重新进入卧室时关闭废墟天气和声音。
- 新家具碰撞沿用原生游戏 houseBlocks 碰撞路径；不移动主门、楼梯、跨越柜、攀爬箱或教学障碍。

## 场景和资产

| 区域 | 改动 |
| --- | --- |
| 一楼客厅 | 旧电视、储物柜、地毯、家庭相框、衣物、玩具、书和杯子。沿用原来的沙发、茶几、跨越柜和楼梯落点。 |
| 一楼餐厅 | 木质餐桌与四把错位椅子、碗筷杯盘。桌椅移至客厅与厨房之间，沿用厨房隔墙和门洞。 |
| 一楼厨房 | 沿墙布置橱柜、灶台、水槽、冰箱、微波炉、调味罐、锅具和垃圾桶。餐厨窗维护原墙体碰撞，并单独制作窗洞、窗框和百叶。 |
| 二楼走廊 | 旧木板、窗框、铁钉、窗外街区轮廓、窗后雨幕、裸露木梁、局部破损、碎片和蛛网。封窗沿用原墙体碰撞。 |

家具使用体素网格。废墟光源位于窗外或屋顶实际破口外。餐厨百叶保留低亮度的斜射冷光，走廊封窗保留弱冷光与短促闪电。走廊、楼梯与出口通道各有一处透光破口，卧室的全场填光在废墟关闭。雷声约延后 1.45 秒。雨、风、滴水、木响和厨房金属声由区域切换控制。

## 修改文件

| 文件 | 用途 |
| --- | --- |
| `assets/graybox.pack.ts`、`src/house-blockout.ts` | 场景集成、窗洞、废墟灯光、家具碰撞和天气状态 |
| `assets/ruin-assets.ts`、`assets/shaders/ruin-surface.wgsl` | 新增体素家具、破损、天气几何、光束、窗框和材质 |
| `assets/ruin-audio.ts`、`src/ruin.ts` | 分区音效、天气时间表、卧室边界 |
| `assets/graybox-ui.pack.ts`、`assets/opening/opening-hud.ts`、`assets/opening/opening-scene.ts` | 接入音效、保护开场晨间场景 |
| `assets/__tests__/ruin.test.ts`、`scripts/playthrough.mjs`、`scripts/ruin-playthrough.mjs` | 单元测试和浏览器试玩脚本 |
| `docs/feedback.md`、`docs/ruin-protection.md` | 引擎反馈和改造记录 |

## 验收

- 网页构建与 TypeScript 检查通过。单元测试 56 项通过，覆盖卧室边界、闪电与雷声时序、家具碰撞布置及屋顶开口。场景清单检查确认室内点灯只属于开场卧室。
- 直接调用游戏移动逻辑，验证了从攀爬落点绕开楼梯护墙、下楼、跨过倒塌家具、被餐桌挡住并绕行进厨房。此项验证不依赖画面。
- 再次从厨房接近旧柜、完成攀爬并走到出口长廊，确认屋顶开口未改动这段路线。
- 静态预览由 ForgeAX 在 [http://localhost:4187/](http://localhost:4187/) 提供。
- ForgeAX 受控浏览器在首帧前等待资源目录超时。当前工作环境禁止连接本机 HTTP 端口，错误为 `EACCES`。本轮浏览器画面、声音、帧率和刷新回归均未验收，尤其是卧室在开门后的晨光、闪电的室内条纹、百叶光束及其阴影。
