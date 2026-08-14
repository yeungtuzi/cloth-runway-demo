# T台走秀 · 布料物理 3D 交互仿真

一个基于 **Three.js**（PBR 渲染）+ 自研 **Verlet 布料物理** 的网页端演示：模特在 T 台上循环走动，身上的披风布料实时受风力与鼠标扰动，并提供布料 / 风力 / 光影的多种切换。

## 快速开始

本项目使用 ES Module + import map，需通过 HTTP 服务访问（直接双击 index.html 会因跨域无法加载模块）：

    cd cloth-runway-demo
    python3 -m http.server 8080

浏览器打开 http://localhost:8080/ 即可。无需安装依赖、无需联网（Three.js 已内置在 js/vendor/）。

## 操作引导

| 操作 | 说明 |
| --- | --- |
| 左键拖拽空白处 | 旋转视角 |
| 滚轮 | 缩放 |
| 右键拖拽 | 平移 |
| 空格键 | 暂停 / 继续走秀 |
| 布料按钮 | 丝绸 / 薄纱 / 棉布 / 天鹅绒 / 皮革 / 金属织锦（材质 + 物理刚度同步切换） |
| 风力预设 + 滑杆 | 无风 / 微风 / 阵风 / 强风 / 风暴；强度、阵风、风向均可调 |
| 光照按钮 | 工作室 / 舞台聚光 / 暖色黄昏 / 冷色夜景 / 霓虹，另可开关阴影、调节曝光 |
| ✋ 拖拽布料 | 按住布料拖动，实时拉扯扰动 |
| 💨 吹动布料 | 移动鼠标靠近布料即产生排斥吹动 |

## 功能特性

- **真实布料物理**：Verlet 积分 + 距离约束（结构 / 剪切 / 弯曲三类），支持重力、空气阻尼、阵风湍流、与身体碰撞，粒子数可实时查看。
- **走秀循环**：程序化模特（关节式人体）沿 T 台走秀——前进 → 转身 → 回程循环，步态相位驱动四肢摆动与身体起伏。
- **布料 ↔ 身体**：披风顶边锚定于肩线并随模特运动，身体用球体碰撞体防止布料穿透。
- **风场**：风向 / 强度 / 阵风独立可调，风力随布料类型（轻纱更飘逸、皮革更沉稳）差异化响应。
- **鼠标交互**：拖拽（抓住布料）与吹动（斥力场）两种模式。
- **光影展示**：5 套光照预设（含舞台聚光、霓虹多色聚光）、实时阴影、ACES 色调映射、HDR 环境反射。
- **性能**：布料物理使用扁平 TypedArray 零 GC，60fps 流畅（软件渲染下约 30fps，GPU 下更快）。

## 技术要点

- **布料模拟**（js/cloth.js）：粒子网格 Verlet 积分，约束用加权质量迭代求解；风施加带湍流的水平力；碰撞为球体穿透修正。
- **布料渲染**（js/materials.js）：MeshPhysicalMaterial（sheen 支持丝绸/天鹅绒光泽）+ 程序化凹凸纹理，双面渲染、自投影。
- **走秀路径**（js/main.js）：分段循环状态机（前进 / 转身 / 回程 / 转身），转身时四肢渐收、步态相位暂停。

## 目录结构

    cloth-runway-demo/
    ├── index.html
    ├── css/style.css
    ├── js/
    │   ├── main.js        # 场景/循环/风/鼠标/光照切换/公共 API
    │   ├── config.js      # 布料/风力/光照预设 + 物理参数
    │   ├── cloth.js       # Verlet 布料模拟
    │   ├── mannequin.js   # 程序化模特 + 走秀循环
    │   ├── runway.js      # T台/地板/背景幕
    │   ├── materials.js   # PBR 材质 + 环境 + 布料材质工厂
    │   ├── ui.js          # 控制面板
    │   └── vendor/three/  # Three.js 0.160（离线内置）
    └── README.md

## 嵌入与脚本控制

页面暴露全局 window.clothDemo 对象：

    clothDemo.setFabric('leather');      // 切换布料
    clothDemo.setLighting('neon');       // 切换光照
    clothDemo.applyWindPreset('storm');  // 风力预设
    clothDemo.setWind(1.2, 0.3, 90);     // 自定义风力(强度/阵风/风向)
    clothDemo.setMode('blow');           // 鼠标模式 drag|blow
    clothDemo.toggleShadow(false);       // 开关阴影
    clothDemo.setPlaying(false);         // 暂停
    clothDemo.getState();                // 读取当前状态

