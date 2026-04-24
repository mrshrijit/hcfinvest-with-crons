
import { Client } from 'ssh2';

const command = process.argv[2] || 'ls';

const conn = new Client();
conn.on('ready', () => {
  conn.exec(command, (err, stream) => {
    if (err) throw err;
    stream.on('close', () => conn.end())
          .on('data', (data) => console.log('' + data))
          .stderr.on('data', (data) => console.log('STDERR: ' + data));
  });
}).connect({
  host: '143.198.106.204',
  port: 22,
  username: 'root',
  password: 'pune@N!lesh$2025'
});
