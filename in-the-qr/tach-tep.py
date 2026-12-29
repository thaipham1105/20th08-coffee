"""Từ các PDF do tao-tem.mjs tạo: tách tệp từng bàn, lập danh sách Excel, rồi đọc ngược mọi mã để kiểm.
Chạy: uv run --no-project --with pymupdf --with zxing-cpp --with pillow --with openpyxl python in-the-qr/tach-tep.py <thư mục>"""
import io, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import pymupdf, zxingcpp
from PIL import Image
from openpyxl import Workbook
from openpyxl.drawing.image import Image as Anh
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

sys.stdout.reconfigure(encoding='utf-8')
D = sys.argv[1]
GOC = 'https://20th08.vn/b/'
mau = pymupdf.open(D + '/1-ban-mau-80x110mm-gui-tiem-in.pdf')
khac = pymupdf.open(D + '/3-ban-mot-mau-khac-laser-80x110mm.pdf')
a4 = pymupdf.open(D + '/2-ban-mau-A4-tu-cat.pdf')
N = len(mau)
assert len(khac) == N and len(a4) == -(-N // 4), (N, len(khac), len(a4))

def doc(im):
    r = zxingcpp.read_barcodes(im)
    return r[0].text, r[0].ec_level

def co_mm(svg, rong, cao):
    # Ghi kích thước thật để CorelDRAW, Illustrator, LightBurn mở đúng cỡ
    the = re.search(r'<svg[^>]*>', svg).group(0)
    w, h = (float(re.search(rf'\b{t}="([\d.]+)', the).group(1)) for t in ('width', 'height'))
    moi = re.sub(r'\s(width|height)="[^"]*"', '', the)
    if 'viewBox' not in moi:
        moi = moi.replace('<svg', f'<svg viewBox="0 0 {w:g} {h:g}"')
    return svg.replace(the, moi.replace('<svg', f'<svg width="{rong}mm" height="{cao}mm"'), 1)

def anh(trang, dpi, **k):
    p = trang.get_pixmap(dpi=dpi, **k)
    return Image.frombytes('RGB', (p.width, p.height), p.samples)

def mot_ban(i):
    so = f'{i + 1:02d}'
    for tl in (mau, khac):
        chu = tl[i].get_text()
        assert re.search(r'Bàn\s*' + so, chu), (so, chu)
        assert doc(anh(tl[i], 90)) == (GOC + so, 'H'), so
    im = anh(mau[i], 600)
    im.save(f'{D}/4-tung-ban-mau-PNG/Ban-{so}.png', dpi=(600, 600), compress_level=4)
    svg = co_mm(khac[i].get_svg_image(text_as_path=True), 80, 110)
    open(f'{D}/5-tung-ban-khac-SVG/Ban-{so}.svg', 'w', encoding='utf-8').write(svg)
    q = pymupdf.open('svg', svg.encode())
    assert doc(anh(q[0], 150))[0] == GOC + so, 'SVG ' + so
    assert [round(x / 72 * 25.4) for x in q[0].rect.br] == [80, 110], 'Cỡ SVG ' + so
    assert '<text' not in svg, 'Còn chữ chưa chuyển thành nét'
    c = zxingcpp.create_barcode(GOC + so, zxingcpp.BarcodeFormat.QRCode, ec_level='H')
    qr = Image.fromarray(c.to_image(scale=40, add_quiet_zones=True)).convert('1')
    qr.save(f'{D}/6-chi-ma-QR-PNG/Ban-{so}.png', dpi=(600, 600))
    s = co_mm(c.to_svg(add_quiet_zones=True), 60, 60)
    open(f'{D}/7-chi-ma-QR-SVG/Ban-{so}.svg', 'w', encoding='utf-8').write(s)
    assert doc(qr.convert('L').resize((300, 300)))== (GOC + so, 'H'), 'QR ' + so
    assert doc(anh(pymupdf.open('svg', s.encode())[0], 300))[0] == GOC + so, 'QR SVG ' + so
    return qr.convert('L').resize((240, 240), Image.LANCZOS)

def chinh():
    for t in ('4-tung-ban-mau-PNG', '5-tung-ban-khac-SVG', '6-chi-ma-QR-PNG', '7-chi-ma-QR-SVG'):
        os.makedirs(f'{D}/{t}', exist_ok=True)
    with ProcessPoolExecutor(8) as nhom:
        ma_nho = list(nhom.map(mot_ban, range(N)))
    thay = [r.text for t in a4 for r in zxingcpp.read_barcodes(anh(t, 150))]
    assert sorted(thay) == [f'{GOC}{i + 1:02d}' for i in range(N)], 'A4'
    print('Đọc ngược khớp:', N, 'bàn, mức chịu hỏng H')

    wb = Workbook()
    ws = wb.active
    ws.title = 'Danh sách bàn'
    F = lambda **k: Font(name='Arial', size=k.pop('size', 11), **k)
    vien = Border(*[Side(style='thin', color='C9BBAA')] * 4)
    giua = Alignment(horizontal='center', vertical='center', wrap_text=True)
    trai = Alignment(horizontal='left', vertical='center', wrap_text=True)
    ws['A1'] = f'DANH SÁCH {N} BÀN · 20th08 COFFEE'
    ws['A1'].font = F(size=16, bold=True, color='2F4B32')
    ws['A2'] = ('Ô nền vàng là ô anh điền. Khu: ví dụ "Sân gỗ". Ba cột Đã làm, Đã dán, Đã quét thử: chọn x khi xong. '
                'Link hệ thống khác: chỉ điền khi hệ thống mới cấp mỗi bàn một link riêng, ví dụ https://he-thong.vn/q/AbC123.')
    ws['A2'].font = F(size=10, color='6B5545'); ws['A2'].alignment = trai
    ws.merge_cells('A2:I2'); ws.row_dimensions[2].height = 32
    dau, cuoi = 6, 5 + N
    for o, nhan, cot in (('A3', 'Đã làm tấm', 'E'), ('D3', 'Đã dán', 'F'), ('G3', 'Đã quét thử', 'G')):
        ws[o] = f'="{nhan}: "&COUNTIF({cot}{dau}:{cot}{cuoi},"x")&" / "&ROWS({cot}{dau}:{cot}{cuoi})'
        ws[o].font = F(bold=True)
    ws.row_dimensions[3].height = 20
    cot = [('Bàn', 8), ('Mã QR', 13), ('Link cố định in trên mica', 28), ('Khu', 16), ('Đã làm tấm', 10), ('Đã dán', 9),
           ('Đã quét thử', 10), ('Link hệ thống khác (sau này)', 32), ('Ghi chú', 20)]
    for k, (t, w) in enumerate(cot, 1):
        c = ws.cell(5, k, t)
        c.font = F(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='2F4B32'); c.alignment = giua; c.border = vien
        ws.column_dimensions[c.column_letter].width = w
    ws.row_dimensions[5].height = 32
    vang = PatternFill('solid', fgColor='FFF8DC')
    for i in range(N):
        r, so = dau + i, f'{i + 1:02d}'
        ws.row_dimensions[r].height = 66
        for k, v in enumerate([so, None, GOC + so, None, None, None, None, None, None], 1):
            c = ws.cell(r, k, v); c.border = vien; c.font = F(); c.alignment = giua if k in (1, 2, 5, 6, 7) else trai
            if k >= 4: c.fill = vang
        ws.cell(r, 1).font = F(size=18, bold=True, color='2F4B32'); ws.cell(r, 1).number_format = '@'
        ws.cell(r, 3).hyperlink = GOC + so; ws.cell(r, 3).font = F(color='1F4E9E', underline='single')
        b = io.BytesIO(); ma_nho[i].save(b, 'PNG'); b.seek(0)
        a = Anh(b); a.width = a.height = 82; ws.add_image(a, f'B{r}')
    dv = DataValidation(type='list', formula1='"x"', allow_blank=True)
    ws.add_data_validation(dv); dv.add(f'E{dau}:G{cuoi}')
    ws.conditional_formatting.add(f'E{dau}:G{cuoi}', FormulaRule(formula=[f'E{dau}="x"'], fill=PatternFill('solid', bgColor='CFE3CF')))
    ws.freeze_panes = f'B{dau}'
    ws.print_title_rows = '5:5'; ws.print_area = f'A1:I{cuoi}'
    ws.page_setup.orientation = 'landscape'; ws.page_setup.paperSize = 9; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_margins.left = ws.page_margins.right = 0.4; ws.page_margins.top = ws.page_margins.bottom = 0.45
    ws.oddFooter.center.text = 'Trang &P / &N'
    wb.save(f'{D}/0-danh-sach-{N}-ban.xlsx')
    print('Đã lập danh sách Excel')


if __name__ == '__main__':
    chinh()
