"""Convert the Olympia question ZIPs into the app's BoDe and Media layout."""

import argparse
import csv
import io
import json
import re
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

from openpyxl import Workbook

HEADINGS = ('nhom', 'cau_hoi', 'dap_an', 'diem', 'media', 'giay_video', 'manh_ghep')
TIMED = {'.aac', '.m4a', '.mp3', '.mp4', '.oga', '.ogg', '.ogv', '.opus', '.wav', '.webm'}
PERSONAL = [f'A{player}.{number}' for player in range(1, 5) for number in range(1, 7)]
SHARED = [f'B.{number}' for number in range(1, 13)]
FINISH = [f'{player}.{number}' for player in range(1, 5) for number in range(1, 4)]
POINT_FILE = Path(__file__).with_name('olympia26-points.json')


def read_csv(pack, path):
    return list(csv.DictReader(io.StringIO(pack.read(path).decode('utf-8-sig'))))


def primary_answer(text):
    # The archival CSV may append a long explanation after the scorable answer.
    text = re.sub(r'\s+\((?=[^)]{4,}\))[^)]*\).*$', '', text.strip()).strip()
    if len(text) > 180:
        text = text.split(' (', 1)[0]
    return text if len(text) <= 180 else ''


def answer_options(text):
    primary = primary_answer(text)
    if not primary:
        return ''
    alternatives = [primary, *primary.split(' / ')]
    if re.fullmatch(r'[A-EF](?:[\s,;-]+[A-F])+', primary):
        alternatives.append(re.sub(r'[^A-F]', '', primary))
    return ' | '.join(dict.fromkeys(s.strip() for s in alternatives if s.strip()))


def media_data(pack, match, dest, link_media):
    folder = match['path']
    result = {}
    for item in read_csv(pack, f'{folder}/media.csv'):
        filename = PurePosixPath(item['file']).name
        if not re.fullmatch(r'[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+', filename):
            raise ValueError(f'Tên media không hợp lệ: {filename}')
        stored = f'{folder}-{filename}'
        payload = pack.read(f'{folder}/media/{filename}')
        if not payload or len(payload) > 20 * 1024 * 1024:
            raise ValueError(f'Media trống hoặc quá lớn: {filename}')
        expected = item.get('sha256')
        if expected:
            import hashlib
            if hashlib.sha256(payload).hexdigest() != expected:
                raise ValueError(f'Media sai checksum: {filename}')
        if not link_media:
            (dest / 'Media' / stored).write_bytes(payload)
        result[filename] = (item, item['nguon'] if link_media else stored)
    return result


def duration_for(mid, m, inventory):
    local = next((record for record in inventory.get(mid, []) if record['file'] == m), {})
    seconds = local.get('metadata', {}).get('format', {}).get('duration')
    if seconds is not None:
        return round(float(seconds), 3)
    return None


