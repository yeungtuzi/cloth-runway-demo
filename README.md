# T台走秀 · 布料物理 3D 交互仿真

一个基于 **Three.js**（PBR 渲染）+ 自研 **Verlet 布料物理** 的网页端演示：模特在 T 台上循环走动，身穿带暗花的红色连衣裙，裙摆实时受风力与鼠标扰动，追光打在模特身上呈现真实光影。

## 快速开始

本项目使用 ES Module + import map，需通过 HTTP 服务访问（直接双击 index.html 会因跨域无法加载模块）：

    cd cloth-runway-demo
    python3 -m http.server 8080

浏览器打开 http://localhost:8080/ 即可。无需安装依赖、无需联网（Three.js 已内置在 js/vendor/）。

## 操作引导

| 操作 | 说明 |
| --- | --- |
| 左键拖拽空白处 | 旋转视角 |
| 滚轮 / 右键拖拽 | 缩放 / 平移 |
| 空格键 | 暂停 / 继续走秀 |
| 布料按钮 | 暗花红裙（默认）/ 丝绸 / 薄纱 / 棉布 / 天鹅绒 / 皮革 / 金属织锦 |
| 风力预设 + 滑杆 | 无风 / 微风 / 阵风 / 强风 / 风暴；强度、阵风、风向均可调 |
| 光照按钮 | 工作室 / 舞台聚光 / 暖色黄昏 / 冷色夜景 / 霓虹，另可开关阴影、调节曝光 |
| ✋ 拖拽布料 | 按住裙摆拖动，实时拉扯扰动 |
| 💨 吹动布料 | 移动鼠标靠近裙摆即产生排斥吹动 |

## 功能特性

- **真实布料物理**：Verlet 积分 + 距离约束（结构 / 剪切 / 弯曲），裙摆为 A 字圆筒环绕网格（横向缝合），重力、空气阻尼、阵风湍流；身体用胶囊碰撞体（髋/下腹 + 大腿 + 小腿）与布料实时碰撞，杜绝穿模。
- **精准人体模型**：Lathe 曲线身材（胸-腰-髋曲线）、五官面部（眼/眉/鼻/唇）、波波头头发、带锥度的四肢与自然步态。
- **红色连衣裙带暗花**：上身贴合曲线（Lathe 裙身）+ 下身动态裙摆，程序化生成红色底 + 深红织锦暗花纹理（四瓣花 / 叶片 / 菱形暗纹）。
- **走秀循环**：前进 → 转身 → 回程 → 转身循环，步态相位驱动四肢摆动与身体起伏；裙摆锚定腰线随模特运动。
- **风场**：风向 / 强度 / 阵风独立可调，布料类型（轻纱更飘逸、皮革更沉稳）差异化响应。
- **鼠标交互**：拖拽（抓住裙摆）与吹动（斥力场）两种模式。
- **光影展示**：追光（SpotLight）始终打在模特身上并随其移动、投射真实软阴影；5 套光照预设 + 阴影开关 + 曝光调节 + ACES 色调映射 + HDR 环境反射。
- **性能**：布料物理使用扁平 TypedArray 零 GC，流畅运行。

## 技术要点

- **布料模拟**（js/cloth.js）：粒子网格 Verlet 积分；环绕方向约束采用弦长（圆柱曲率），A 字外扩让裙摆越过髋部；碰撞支持球体与胶囊体（线段+半径，用于四肢/躯干）穿透修正 + 地板钳制。
- **布料渲染**（js/materials.js）：MeshPhysicalMaterial（sheen 丝绸/天鹅绒光泽）+ 程序化暗花 map + 凹凸纹理，双面渲染、自投影。
- **追光**（js/main.js）：SpotLight 目标每帧跟随模特位置，模特与裙摆向 T 台投射实时软阴影。

## 目录结构

    cloth-runway-demo/
    ├── index.html
    ├── css/style.css
    ├── js/
    │   ├── main.js        # 场景/循环/风/鼠标/追光/光照切换/公共 API
    │   ├── config.js      # 布料/风力/光照预设 + 物理参数
    │   ├── cloth.js       # Verlet 布料模拟（片状/圆筒）
    │   ├── mannequin.js   # 曲线人体 + 五官 + 走秀循环
    │   ├── runway.js      # T台/地板/背景幕
    │   ├── materials.js   # PBR 材质 + 暗花纹理 + 布料材质工厂
    │   ├── ui.js          # 控制面板
    │   └── vendor/three/  # Three.js 0.160（离线内置）
    └── README.md

## 嵌入与脚本控制

页面暴露全局 window.clothDemo 对象：

    clothDemo.setFabric('redfloral');    // 切换布料
    clothDemo.setLighting('stage');      // 切换光照
    clothDemo.applyWindPreset('gusty');  // 风力预设
    clothDemo.setWind(1.2, 0.3, 90);     // 自定义风力(强度/阵风/风向)
    clothDemo.setMode('blow');           // 鼠标模式 drag|blow
    clothDemo.toggleShadow(false);       // 开关阴影
    clothDemo.setPlaying(false);         // 暂停
    clothDemo.getState();                // 读取当前状态

