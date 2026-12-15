// The server side of the loop: what the person said → the next screen, as JSON.
//
// With a model, build the request with the prompt helpers and return the model's reply instead of respond():
//
//   import { screenPrompt, screenSchema, userMessage } from 'semantic-morph/prompt';
//   system: screenPrompt({ components })        // what a screen is, your components, how to use `role`
//   schema: screenSchema({ components })        // JSON schema for the model's structured-output option
//   user:   userMessage({ text, current })      // pass the screen now shown so the model can reuse its roles
//
// Keep the API key here, on the server. The browser only ever sees screens.
import { respond } from '../../../lib/screens';

export async function POST(request) {
  const { text } = await request.json();
  if (typeof text !== 'string') return Response.json({ error: 'text must be a string' }, { status: 400 });
  return Response.json(respond(text));
}