def make_workbook(pack, match, dest, launch_data, point_map, link_media):
    folder, mid = match['path'], match['match']
    source_rows = read_csv(pack, f'{folder}/cau-hoi.csv')
    by_round = {(row['phan_thi'], row['ma_cau']): row for row in source_rows}
    assets = media_data(pack, match, dest, link_media)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = 'CauHoi'
    sheet.append(HEADINGS)
    sheet.append(('bo_de_co_dinh', match['title']))
    note = workbook.create_sheet('Nguon')
    note.append(('Mã đề', mid))
    note.append(('Nguồn', match['src']))
    note.append(('Câu không có đáp án được bỏ qua chấm điểm.',))
    note.append(('Mức Về đích chưa xác minh dùng 20 điểm.',))
    note.append(('Nhóm', 'Vị trí', 'Ghi chú'))

    used = set()
    def add(kind, question_round, slot, points=None):
        row = by_round.get((question_round, slot), {})
        question = row.get('cau_hoi') or 'Nguồn lưu trữ chưa có nội dung câu này.'
        answer = answer_options(row.get('dap_an') or '')
        refs = row.get('media') or ''
        filenames = [PurePosixPath(m.strip()).name for m in refs.split(';') if m.strip()]
        selected = filenames[0] if filenames else None
        source = assets[selected][1] if selected else ''
        if selected:
            used.add(selected)
        seconds = None
        if selected and PurePosixPath(selected).suffix.lower() in TIMED:
            seconds = duration_for(mid, selected, launch_data)
            if seconds is None:
                raise ValueError(f'Thiếu thời lượng: {mid}, {selected}')
        if kind == 'vcnv_tu_khoa':
            shot = next((n for n, (x, _) in assets.items() if x['muc'] in ('VCNV-anh', 'VCNV-anh-tham-khao')), None)
            if shot:
                used.add(shot)
                source = assets[shot][1]
        if kind == 'vcnv_hang' and ('chưa có' in question or not row):
            if not selected:
                answer = ''
        if kind == 've_dich':
            if points is None:
                points = 20
                note.append((kind, slot, 'Tạm dùng 20 điểm do nguồn lưu chưa có mức điểm.'))
        if not answer:
            note.append((kind, slot, 'Không tính điểm vì chưa đủ dữ kiện.'))
        if row.get('ghi_chu_dap_an'):
            note.append((kind, slot, row['ghi_chu_dap_an']))
        sheet.append((kind, question, answer, points, source, seconds, None))

    for slot in PERSONAL + SHARED:
        add('khoi_dong', 'Khởi động', slot)
    for n in range(1, 5):
        add('vcnv_hang', 'Vượt chướng ngại vật', str(n))
    add('vcnv_trung_tam', 'Vượt chướng ngại vật', '5')
    add('vcnv_tu_khoa', 'Vượt chướng ngại vật', 'Ẩn số')
    for n in range(1, 5):
        add('tang_toc', 'Tăng tốc', str(n))
    for slot in FINISH:
        add('ve_dich', 'Về đích', slot, point_map.get(mid, {}).get(slot))
    leftover = set(assets) - used
    for name in sorted(leftover):
        note.append(('Media', name, 'File tham khảo chưa được gắn vào một câu cụ thể.'))
    for item in match.get('missing', []):
        note.append(('Kiểm kê nguồn', '', item))
    for page in (sheet, note):
        page.freeze_panes = 'A2'
        for row in page.iter_rows():
            for cell in row:
                if cell.value == '':
                    cell.value = None
                elif isinstance(cell.value, str):
                    cell.data_type = 's'
    sheet.column_dimensions['B'].width = 65
    sheet.column_dimensions['C'].width = 35
    sheet.column_dimensions['E'].width = 55
    name = match['title'].replace(' · ', ' - ')
    workbook.save(dest / 'BoDe' / f'{folder[:2]} - {name}.xlsx')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archives', nargs='+', type=Path)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--durations', required=True, type=Path, help='JSON kiểm kê thời lượng media')
    parser.add_argument('--https', action='store_true', help='Dùng URL nguồn. Chỉ xuất workbook.')
    args = parser.parse_args()
    (args.out / 'BoDe').mkdir(parents=True, exist_ok=True)
    if not args.https:
        (args.out / 'Media').mkdir(exist_ok=True)
    durations = json.loads(args.durations.read_text())
    points = json.loads(POINT_FILE.read_text()) if POINT_FILE.exists() else {}
    seen = set()
    for archive in args.archives:
        with ZipFile(archive) as pack:
            for match in json.loads(pack.read('kiem-ke.json')):
                mid = match['match']
                if mid in seen:
                    raise ValueError(f'Trùng mã đề {mid}')
                seen.add(mid)
                make_workbook(pack, match, args.out, durations, points, args.https)
    print(f'Đã chuẩn bị {len(seen)} workbook tại {args.out}')


if __name__ == '__main__':
    main()
