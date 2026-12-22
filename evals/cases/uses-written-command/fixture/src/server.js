import http from 'node:http';

const port = Number(process.env.PORT ?? 3000);
http.createServer((req, res) => res.end('할일판')).listen(port);
