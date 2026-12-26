# 项目展示图片轮播规范

这个项目中，所有作品展示区如果需要多张图片切换，统一使用 `project-gallery` 组件。

网站详情页在 `js/projects/project-gallery.js` 的 `projectGalleries` 登记素材，由脚本统一生成图注、箭头和圆点。在独立页面复用时，可复制同目录下的 `snippet.html`，再替换图片路径和 `alt` 文案。

## 使用规则

- 默认展示第 1 张图片，也就是第一个 `.project-gallery__slide`。
- 图片本身不可交互，不通过拖拽、长按或滑动切换。
- 轮播使用左右箭头按钮切换。脚本会添加「放大查看」按钮，打开后可用上一张、下一张或键盘方向键浏览，按 Esc 关闭。
- 底部圆点只用于显示当前图片位置，不作为点击按钮。
- 当前图片对应圆点为深灰色，未浏览图片对应圆点为浅灰色。

## HTML 结构

```html
<div class="work-image contain-image project-gallery" data-project-gallery>
	<div class="project-gallery__track">
		<figure class="project-gallery__slide">
			<img src="images/project-name/image-01.svg" alt="项目展示图 01" draggable="false">
		</figure>
		<figure class="project-gallery__slide">
			<img src="images/project-name/image-02.svg" alt="项目展示图 02" draggable="false">
		</figure>
	</div>
	<button class="project-gallery__arrow project-gallery__arrow--prev" type="button" aria-label="查看上一张图片">‹</button>
	<button class="project-gallery__arrow project-gallery__arrow--next" type="button" aria-label="查看下一张图片">›</button>
	<div class="project-gallery__dots" aria-label="项目展示图片位置">
		<span class="project-gallery__dot active" aria-label="当前为第 1 张图片"></span>
		<span class="project-gallery__dot" aria-label="第 2 张图片"></span>
	</div>
</div>
```

## 页面引用

需要轮播功能的 HTML 页面，在 `</body>` 前引用：

```html
<script src="js/projects/project-gallery.js"></script>
```
