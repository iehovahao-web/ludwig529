(async () => {
  const root = document.querySelector('#anna-videos');
  if (!root) return;
  try {
    async function read(url, timeout) {
      const r = await fetch(url, {cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(timeout)});
      if (!r.ok) throw Error();
      const j = await r.json();
      if (j.source !== 'https://www.youtube.com/playlist?list=PLEBUD8yO9qkE' || !Array.isArray(j.items) || !j.items.length ||
          !j.items.every(v => v && /^[\w-]{11}$/.test(v.id) && typeof v.title === 'string' && v.title.trim() && Number.isFinite(Date.parse(v.published_at))) ||
          new Set(j.items.map(v => v.id)).size !== j.items.length) throw Error();
      return j;
    }
    // A scheduled Actions push may precede a Pages build. Read just the public JSON, never executable content.
    const snapshot = read('anna-videos.json?checked=' + Date.now(), 8000).catch(() => null);
    const latest = read('https://raw.githubusercontent.com/iehovahao-web/ludwig529/main/anna-videos.json', 3500).catch(() => null);
    const [base, remote] = await Promise.all([snapshot, latest]);
    const keys = new Set(remote?.items.map(v => v.id));
    const data = remote && (!base || (base.items.every(v => keys.has(v.id)) && Date.parse(remote.fetched_at) >= Date.parse(base.fetched_at))) ? remote : base;
    if (!data) throw Error();
    const fragment = document.createDocumentFragment();
    const dates = [];
    for (const v of data.items) {
      if (!/^[\w-]{11}$/.test(v.id)) continue;
      const a = document.createElement('a');
      a.href = 'https://www.youtube.com/watch?v=' + v.id;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'anna-video-card';
      const img = document.createElement('img');
      img.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg';
      img.alt = '';
      img.loading = 'lazy';
      const title = document.createElement('h3');
      title.textContent = v.title;
      const date = document.createElement('time');
      const publishedAt = new Date(v.published_at);
      if (v.published_at && Number.isFinite(publishedAt.getTime())) {
        date.dateTime = v.published_at;
        dates.push({ element: date, value: publishedAt });
      } else {
        date.textContent = v.published || '';
      }
      a.append(img, title, date);
      fragment.append(a);
    }
    root.replaceChildren(fragment);
    function localizeDates() {
      const language = document.querySelector('#language-select').value;
      const locale = language === 'zh' ? 'zh-TW' : language;
      const formatter = new Intl.DateTimeFormat(locale, {
        timeZone: 'Asia/Tokyo', year: 'numeric', month: 'short', day: 'numeric'
      });
      dates.forEach(({ element, value }) => { element.textContent = formatter.format(value); });
    }
    document.addEventListener('guide-language-change', localizeDates);
    localizeDates();
  } catch (e) {
    const labels = {zh:'暫時無法載入，前往 YouTube 觀看系列 ↗', en:'Unable to load. Watch the series on YouTube ↗', ja:'読み込めませんでした。YouTube でシリーズを見る ↗', ko:'불러올 수 없습니다. YouTube에서 시리즈 보기 ↗', es:'No se pudo cargar. Ver la serie en YouTube ↗', de:'Laden fehlgeschlagen. Serie auf YouTube ansehen ↗', it:'Caricamento non riuscito. Guarda la serie su YouTube ↗'};
    const link = document.createElement('a');
    link.href = 'https://www.youtube.com/playlist?list=PLEBUD8yO9qkE';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const update = () => { link.textContent = labels[document.querySelector('#language-select').value] || labels.en; };
    update();
    root.replaceChildren(link);
    document.addEventListener('guide-language-change', update);
  }
})();
