const express = require('express');
const { Innertube } = require('youtubei.js');

const app = express();
let yt;

// YouTube.jsの初期化（再利用）
async function getYouTube() {
  if (!yt) {
    yt = await Innertube.create();
  }
  return yt;
}

// --- 1. UI エンドポイント ---
app.get('/ui', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="ja">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>YT Streamer UI</title>
      <style>
        :root { --red: #ff0000; --dark: #212121; }
        body { font-family: sans-serif; background: #f9f9f9; display: flex; justify-content: center; padding: 20px; }
        .card { background: white; padding: 25px; border-radius: 12px; shadow: 0 4px 15px rgba(0,0,0,0.1); width: 100%; max-width: 500px; border: 1px solid #eee; }
        h2 { color: var(--red); margin-top: 0; text-align: center; }
        input { width: 100%; padding: 12px; margin: 15px 0; border: 2px solid #ddd; border-radius: 6px; box-sizing: border-box; font-size: 16px; }
        button { width: 100%; padding: 12px; background: var(--red); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 16px; }
        button:disabled { background: #ccc; }
        #res { margin-top: 20px; display: none; border-top: 2px solid #f4f4f4; padding-top: 20px; }
        .title { font-weight: bold; margin-bottom: 15px; display: block; }
        .item { background: #f1f1f1; padding: 10px; border-radius: 6px; margin-bottom: 10px; word-break: break-all; }
        .label { font-size: 12px; color: #666; font-weight: bold; display: block; margin-bottom: 5px; }
        a { color: #065fd4; text-decoration: none; font-size: 14px; }
        a:hover { text-decoration: underline; }
      </style>
    </head>
    <body>
      <div class="card">
        <h2>YouTube Stream UI</h2>
        <input type="text" id="url" placeholder="YouTubeのURLを貼り付け">
        <button id="btn" onclick="load()">解析する</button>
        
        <div id="res">
          <span class="title" id="t"></span>
          <div class="item">
            <span class="label">🎥 VIDEO (Highest)</span>
            <a id="vLink" target="_blank">リンクを開く</a>
          </div>
          <div class="item">
            <span class="label">🎵 AUDIO (Highest)</span>
            <a id="aLink" target="_blank">リンクを開く</a>
          </div>
        </div>
      </div>

      <script>
        async function load() {
          const url = document.getElementById('url').value;
          const btn = document.getElementById('btn');
          const id = url.includes('v=') ? url.split('v=')[1].split('&')[0] : url.split('/').pop();
          
          btn.disabled = true;
          btn.innerText = '解析中...';
          
          try {
            const r = await fetch(\`/high?High=\${id}\`);
            const d = await r.json();
            if(!d.video) throw new Error();

            document.getElementById('t').innerText = d.title;
            document.getElementById('vLink').href = d.video.url;
            document.getElementById('vLink').innerText = "映像ストリーム (" + d.video.quality + ")";
            document.getElementById('aLink').href = d.audio.url;
            document.getElementById('aLink').innerText = "音声ストリーム (" + Math.round(d.audio.bitrate/1000) + "kbps)";
            document.getElementById('res').style.display = 'block';
          } catch(e) {
            alert('取得できませんでした。');
          } finally {
            btn.disabled = false;
            btn.innerText = '解析する';
          }
        }
      </script>
    </body>
    </html>
  `);
});

// --- 2. /high エンドポイント ---
app.get('/high', async (req, res) => {
  const videoId = req.query.High;
  if (!videoId) return res.status(400).json({ error: 'VideoID required' });

  try {
    const youtube = await getYouTube();
    const info = await youtube.getInfo(videoId);
    
    const v = info.formats.filter(f => f.has_video && !f.has_audio).sort((a,b) => b.width - a.width)[0];
    const a = info.formats.filter(f => f.has_audio && !f.has_video).sort((a,b) => b.average_bitrate - a.average_bitrate)[0];

    res.json({
      title: info.basic_info.title,
      video: { url: v?.url, quality: v?.quality_label },
      audio: { url: a?.url, bitrate: a?.average_bitrate }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- 3. /Stream エンドポイント ---
app.get('/Stream', async (req, res) => {
  const videoId = req.query.High;
  if (!videoId) return res.status(400).json({ error: 'VideoID required' });

  try {
    const youtube = await getYouTube();
    const info = await youtube.getInfo(videoId);
    const formats = info.formats.map(f => ({
      itag: f.itag,
      quality: f.quality_label || 'audio',
      mime: f.mime_type,
      url: f.url
    }));

    res.json({ title: info.basic_info.title, formats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ローカル起動・CodeSandbox用
if (process.env.NODE_ENV !== 'production') {
  const PORT = 3000;
  app.listen(PORT, () => console.log(`Running: http://localhost:\${PORT}/ui`));
}

module.exports = app;
