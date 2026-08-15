# 卢鸿宇个人作品集网站

这是一个用于个人作品集展示的静态网站项目。网站页面统一放在 `pages/` 中，图片素材统一放在 `images/` 中，可复用页面结构和组件模板放在 `templates/` 中。

当前网站入口页面为 `pages/index.html`。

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
- `audio-project-01.svg`、`audio-project-02.svg`：音频技术科研页面的项目展示图。
- `game-project-02.svg`：项目开发页面第二个占位项目的展示图。
- `music-project-01.svg`、`music-project-02.svg`：音乐制作页面的作品展示图。
- `project-01/`：第 1 个项目的专属素材文件夹，目前包含“幸福肥拜拜”小程序的展示图。

## pages 文件夹

`pages/` 用于存放网站的所有可访问网页。网页之间的跳转都在这个文件夹内部完成。

当前页面说明：

- `index.html`：网站首页，展示个人 Logo 和 slogan 占位内容。
- `portfolio.html`：作品集入口页，用于选择“音频技术科研”“项目开发”“音乐制作”等展示方向。
- `tech-rsch.html`：音频技术科研作品展示页，用于展示科研类项目。
- `project-dev.html`：项目开发作品展示页，用于展示小程序、网站、工具、应用或互动系统等开发项目。
- `music.html`：音乐制作作品展示页，用于展示音乐作品与制作经历。
- `about.html`：关于我页面，用于展示个人简介、教育经历、主要能力和联系方式。

## templates 文件夹

`templates/` 用于存放可复用的页面结构或组件模板。之后新增类似布局或组件时，优先从这里复制结构，再替换具体内容。

当前模板文件夹说明：

- `project-gallery/`：项目展示图片轮播组件模板。用于在作品展示页左侧展示多张项目图片，统一左右箭头、底部圆点和图片不可交互规则。
  - `README.md`：说明轮播组件的使用规范。
  - `snippet.html`：可直接复制到作品展示页中的轮播 HTML 片段。

## 全站共享文件

- `style.css`：全站样式文件，包括导航、首页、作品集页面、关于我页面和项目展示组件样式。
- `project-gallery.js`：项目展示图片轮播的共享交互脚本。需要轮播效果的页面应在 `</body>` 前引用它。
