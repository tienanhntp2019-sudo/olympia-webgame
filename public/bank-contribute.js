const form = document.querySelector('#contribute-form');
const round = document.querySelector('#contribute-round');
const fields = document.querySelector('#contribute-fields');
const status = document.querySelector('#contribute-status');
const submitButton = form.querySelector('button[type=submit]');

const formats = {
  image: '.png,.jpg,.jpeg,.webp,.gif,.avif',
  audio: '.mp3,.wav,.ogg,.oga,.opus,.m4a,.aac',
  video: '.mp4,.webm,.ogv'
};
const options = '<option value="text">Câu chữ</option><option value="image">Có ảnh</option>' +
  '<option value="audio">Nghe audio</option><option value="video">Xem video</option>';
const tiles = ['Hàng ngang 1', 'Hàng ngang 2', 'Hàng ngang 3', 'Hàng ngang 4', 'Ô trung tâm', 'Từ khóa'];

function questionFields(index, title) {
  const keyword = round.value === 'VCNV' && index === 5;
  const rated = round.value === 'VeDich';
  return `<fieldset class="contribute-question" data-index="${index}">
    <legend>${title}</legend>
    <label>${keyword ? 'Ảnh tổng thể' : 'Dạng câu hỏi'}
      <select name="format">${keyword ? '<option value="text">Chỉ từ khóa</option><option value="image">Kèm ảnh tổng thể</option>' : options}</select>
    </label>
    ${keyword ? '' : '<label>Lời câu hỏi<textarea name="question" maxlength="2500" rows="3" required></textarea></label>'}
    <label>${keyword ? 'Từ khóa' : 'Đáp án chấp nhận'}<input name="answer" required maxlength="3000" placeholder="Các cách viết phân cách bằng |"></label>
    ${rated ? '<label>Mức điểm<select name="points"><option value="20">20 điểm</option><option value="30">30 điểm</option></select></label>' : ''}
    <div class="contribute-media" hidden>
      <label>File media<input type="file" name="upload"></label>
      <label>Hoặc URL HTTPS trực tiếp<input type="url" name="url" placeholder="https://…"></label>
      <label class="contribute-duration" hidden>Thời lượng phát (giây)<input type="number" name="seconds" min="1" max="120" step="0.01"></label>
    </div>
    ${round.value === 'VCNV' && !keyword ? '<label>Ảnh mảnh ghép (tùy chọn)<input type="file" name="tile" accept=".png,.jpg,.jpeg,.webp,.gif,.avif"></label>' : ''}
  </fieldset>`;
}

function renderQuestions() {
  fields.innerHTML = round.value === 'VCNV'
    ? '<p class="muted">Nhập đủ bốn hàng ngang, ô trung tâm và từ khóa để giữ nguyên cụm khi bốc đề.</p>' + tiles.map((title,index) => questionFields(index,title)).join('')
    : questionFields(0, 'Câu hỏi');
  for (const field of fields.querySelectorAll('fieldset')) updateFormat(field);
}

function fieldInput(field, name) {
  return field.querySelector(`[name="${name}"]`);
}

function updateFormat(field) {
  const kind = fieldInput(field,'format').value;
  const upload = fieldInput(field,'upload'), url = fieldInput(field,'url'), seconds = fieldInput(field,'seconds');
  const show = kind !== 'text', timed = kind === 'audio' || kind === 'video';
  field.querySelector('.contribute-media').hidden = !show;
  field.querySelector('.contribute-duration').hidden = !timed;
  upload.accept = formats[kind] || '';
  upload.disabled = url.disabled = !show;
  seconds.disabled = !timed;
  seconds.required = timed;
  upload.required = show && !url.value.trim();
  if (!show) upload.setCustomValidity('');
  const question = fieldInput(field,'question');
  if (question) question.required = !show;
}

function readDuration(field) {
  const upload = fieldInput(field,'upload'), file = upload.files[0];
  const seconds = fieldInput(field,'seconds'), kind = fieldInput(field,'format').value;
  if (!file || seconds.disabled) return;
  const probe = document.createElement(kind);
  const url = URL.createObjectURL(file);
  probe.preload = 'metadata';
  const cleanup = () => URL.revokeObjectURL(url);
  probe.onloadedmetadata = () => {
    if (field.isConnected && upload.files[0] === file && Number.isFinite(probe.duration)) {
      seconds.value = Math.max(1, Math.round(probe.duration * 100) / 100);
    }
    cleanup();
  };
  probe.onerror = cleanup;
  probe.src = url;
}

round.addEventListener('change', renderQuestions);
fields.addEventListener('input', event => {
  const field = event.target.closest('fieldset');
  if (!field) return;
  if (event.target.name === 'format') {
    fieldInput(field,'upload').value = '';
    fieldInput(field,'url').value = '';
    fieldInput(field,'seconds').value = '';
  }
  updateFormat(field);
});
fields.addEventListener('change', event => {
  if (event.target.name === 'upload') readDuration(event.target.closest('fieldset'));
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  const body = new FormData();
  const rows = [...fields.querySelectorAll('fieldset')].map((field,index) => {
    const get = name => fieldInput(field,name);
    const upload = get('upload'), tile = get('tile')?.files[0];
    if (!upload.disabled && upload.files[0]) body.append('media-' + index, upload.files[0]);
    if (tile) body.append('tile-' + index, tile);
    return {
      format:get('format').value, text:get('question')?.value,
      answer:get('answer').value, points:get('points')?.value,
      url:get('url').disabled ? '' : get('url').value,
      seconds:get('seconds').disabled ? '' : get('seconds').value
    };
  });
  body.append('entry',JSON.stringify({category:round.value,rows}));
  submitButton.disabled = true;
  status.textContent = 'Đang lưu câu hỏi…';
  try {
    const response = await fetch('/api/contributions', {
      method:'POST', headers:{Authorization:'Bearer ' + form.elements.password.value}, body
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Không lưu được đề.');
    renderQuestions();
    form.elements.password.value = '';
    status.textContent = round.value === 'VCNV' ? 'Đã lưu cụm Vượt chướng ngại vật.' : 'Đã lưu câu hỏi.';
    status.dataset.error = 'false';
  } catch (error) {
    status.textContent = error.message;
    status.dataset.error = 'true';
  } finally {
    submitButton.disabled = false;
  }
});

renderQuestions();
