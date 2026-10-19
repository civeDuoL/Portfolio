# 卢鸿宇个人作品集网站

这是一个用于个人作品集展示的静态单页网站项目。首页、作品集、关于我和项目详情视图统一放在 `index.html` 中，通过 Hash 路由即时切换；图片素材统一放在 `images/` 中，可复用组件模板放在 `templates/` 中。

当前网站入口页面为根目录下的 `index.html`。

## 项目结构

```text
portfolio/
├─ images/
├─ pages/
├─ templates/
├─ project-gallery.js
├─ style.css
└─ README.md
```

## images 文件夹

`images/` 用于存放网站中展示的所有图片素材，包括个人 Logo、头像、二维码、作品展示图等。

当前主要内容：

- `logo.svg`：首页展示的个人 Logo 占位图。
- `profile.svg`：关于我页面展示的个人头像占位图。
- `qrcode.svg`：关于我页面中微信号悬停显示的微信二维码。
- `audio-project-01.svg`、`audio-project-02.svg`：音频技术科研项目展示图。
- `music-project-01.svg`、`music-project-02.svg`：音乐制作页面的作品展示图。
- `project-01/`：第 1 个项目的专属素材文件夹，目前包含“幸福肥拜拜”小程序的展示图。
- `project-02/`：第 2 个项目的专属素材文件夹，目前包含“日织”PC 端项目的任务页、每日安排、记录页、个人页、设置页展示图。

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
