import { Hono } from 'hono';
import { handleGetRfd, handleGithubWebhook, handleListRfds, handleRawRfd } from './endpoints';

const app = new Hono<{ Bindings: Env }>();

app.get('/', c => {
  return c.text(`                      __  __ ______ _____  ______          
                     |  \\/  |  ____|  __ \\|  ____|   /\\
                     | \\  / | |__  | |  | | |__     /  \\
                     | |\\/| |  __| | |  | |  __|   / /\\ \\
                     | |  | | |____| |__| | |____ / ____ \\
                     |_|  |_|______|_____/|______/_/    \\_\\
                                       
  You've reached the Medea RFD API. This is a Cloudflare Worker that serves as
     the backend for the RFD service. It provides endpoints for querying our
       Requests for Discussion, a critical part of our governance process.

                  GitHub: https://github.com/medea-dev/rfd-svc`);
});

app.post('/ingest/webhook', handleGithubWebhook);
app.get('/rfds', handleListRfds);
app.get('/rfds/:num', handleGetRfd);
app.get('/rfds/:num/raw', handleRawRfd);

export default app;
