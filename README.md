# 卢鸿宇个人作品集网站

这是一个以真实项目为主线的静态单页作品集网站。首页、项目列表、关于我和项目详情视图统一放在 `index.html` 中，通过 Hash 路由即时切换；研究、产品设计与开发成果在各自项目中集中展示。图片素材统一放在 `images/` 中，可复用组件模板放在 `templates/` 中。

当前网站入口页面为根目录下的 `index.html`。

当前收录 Pianote、ScoreTandem（原 Pocket Practice）、低延迟钢琴自动转录、MIR-Agent、MusicSearch、日织和幸福肥拜拜。前五项按 2026 年 12 月 18 日的进度报告更新。ScoreTandem 沿用原有的 #/project-pocket-practice 链接。

## 项目结构

```text
portfolio/
├─ images/                  # 公共素材及按项目名划分的素材目录
├─ pages/
├─ templates/
├─ project-gallery.js
├─ style.css
└─ README.md
```

## images 文件夹

`images/` 用于存放网站中展示的所有图片素材。项目素材按项目名或现有项目标识建立独立目录，全站通用素材统一放在 `common/` 中。

当前主要内容：

- `common/`：首页 Logo、个人头像和微信二维码等全站公共素材。
- `bbhf/`：“幸福肥拜拜”小程序 DEMO 的项目展示图。
- `rizhi/`：“日织”PC 端项目的任务页、每日安排、记录页、个人页和设置页展示图。
- `audio-project-01/`、`audio-project-02/`：尚未正式命名的音频技术科研项目展示图。
- `music-project-01/`、`music-project-02/`：尚未正式命名的音乐制作项目展示图。
- `game-project-02/`：尚未正式命名的游戏项目占位图。

Pianote 项目目前不使用产品展示图，列表卡片与详情页使用 `style.css` 中的主题化信息封面。

## pages 文件夹

`pages/` 保留旧网址的兼容入口。访问旧 HTML 地址时会自动跳转到 `index.html` 中对应的单页视图，避免已有收藏或外部链接失效。

当前页面说明：

- `portfolio.html`：兼容跳转至 `index.html#/portfolio`。
- 其它 HTML：分别跳转至对应的项目详情或关于我视图。

## templates 文件夹

`templates/` 用于存放可复用的页面结构或组件模板。之后新增类似布局或组件时，优先从这里复制结构，再替换具体内容。

当前模板文件夹说明：

- `project-gallery/`：项目展示图片轮播组件模板。用于在作品展示页左侧展示多张项目图片，统一左右箭头、底部圆点和图片不可交互规则。
  - `README.md`：说明轮播组件的使用规范。
  - `snippet.html`：可直接复制到作品展示页中的轮播 HTML 片段。

## 全站共享文件

- `style.css`：全站样式文件，包括导航、首页、作品集卡片墙、项目详情页、关于我页面和项目展示组件样式。
- `project-gallery.js`：项目展示图片轮播的共享交互脚本。需要轮播效果的页面应在 `</body>` 前引用它。
- `page-transition.js`：全站单页路由脚本，负责视图切换、浏览器前进/后退、页面标题和导航状态。
