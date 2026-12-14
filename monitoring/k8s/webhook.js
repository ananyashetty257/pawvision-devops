// Stand-in for the operations team's inbox: logs every Alertmanager notification.
require('http').createServer((req, res) => {
  let body = '';
  req.on('data', d => (body += d));
  req.on('end', () => {
    try {
      for (const a of JSON.parse(body).alerts)
        console.log(`${new Date().toISOString()} NOTIFY ${a.status.toUpperCase()} ${a.labels.alertname} severity=${a.labels.severity} - ${a.annotations.summary}`);
    } catch (e) { console.error(e.message); }
    res.end('ok');
  });
}).listen(5001, () => console.log('webhook listening on 5001'));
