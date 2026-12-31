import os
from PIL import Image, ImageDraw

src_path = os.path.join('images', 'icon-512.png')
res_dir = os.path.join('android', 'app', 'src', 'main', 'res')

if not os.path.exists(src_path) or not os.path.exists(res_dir):
    raise SystemExit('Missing source icon or android res dir')

base = Image.open(src_path).convert('RGBA')

densities = {
    'mipmap-mdpi': 48,
    'mipmap-hdpi': 72,
    'mipmap-xhdpi': 96,
    'mipmap-xxhdpi': 144,
    'mipmap-xxxhdpi': 192,
}

fg_densities = {
    'mipmap-mdpi': 108,
    'mipmap-hdpi': 162,
    'mipmap-xhdpi': 216,
    'mipmap-xxhdpi': 324,
    'mipmap-xxxhdpi': 432,
}

cream = (255, 251, 242, 255)

for folder, size in densities.items():
    target = os.path.join(res_dir, folder)
    os.makedirs(target, exist_ok=True)
    resized = base.resize((size, size), Image.LANCZOS)
    resized.save(os.path.join(target, 'ic_launcher.png'), 'PNG')

    mask = Image.new('L', (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    round_img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    round_img.paste(resized, (0, 0), mask)
    round_img.save(os.path.join(target, 'ic_launcher_round.png'), 'PNG')

for folder, size in fg_densities.items():
    target = os.path.join(res_dir, folder)
    os.makedirs(target, exist_ok=True)
    canvas = Image.new('RGBA', (size, size), cream)
    inner = int(size * 0.72)
    resized = base.resize((inner, inner), Image.LANCZOS)
    offset = (size - inner) // 2
    canvas.paste(resized, (offset, offset), resized)
    canvas.save(os.path.join(target, 'ic_launcher_foreground.png'), 'PNG')

bg_xml = os.path.join(res_dir, 'values', 'ic_launcher_background.xml')
os.makedirs(os.path.dirname(bg_xml), exist_ok=True)
with open(bg_xml, 'w', encoding='utf-8') as f:
    f.write(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<resources>\n'
        '    <color name="ic_launcher_background">#FFFBF2</color>\n'
        '</resources>\n'
    )

print('Android launcher icons updated!')
