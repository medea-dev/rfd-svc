import { Hono } from 'hono';
import {
  handleGetRevision,
  handleGetRfd,
  handleGithubWebhook,
  handleListRevisions,
  handleListRfds,
  handleRawRevision,
  handleRawRfd,
  handleRevisionFile,
} from './endpoints';
import { cors } from 'hono/cors';

const app = new Hono<{ Bindings: Env }>();

app.use(
  cors({
    origin: '*',
    allowMethods: ['HEAD', 'GET'],
  }),
);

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
app.get('/rfds/:num/revisions', handleListRevisions);
app.get('/rfds/:num/revisions/:rev', handleGetRevision);
app.get('/rfds/:num/revisions/:rev/raw', handleRawRevision);
app.get('/rfds/:num/revisions/:rev/files/:path{.+}', handleRevisionFile);

export default app;
