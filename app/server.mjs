import os from 'node:os';
import { createControlServer } from './src/controlServer.js';

const port = Number(process.env.PORT || 8080);
const server = createControlServer({ rootDir: new URL('..', import.meta.url) });

function localAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((entry) => entry && entry.family === 'IPv4' && !entry.internal)
    .map((entry) => entry.address);
}

server.listen(port, '0.0.0.0', () => {
  console.log(`Nursing Warp control server listening on http://localhost:${port}`);
  for (const address of localAddresses()) {
    console.log(`Tablet URL:  http://${address}:${port}/tablet/`);
    console.log(`Student URL: http://${address}:${port}/student/`);
    console.log(`Instructor URL: http://${address}:${port}/instructor/`);
    console.log(`Igloo URL:   http://${address}:${port}/app/index.html?igloo=1`);
  }
});
