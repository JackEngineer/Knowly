"""第08课静帧画布。复用既有第07课网格与第05课系列字体，无新增依赖。"""
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

sys.dont_write_bytecode = True
BOARD = Path(__file__).resolve().parents[1]
ROOT = BOARD.parents[2]
PREVIOUS = ROOT / "lessons/07-rag-basics/分镜/绘图"
sys.path.insert(0, str(PREVIOUS))
# 编译原版DepthGrid的SVG，再在工作区内直接光栅化；不启动Chrome。
from grid_svg import render_original_grid as original_grid
from common import font, serif_font, GEORGIA

INK, MUTED, PAPER = "#203C34", "#52695F", "#FAF5E9"
GREEN, RUST, BLUE = "#17685C", "#A54024", "#416875"
SOFT, LINE, SHEET = "#EEF2E9", "#C9D3C4", "#FFFCF4"
WARM, GOLD = "#F3E4D6", "#A07536"


class Plate:
    def __init__(self, background, scene, total):
        self.im = background.copy()
        self.d = ImageDraw.Draw(self.im)
        self.runs = []
        self.issues = []
        self.scene = scene["id"]
        self.box((51, 54, 1029, 1597), "#0D1712", radius=13)
        self.box((46, 45, 1024, 1588), PAPER, "#DFDCCA", 13)
        self.d.text((90, 86), "Knowly", font=ImageFont.truetype(GEORGIA, 55), fill=INK, anchor="lt")
        self.rule(322, 116, 573, 116)
        self.t(979, 104, "知识库实战学习  /  第 08 课", 30, MUTED, True, anchor="rt", region="header")
        self.t(92, 182, scene["section"], 34, GREEN, True)
        title_size = 72
        while serif_font(title_size).getlength(scene["title"]) > 905:
            title_size -= 1
        self.t(88, 246, scene["title"], title_size, INK, serif=True)
        self.rule(93, 353, 225, 353, RUST, 6)
        caption = scene["caption"].splitlines()
        size = 44
        while max(font(size).getlength(line) for line in caption) > 930:
            size -= 1
        for j, line in enumerate(caption):
            self.t(540, 1720 + (j-(len(caption)-1)/2)*65, line, size, "#FFF9EB", anchor="mm", region="caption")
        self.rule(90, 1844, 989, 1844, "#536457", 2)
        self.t(982, 1860, f"{scene['id']:02d} / {total}", 27, "#D1DCCB", anchor="rt", region="footer")

    def t(self, x, y, text, size=42, color=INK, bold=False, anchor="lt", serif=False, region="body"):
        text = str(text)
        face = serif_font(size) if serif else font(size, bold)
        box = self.d.textbbox((x, y), text, font=face, anchor=anchor)
        self.runs.append({"text": text, "bounds": list(box), "size": size, "region": region})
        # 主体纸卡的安全边界；字幕、固定页眉页脚各自按画幅检查。
        if region == "body" and (box[0] < 84 or box[2] > 996 or box[1] < 174 or box[3] > 1555):
            self.issues.append({"type": "text_outside_paper_safe_area", "text": text, "bounds": list(box)})
        if box[0] < 24 or box[2] > 1056 or box[1] < 0 or box[3] > 1910:
            self.issues.append({"type": "text_outside_frame_safe_area", "text": text, "bounds": list(box)})
        self.d.text((x, y), text, font=face, fill=color, anchor=anchor)
        return box

    def lines(self, x, y, text, size=42, color=INK, bold=False, leading=16, **kwargs):
        for i, line in enumerate(text.split("\n")):
            self.t(x, y+i*(size+leading), line, size, color, bold, **kwargs)
        return y+len(text.split("\n"))*(size+leading)

    def center(self, y, text, size=42, color=INK, bold=False):
        return self.t(540, y, text, size, color, bold, anchor="mt")

    def rule(self, x1, y1, x2, y2, color=LINE, width=2):
        self.d.line((x1, y1, x2, y2), fill=color, width=width)

    def box(self, bounds, fill=SHEET, outline=None, radius=18, width=2):
        self.d.rounded_rectangle(bounds, radius=radius, fill=fill, outline=outline, width=width)

    def tag(self, x, y, text, color=GREEN, fill=SOFT, size=30):
        w = font(size, True).getlength(text) + 32
        self.box((x, y, x+w, y+size+25), fill, radius=8)
        self.t(x+16, y+12, text, size, color, True)
        return w

    def arrow(self, start, end, color=MUTED, width=4, dashed=False):
        dx, dy = end[0]-start[0], end[1]-start[1]
        length = math.hypot(dx, dy)
        if not length:
            return
        ux, uy = dx/length, dy/length
        stop = length - 16
        if dashed:
            for k in range(0, int(stop), 23):
                b = min(k+12, stop)
                self.rule(start[0]+ux*k, start[1]+uy*k, start[0]+ux*b, start[1]+uy*b, color, width)
        else:
            self.rule(*start, end[0]-ux*14, end[1]-uy*14, color, width)
        self.d.polygon([end, (end[0]-ux*18-uy*8, end[1]-uy*18+ux*8),
                        (end[0]-ux*18+uy*8, end[1]-uy*18-ux*8)], fill=color)

    def page(self, x, y, w=150, h=190, color=GREEN, blank=False):
        self.box((x+5, y+7, x+w+5, y+h+7), "#DEDCCB", radius=7)
        self.d.polygon([(x, y), (x+w-28, y), (x+w, y+28), (x+w, y+h), (x, y+h)], fill=SHEET)
        self.d.line([(x, y), (x+w-28, y), (x+w, y+28), (x+w, y+h), (x, y+h), (x, y)], fill=LINE, width=2)
        self.d.line([(x+w-28, y), (x+w-28, y+28), (x+w, y+28)], fill=LINE, width=2)
        if not blank:
            for i, fraction in enumerate((.63, .72, .50)):
                self.rule(x+22, y+50+i*35, x+w*fraction, y+50+i*35, color if i==0 else LINE, 5)

    def wave(self, x, y, w, h=38, color=GREEN):
        points = []
        for j in range(w+1):
            a = math.sin(j*.072) * math.sin(j*.021+.7)
            points.append((x+j, y+h*a))
        self.d.line(points, fill=color, width=4, joint="curve")

    def image(self, src, bounds):
        x1, y1, x2, y2 = map(int, bounds)
        width, height = x2-x1, y2-y1
        ratio = min(width/src.width, height/src.height)
        picture = src.resize((round(src.width*ratio), round(src.height*ratio)), Image.Resampling.LANCZOS)
        self.im.paste(picture, (x1+(width-picture.width)//2, y1+(height-picture.height)//2))

    def note(self, y, text, color=MUTED, size=32):
        self.rule(112, y-24, 968, y-24)
        self.lines(116, y, text, size, color, leading=14)
