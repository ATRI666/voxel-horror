# Voxel Horror 第一章音效授权

妹妹幻影脚步使用 Mito551 的 [default_wood_footstep.1.ogg](https://github.com/luanti-org/minetest_game/blob/master/mods/default/sounds/default_wood_footstep.1.ogg) 和 [default_wood_footstep.2.ogg](https://github.com/luanti-org/minetest_game/blob/master/mods/default/sounds/default_wood_footstep.2.ogg)。两段素材按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 使用，原始文件以 Base64 保存，播放时变速并添加低通与空间定位。[原作者及授权记录](https://github.com/luanti-org/minetest_game/blob/master/mods/default/README.md#sounds)。

新增音效以 Ogg Vorbis 存放在 `assets/chapter-samples.ts`，随游戏离线加载。

| 游戏用途 | 音效与作者 | 来源 | 授权及处理 |
| --- | --- | --- | --- |
| 基础暴雨、窗外暴雨、坍塌区暴雨 | Ambiance - Heavy Rain Loop，DWOBoyle | [Freesound](https://freesound.org/people/DWOBoyle/sounds/136971/) · [Ogg 镜像](https://github.com/Muges/ambientsounds/blob/master/heavy-rain.ogg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，截取、交叉淡化、多位置滤波 |
| 屋顶雨 | Forest Rain，Corsica_S | [Freesound](https://freesound.org/people/Corsica_S/sounds/169031/) · [镜像署名](https://github.com/Muges/ambientsounds#sounds) | CC BY，按 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 保留署名与来源，截取、交叉淡化、低通 |
| 窗边风 | Wind is blowing in the grass of a patagonian plain，Félix Blume | [Freesound](https://freesound.org/people/felix.blume/sounds/139337/) · [Ogg 镜像](https://github.com/Muges/ambientsounds/blob/master/wind.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，截取、交叉淡化、低通 |
| 近雷、远雷 | rbh thunder storm.wav，RHumphries | [Freesound](https://freesound.org/people/RHumphries/sounds/2523/) · [Ogg 镜像](https://github.com/Muges/ambientsounds/blob/master/thunderstorm.ogg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，截取雷击及尾音，远雷降速和低通 |
| 门轴、房内偶发吱呀 | Wooden door opening，CGEffex，BlockMen 编辑 | [录音镜像与署名](https://github.com/minetest-game/doors#authors-of-media-sounds) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，降速、低通和室内反射 |
| 门撞框 | Wooden door closing，bennstir | [录音镜像与署名](https://github.com/minetest-game/doors#authors-of-media-sounds) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，降速、低通和室内反射 |
| 封门木板接触 | Fence-gate closing，BarkersPinhead 和 rivernile7 | [材料一](https://freesound.org/people/BarkersPinhead/sounds/274807/) · [材料二](https://freesound.org/people/rivernile7/sounds/249573/) · [录音镜像与署名](https://github.com/minetest-game/doors#authors-of-media-sounds) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，沿用木门闩录音的撞击，逐块调整速率并加反射 |

男主逐字音为项目内实时生成，使用指定的高通噪声、短方波和主总线压缩参数。终局继续使用工程原有的 `assets/scare/rush-scare.wav.base64.ts`，本次没有新增尖叫录音。木板使用表中已授权木门闩录音，未加入独立木板掉落录音。Mixkit、Pixabay 的直连下载在当前环境不可用，未将这些网站的素材纳入工程。
