from PIL import Image,ImageDraw,ImageFont
import os, subprocess, tempfile, math
d=tempfile.mkdtemp()
w,h=720,400
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
for i in range(41):
    t=i/30; x=.35+3.7*t; y=.21+6.53*t-4.9*t*t
    im=Image.new('RGB',(w,h),(225,234,235)); draw=ImageDraw.Draw(im)
    draw.rectangle((0,350,w,h),fill=(180,194,194))
    draw.line((0,350,w,350),fill=(81,104,106),width=3)
    for j in range(1,10): draw.line((0,j*35,w,j*35),fill=(215,225,226),width=1)
    for j in range(1,18): draw.line((j*40,0,j*40,350),fill=(215,225,226),width=1)
    draw.rectangle((23,28,41,128),fill=(245,244,227),outline=(69,88,89),width=2)
    for j in range(11):
        draw.line((23,28+j*10,38 if j%5==0 else 32,28+j*10),fill=(57,75,77),width=1)
    draw.text((46,67),'1 m',font=ImageFont.truetype(font,14),fill=(52,72,76))
    draw.text((17,375),'SIMULATED VIDEO  •  30 fps',font=ImageFont.truetype(font,13),fill=(63,86,92))
    px=75+x*100; py=350-y*100
    draw.ellipse((px-12,py-12,px+12,py+12),fill=(216,108,48),outline=(125,59,28),width=2)
    draw.arc((px-10,py-10,px+10,py+10),40,220,fill=(243,177,95),width=2)
    draw.ellipse((px-6,py-7,px-2,py-3),fill=(249,193,129))
    im.save(f'{d}/{i:03}.png')
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate','30','-i',f'{d}/%03d.png','-c:v','libvpx','-b:v','480k','-pix_fmt','yuv420p','sample.webm'],check=True)
