import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { headings, loadWorkbook, parseRows } from './bank.js';
import { matchesMediaSignature, mediaKind, mediaMime } from './media-types.js';

const MB = 1024 * 1024;
const questionGroups = {
  KhoiDong: ['khoi_dong'],
  VCNV: ['vcnv_hang', 'vcnv_hang', 'vcnv_hang', 'vcnv_hang', 'vcnv_trung_tam', 'vcnv_tu_khoa'],
  TangToc: ['tang_toc'],
  VeDich: ['ve_dich']
};
const assetName = /^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/;
const emptyDir = (path, options) => readdir(path, options).catch(error => {
  if (error.code === 'ENOENT') return [];
  throw error;
});

export function localBank(drive, directory = process.env.OLYMPIA_BANK_DATA_DIR) {
  const root = directory ? resolve(directory) : fileURLToPath(new URL('./bank-data/', import.meta.url));
  const packs = join(root, 'BoDe'), media = join(root, 'Media'), submissions = join(root, 'DongGop');
  const source = (id, name, modifiedTime) => ({ type: 'local', id, name, modifiedTime });

  async function catalog() {
    const books = await emptyDir(packs, { withFileTypes: true });
    const dirs = await emptyDir(submissions, { withFileTypes: true });
    const local = [];
    for (const file of books) {
      if (!file.isFile() || !file.name.endsWith('.xlsx')) continue;
      const path = join(packs, file.name), info = await stat(path);
      local.push({ ...source('local-book:' + file.name, file.name.slice(0, -5), String(info.mtimeMs)), category: 'BoDe', path });
    }
    for (const dir of dirs) {
      if (!dir.isDirectory() || !/^[a-f0-9-]{36}$/.test(dir.name)) continue;
      const path = join(submissions, dir.name);
      const { category } = JSON.parse(await readFile(join(path, 'entry.json'), 'utf8'));
      if (!Object.hasOwn(questionGroups, category)) continue;
      local.push({ ...source('local-entry:' + dir.name, 'Đóng góp ' + category, dir.name), category, path });
    }
    local.sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }));
    if (!drive.configured) return local;
    let remote;
    try {
      remote = await drive.catalog();
      lastRemote = remote;
    } catch (error) {
      if (!local.length && !lastRemote) throw error;
      remote = lastRemote || [];
      console.warn('Đồng bộ Drive: ' + error.message);
    }
    return [...local, ...remote];
  }
  let lastRemote;

  async function assetsFrom(path, baseAssets) {
    const assets = new Map(baseAssets);
    for (const entry of await emptyDir(path, { withFileTypes: true })) {
      const name = entry.name, type = assetName.test(name) ? mediaMime(name) : null;
      if (entry.isFile() && type) assets.set(name, { type, path: join(path, name) });
    }
    return assets;
  }

  async function importBank(id, baseAssets, entry, defer) {
    if (entry.type !== 'local') return drive.importBank(id, baseAssets, entry, defer);
    const book = entry.category === 'BoDe';
    const assets = await assetsFrom(book ? media : entry.path, baseAssets);
    const bytes = await readFile(book ? entry.path : join(entry.path, 'entry.json'));
    const bank = book ? await loadWorkbook(bytes, assets)
      : await parseRows(JSON.parse(bytes).rows, assets, undefined, entry.category);
    return { bank, assets, source: entry };
  }

  async function hydrate(ref, limit) {
    if (!ref.path) return drive.hydrate(ref, limit);
    const { size } = await stat(ref.path);
    if (!size || size > Math.min(20 * MB, limit)) throw new Error('Media vượt giới hạn dung lượng.');
    const body = await readFile(ref.path);
    if (body.length > Math.min(20 * MB, limit)) throw new Error('Media vượt giới hạn dung lượng.');
    return { body, type: ref.type };
  }

  async function save(form) {
    const entry = JSON.parse(form.get('entry') || 'null');
    const category = entry?.category;
    if (!Object.hasOwn(questionGroups, category)) throw Error('Chọn vòng thi hợp lệ.');
    const groups = questionGroups[category];
    if (!Array.isArray(entry.rows) || entry.rows.length !== groups.length) throw Error('Kiểm tra số câu trong biểu mẫu.');
    const id = randomUUID(), rows = [headings], files = new Map();
    const folder = join(submissions, id), temporary = join(submissions, '.' + id);

    async function fileFor(field, expected) {
      const part = form.get(field);
      if (!part || typeof part === 'string' || !part.size) return '';
      if (part.size > 20 * MB) throw Error('Mỗi file media tối đa 20 MB.');
      const extension = part.name.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
      const name = id + '-' + field + '.' + extension;
      const type = mediaMime(name);
      const body = Buffer.from(await part.arrayBuffer());
      if (!type || !matchesMediaSignature(type, body) || type.split('/')[0] !== expected) {
        throw Error('Chọn đúng file ' + ({ image:'ảnh', audio:'âm thanh', video:'video' }[expected]) + '.');
      }
      files.set(name, { body, type });
      return name;
    }

    for (const [i, group] of groups.entries()) {
      const row = entry.rows[i];
      if (!row || !['text', 'image', 'audio', 'video'].includes(row.format)) throw Error('Chọn dạng câu hỏi hợp lệ.');
      const keyword = group === 'vcnv_tu_khoa';
      if (keyword && !['text', 'image'].includes(row.format)) throw Error('Từ khóa chỉ hỗ trợ ảnh tổng thể.');
      const file = await fileFor('media-' + i, row.format);
      const mediaValue = file || String(row.url || '').trim();
      if (row.format !== 'text' && (mediaKind(mediaValue, files) !== row.format || !mediaValue)) throw Error('Thiếu file hoặc URL media đúng định dạng.');
      if (row.format === 'text' && mediaValue) throw Error('Chọn dạng media trước khi đính kèm.');
      const piece = category === 'VCNV' && !keyword ? await fileFor('tile-' + i, 'image') : '';
      const text = keyword ? 'Từ khóa của chướng ngại vật là gì?'
        : String(row.text || '').trim() || (mediaValue ? 'Trả lời câu hỏi trong media đi kèm.' : '');
      rows.push([group, text, row.answer, row.points, mediaValue, row.seconds, piece]);
    }

    await parseRows(rows, files, undefined, category);
    await mkdir(temporary, { recursive: true, mode: 0o700 });
    try {
      await Promise.all([...files].map(([name, asset]) => writeFile(join(temporary, name), asset.body)));
      await writeFile(join(temporary, 'entry.json'), JSON.stringify({ category, rows }));
      await rename(temporary, folder);
    } catch (error) {
      await rm(temporary, { recursive: true, force: true });
      throw error;
    }
    return { id, count: groups.length };
  }

  return { catalog, importBank, hydrate, save };
}
