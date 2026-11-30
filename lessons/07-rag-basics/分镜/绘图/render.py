"""重建第七课 1080×1920 分镜与总览。使用共享工程中的原版 DepthGrid。"""
import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
sys.dont_write_bytecode = True
from common import BOARD, GEORGIA, GREEN, INK, LINE, MUTED, PAPER, RUST
from common import box, font, serif_font, txt
from opening import draw_opening
from evidence import draw_evidence

FRAMES = [
    ("知识库问答", "RAG 工作原理", "今天是《知识库实战学习》第七课\n《RAG 工作原理》。"),
    ("概念", "RAG 是什么？", "它是一种让大模型参考外部资料\n来回答问题的方法。"),
    ("工作原理", "原文怎样进入回答？", "最后，模型参考这些资料写出回答，\n这一步叫生成。"),
    ("开卷考试", "翻书，再答题", "再把要用的那一页摊开，读着原文答题。"),
    ("笔记应用", "用户问的是哪一版？", "接着问“没网时能打开笔记正文吗？”"),
    ("选资料", "你会挑哪一段？", "你会拿哪一段来回答这位用新版的用户？"),
    ("检索", "搜到了哪两段？", "先取前两段，A 和 B 都进了候选。"),
    ("挑选原文", "为什么留 B？", "A 和 B 都搜到了，只有 B 的标题符合。"),
    ("本轮输入", "模型收到了什么？", "有依据就标出资料编号，\n资料不够就说无法确认。"),
    ("核对引用", "回答依据哪句话？", "这几个字，直接回答了用户问的那件事。"),
    ("第一次对照", "如果只取第一段", "按刚才的规则，程序筛掉了这段旧版说明。"),
    ("第一次对照", "没有原文，怎样回答？", "模型回了一句“根据本轮资料，无法确认。”"),
    ("第二次对照", "搜到两段，送出哪段？", "应用准备材料时错把第一段 A 发给了模型。"),
    ("第二次对照", "引用适用于谁？", "用户问的是新版能不能打开正文。"),
    ("检查回答", "沿着原文查三步", "看原文能不能支持这句话。"),
    ("课末练习 · 假设", "你会去查哪一步？", "原文里哪几个字能看出它答反了？"),
    ("下一课", "资料从哪里来？", "看看文档、网页和扫描件里的内容，\n怎样进入知识库。"),
]
GROUPS = [(1, 6, "概念与原文选择题"), (7, 12, "从排名到本轮输入"), (13, 17, "引用核对与课末题")]


def grid():
    video = BOARD.parents[2] / "video"
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        js, html, png = (folder / ("grid." + ext) for ext in ("cjs", "html", "png"))
        subprocess.run([video / "node_modules/.bin/esbuild", "--loader=jsx", "--platform=node",
                        "--bundle", "--log-level=warning", f"--outfile={js}"], cwd=video,
                       input=Path(__file__).with_name("grid.jsx").read_bytes(), check=True)
        markup = subprocess.check_output(["node", js], text=True)
        html.write_text('<!doctype html><style>*{margin:0}body{overflow:hidden}</style>' + markup)
        chrome = shutil.which("chromium") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
        subprocess.run([chrome, "--headless", "--disable-gpu", "--disable-background-networking",
                        "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
                        "--force-device-scale-factor=1", "--window-size=1080,1920",
                        f"--user-data-dir={folder / 'profile'}", f"--screenshot={png}", html.as_uri()],
                       check=True, capture_output=True)
        with Image.open(png) as src:
            return src.convert("RGB")


def canvas(background, n):
    section, title, caption = FRAMES[n-1]
    im = background.copy()
    d = ImageDraw.Draw(im)
    box(d, (51,54,1029,1597), "#0D1712", radius=13)
    box(d, (46,45,1024,1588), PAPER, "#DFDCCA", 13)
    d.text((90,86), "Knowly", font=ImageFont.truetype(GEORGIA,55), fill=INK, anchor="lt")
    d.line((322,116,573,116),fill=LINE,width=2)
    d.text((979,104), "知识库实战学习  /  第 07 课", font=font(30,True),fill=MUTED,anchor="rt")
    txt(d, 92,182,section,34,GREEN,True)
    d.text((88,246), title,font=serif_font(72),fill=INK,anchor="lt")
    d.line((93,353,225,353),fill=RUST,width=6)
    lines = caption.splitlines()
    size = 44
    while max(font(size).getlength(line) for line in lines) > 930:
        size -= 1
    for j, line in enumerate(lines):
        d.text((540,1720+(j-(len(lines)-1)/2)*65),line,
               font=font(size),fill="#FFF9EB",anchor="mm")
    d.line((90,1844,989,1844),fill="#536457",width=2)
    d.text((982,1860),f"{n:02d} / 17",font=font(27),fill="#D1DCCB",anchor="rt")
    if 7 <= n <= 16:
        draw_evidence(d, n)
    else:
        draw_opening(im, n)
    return im


def overview(out, first, last, heading):
    image = Image.new("RGB",(1492,1870),"#EBE5D7")
    d = ImageDraw.Draw(image)
    d.text((42,40),heading,font=serif_font(59),fill=INK,anchor="lt")
    d.text((1450,75),"第 07 课   /   RAG 工作原理",font=font(30,True),fill=MUTED,anchor="rm")
    d.line((42,124,1450,124),fill=MUTED,width=2)
    for i in range(first,last+1):
        x = 42 + ((i-first)%3)*479
        y = 153 + ((i-first)//3)*852
        with Image.open(out / f"{i:02d}.jpg") as src:
            image.paste(src.resize((450,800),Image.Resampling.LANCZOS),(x,y))
        txt(d,x,y+808,f"{i:02d}",24,RUST,True)
        txt(d,x+51,y+806,FRAMES[i-1][1],25,INK,True)
    image.save(out / f"总览-{first:02d}-{last:02d}.jpg",quality=93,subsampling=0,optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--first",action="store_true", help="只导出首镜，供与上一课定稿并排核对")
    parser.add_argument("--out",type=Path,default=BOARD)
    args = parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    narration = (BOARD.parent / "口播稿.txt").read_text()
    for _, title, caption in FRAMES:
        if caption.replace("\n","") not in narration:
            raise ValueError(f"{title} 的字幕未出现在口播稿中")
    base = grid()
    for n in range(1, 2 if args.first else len(FRAMES)+1):
        canvas(base,n).save(args.out / f"{n:02d}.jpg",quality=94,subsampling=0,optimize=True)
    if not args.first:
        for group in GROUPS:
            overview(args.out,*group)


if __name__ == "__main__":
    main()
