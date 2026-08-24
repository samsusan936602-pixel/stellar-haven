const https = require('https');
const url = 'https://cn.bing.com/images/search?q=telescope+lens+cleaning+kit&qft=+filterui:photo-photo+filterui:aspect-square&form=IRFLTR&first=1';
https.get(url, {
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121.0.0.0 Safari/537.36',
    'Accept': 'text/html',
    'Accept-Language': 'en-US,en;q=0.9'
  },
  timeout: 15000
}, (res) => {
  let data = '';
  res.on('data', c => data += c);
  res.on('end', () => {
    // Decode HTML entities
    const decoded = data.replace(/&quot;/g, '"').replace(/&amp;/g, '&');

    // Look for murl pattern
    const murls = decoded.match(/"murl":"(https?:[^"]+)"/g);
    console.log('murl matches:', murls ? murls.length : 0);
    if (murls) {
      murls.slice(0, 5).forEach(m => {
        const u = m.match(/"murl":"(https?:[^"]+)"/);
        console.log('  ', u ? u[1].substring(0, 150) : '??');
      });
    }

    // Look for mediaurl pattern
    const mediaurls = decoded.match(/"mediaurl":"(https?:[^"]+)"/g);
    console.log('mediaurl matches:', mediaurls ? mediaurls.length : 0);
    if (mediaurls) {
      mediaurls.slice(0, 5).forEach(m => {
        const u = m.match(/"mediaurl":"(https?:[^"]+)"/);
        console.log('  ', u ? u[1].substring(0, 150) : '??');
      });
    }

    // Look for mimg src pattern
    const mimgSrc = decoded.match(/class="mimg"[^>]*src="(https?:[^"]+)"/g);
    console.log('mimg src matches:', mimgSrc ? mimgSrc.length : 0);
    if (mimgSrc) {
      mimgSrc.slice(0, 5).forEach(m => {
        console.log('  ', m.substring(0, 150));
      });
    }

    // Look for data-src pattern with bing thumbnail
    const dataSrc = decoded.match(/data-src="(https?:[^"]*th\?id=[^"]+)"/g);
    console.log('data-src th?id matches:', dataSrc ? dataSrc.length : 0);
    if (dataSrc) {
      dataSrc.slice(0, 5).forEach(m => {
        console.log('  ', m.substring(0, 200));
      });
    }
  });
}).on('error', e => console.log('Error:', e.message));
