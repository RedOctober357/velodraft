"""One printable page for builders. Requires reportlab, fonttools and npm ci."""
from io import BytesIO
from pathlib import Path
import sys
from fontTools.ttLib import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont as PdfFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[1]
DEST = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT/'dist'/'Velodraft-Connect-your-AI.pdf'
BASE = 'https://github.com/RedOctober357/velodraft'
GUIDE = BASE+'/blob/main/docs/connect-ai.md'
RELEASES = BASE+'/releases'
INK, TEXT, MUTED = '#172638', '#35495d', '#52657b'
ACCENT, LINK, RULE = '#b44120', '#184e9c', '#d8e0e8'

def face(name, weight):
    font=TTFont(ROOT/f'node_modules/@fontsource/inter/files/inter-latin-{weight}-normal.woff')
    font.flavor=None
    data=BytesIO()
    font.save(data)
    data.seek(0)
    pdfmetrics.registerFont(PdfFont(name,data))

face('Inter',400)
face('Strong',600)
pdfmetrics.registerFontFamily('Inter',normal='Inter',bold='Strong',italic='Inter',boldItalic='Strong')
DEST.parent.mkdir(exist_ok=True,parents=True)
pdf=canvas.Canvas(str(DEST),pagesize=letter,invariant=1,pageCompression=1)
pdf.setTitle('Connect your AI to Velodraft on Windows')
pdf.setAuthor('Velodraft')
pdf.setSubject('Set up a local AI client, test the connection and share one bike.')
W,H=letter

def label(x,y,text,size=11,color=INK,font='Strong',right=False):
    pdf.setFont(font,size)
    pdf.setFillColor(HexColor(color))
    (pdf.drawRightString if right else pdf.drawString)(x,H-y,text)

def paragraph(x,y,w,s,room,size=11,color=TEXT):
    style=ParagraphStyle('body',fontName='Inter',textColor=HexColor(color),fontSize=size,leading=size*1.43)
    block=Paragraph(s,style)
    _,h=block.wrap(w,room)
    assert h<=room+.1,(s,h,room)
    block.drawOn(pdf,x,H-y-h)

def rule(y):
    pdf.setStrokeColor(HexColor(RULE))
    pdf.setLineWidth(.7)
    pdf.line(42,H-y,570,H-y)

def link(x,y,text,href):
    label(x,y,text,10.5,LINK)
    size=pdfmetrics.stringWidth(text,'Strong',10.5)
    pdf.linkURL(href,(x-3,H-y-5,x+size+3,H-y+13),relative=0,thickness=0)
    pdf.setLineWidth(.55)
    pdf.setStrokeColor(HexColor(LINK))
    pdf.line(x,H-y-2,x+size,H-y-2)

def step(y,n,s):
    label(42,y,n,12,ACCENT)
    label(78,y,s,14)

def prompt(y,body):
    pdf.setFillColor(HexColor('#f0f5fa'))
    pdf.roundRect(78,H-y-52,492,52,7,fill=1,stroke=0)
    paragraph(91,y+10,466,body,33,11,INK)

# The mark from ui/brand.svg, drawn at print resolution.
pdf.saveState()
pdf.translate(42,H-55)
pdf.scale(.22,.22)
pdf.setFillColor(HexColor('#df5228'))
pdf.roundRect(0,0,128,128,31,fill=1,stroke=0)
for vertices,color in [([(14,29),(36,29),(59,82),(83,29),(107,29),(70,103),(47,103)],'#ffffff'),
                       ([(54,29),(73,29),(62,54)],'#ffd8ae')]:
    path=pdf.beginPath()
    path.moveTo(vertices[0][0],128-vertices[0][1])
    for x,y in vertices[1:]:
        path.lineTo(x,128-y)
    path.close()
    pdf.setFillColor(HexColor(color))
    pdf.drawPath(path,stroke=0,fill=1)
pdf.setFillColor(HexColor('#ffe7c9'))
pdf.circle(98,43,10,fill=1,stroke=0)
pdf.restoreState()
label(80,47,'Velodraft',16)
label(570,46,'WINDOWS   /   LOCAL MCP SETUP',9,MUTED,right=True)
rule(70)
label(42,111,'Connect your AI to Velodraft',27)
paragraph(42,125,528,'Use an AI app that can run a local program on this Windows PC. If you only see a URL field, choose a desktop client that supports <b>STDIO</b>.',34,11.5)

step(192,'01','Find the command on your PC')
paragraph(78,203,492,'Extract the whole Windows ZIP. Open <b>Velodraft.exe</b>. In RC22 or later, click <b>AI access off</b> at the bottom right, then <b>Connect your AI</b>. Choose your app and copy its command or configuration. Keep this folder in place after setup.',51)
paragraph(78,261,492,'On an older release, right-click <b>velodraft-mcp.exe</b> beside Velodraft.exe and choose <b>Copy as path</b>. Your AI app starts this file for you.',34)
rule(308)
step(334,'02','Add the server in your AI app')
for y,app,how in [
    (346,'ChatGPT desktop / Codex','Settings  >  MCP servers  >  Add server'),
    (365,'Claude Desktop','Settings  >  Developer  >  Edit Config'),
    (384,'VS Code with Copilot','Ctrl+Shift+P  >  MCP: Add Server  >  Command (stdio)')]:
    label(78,y+10,app,10.6)
    label(254,y+10,how,10.4,TEXT,'Inter')
paragraph(78,408,492,'Name it <b>velodraft</b>. Choose <b>STDIO</b> and paste the path into <b>Command</b>. Leave arguments and environment variables empty. For Claude, use <b>Copy JSON</b> and keep any other servers in the file. Save, restart your AI app and open a new local chat.',50,10.8)
rule(471)
step(498,'03','Test without sharing a drawing')
prompt(512,'Use Velodraft’s <b>list_standards</b> tool for the hub category. What rear hub spacing does Boost use? Leave all drawings unchanged.')
paragraph(78,573,492,'Look for the tool call and an answer of <b>148 mm</b>.',20)
step(622,'04','Share one bike when you’re ready')
paragraph(78,633,492,'Open a bike. In <b>AI access</b>, enable <b>Share this design</b>. Leave the window open.',20,10.8)
prompt(658,'Use Velodraft’s <b>list_open_bikes</b> and <b>read_open_bike</b> tools. Tell me my bike’s name, reach, stack and stem length. Don’t change anything.')
paragraph(78,717,492,'Your AI provider may receive details it reads. Turn sharing off when you finish.',19,10.5,MUTED)
rule(745)
link(42,766,'Download Velodraft',RELEASES)
link(215,766,'Setup guide and troubleshooting',GUIDE)
link(463,766,'Practice prompts',BASE+'/blob/main/docs/ai-start.md')
pdf.showPage()
pdf.save()
print(DEST)
