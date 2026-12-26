# 图片素材目录

网站中的图片都从本目录读取。项目图片按项目名或当前项目标识分别归档，全站公共素材统一放在 `common/`：

- `common/logo.svg`：首页个人 Logo
- `common/profile.svg`：关于我页面头像
- `common/qrcode.svg`：关于我页面微信二维码
- `icons/`：项目列表圆角方形图标，按项目 ID 命名，在 `js/projects/project-renderer.js` 的 `projectIcons` 中登记
- `bbhf/`：幸福肥拜拜项目图
- `rizhi/v1.4.0/`：日织 Windows 发布版本示例，旧版图片已停止引用
- `pianote/`、`scoretandem/`、`mir-agent/`：桌面预览版、跟练工具和检索助手的运行画面
- `audio-project-01/`、`audio-project-02/`：音频技术科研项目图
- `game-project-02/`：游戏设计开发项目占位图
- `music-project-01/`、`music-project-02/`：音乐制作项目图

新增项目时使用项目名或稳定标识建立目录。可使用 PNG、JPG 或 WebP。项目图库的路径、版本与图注在 `js/projects/project-gallery.js` 中维护。
