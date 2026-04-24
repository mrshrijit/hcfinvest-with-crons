
import { Client } from 'ssh2';

const conn = new Client();
conn.on('ready', () => {
  conn.exec('tail -n 50 /home/hcfinvest/.pm2/logs/hcfinvest-backend-error.log', (err, stream) => {
    if (err) throw err;
    stream.on('close', () => conn.end())
          .on('data', (data) => console.log('' + data))
          .stderr.on('data', (data) => console.log('STDERR: ' + data));
  });
}).connect({
  host: '206.189.142.175',
  port: 22,
  username: 'hcfinvest',
  password: 'pune@N!lesh$2025'
});
